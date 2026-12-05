import Decimal from "decimal.js";
import { eq } from "drizzle-orm";
import "server-only";
import type { DbOrTx } from "@/db";
import { type Currency, containerCharges, expenseCategories, journalEntries, parties, traders, vaults } from "@/db/schema";
import { audit } from "@/features/audit/log";
import { cancelCharge } from "@/features/charges/service";
import { getBalance } from "@/features/ledger/balances";
import { postEntry } from "@/features/ledger/post-entry";
import * as postings from "@/features/ledger/postings";
import { reverseEntry } from "@/features/ledger/reverse-entry";
import { reviseEntry } from "@/features/ledger/revise-entry";
import type { LedgerLine } from "@/features/ledger/types";
import { type VaultOutflow, type VaultShortfall, vaultShortfalls } from "@/features/ledger/vault-check";
import { DomainError } from "@/lib/errors";
import { formatMoney, todayISO } from "@/lib/format";
import { t } from "@/lib/i18n";
import { roundTo } from "@/lib/money";
import { getTraderDebts } from "./debts";
import { ENTRY_TYPE_OF, type MoneyMeta, PAY_REASON_LABEL, rateOf } from "./describe";
import { planPayment } from "./payment-plan";
import { type MoneyData, type MoneyInput, type MoneyKind, OWNER_VAULT_KINDS, moneySchema, otherCurrency } from "./schemas";

export type { MoneyInput };

async function vaultFor(tx: DbOrTx, vaultId: string, currency: Currency, field: string) {
    const [v] = await tx.select().from(vaults).where(eq(vaults.id, vaultId));
    if (!v || !v.isActive) throw new DomainError("اختر القاصة", field);
    // Owner's rule (2026-11-28): money only goes in and out of the main vault and the dollar vault.
    if (!OWNER_VAULT_KINDS.includes(v.kind)) throw new DomainError("المال يدخل ويخرج من القاصة الرئيسية أو قاصة الدولار فقط", field);
    if (!v.allowedCurrencies.includes(currency)) throw new DomainError(t("error.vaultCurrency"), field);
    return v;
}

async function traderFor(tx: DbOrTx, traderId: string) {
    const [tr] = await tx.select().from(traders).where(eq(traders.id, traderId));
    if (!tr || !tr.isActive) throw new DomainError("اختر التاجر", "traderId");
    return tr;
}

async function partyFor(tx: DbOrTx, partyId: string) {
    const [p] = await tx.select().from(parties).where(eq(parties.id, partyId));
    if (!p || !p.isActive) throw new DomainError("اختر الجهة", "partyId");
    if (p.kind === "self") throw new DomainError("اختر جهة غير شركتنا. لإدخال أو إخراج مال المالك استخدم إيداع أو سحب", "partyId");
    return p;
}

/** Cash leaving a vault for this action (for the negative-balance warning). */
function outflowsOf(d: MoneyData): VaultOutflow[] {
    switch (d.kind) {
        case "pay_party":
        case "pay_trader":
        case "withdraw":
        case "expense":
            return [{ vaultId: d.vaultId, currency: d.currency, amount: d.amount }];
        case "transfer":
            return [{ vaultId: d.fromVaultId, currency: d.currency, amount: d.amount }];
        case "exchange":
            return [{ vaultId: d.fromVaultId, currency: d.fromCurrency, amount: d.fromAmount }];
        default:
            return [];
    }
}

interface Resolved {
    lines: LedgerLine[];
    containerTags?: string[];
    description: string;
    counterpartyLabel: string | null;
    amount: string;
    currency: Currency;
    fxRate: string | null;
    meta: MoneyMeta;
}

/** Checks the action against the database and builds its PRD §6.3 lines and receipt labels. */
async function resolve(tx: DbOrTx, d: MoneyData): Promise<Resolved> {
    const base = { note: d.note };
    switch (d.kind) {
        case "receive_trader": {
            const tr = await traderFor(tx, d.traderId);
            const v = await vaultFor(tx, d.vaultId, d.currency, "vaultId");
            const debtCurrency = d.fx?.debtCurrency ?? d.currency;
            const debtAmount = d.fx?.debtAmount ?? d.amount;
            const debts = await getTraderDebts(tx, tr.id, debtCurrency);
            const plan = planPayment(debts.buckets, debts.paidBefore, debtAmount);
            // Hand-overs: only to companies we owe, never more than we owe them.
            // Owner, 2026-12-05: every payment goes whole into the main vault; companies are paid later, by hand.
            if (d.passes.length) throw new DomainError("كل دفعة تدخل القاصة كاملة. ادفع للجهة لاحقاً من «دفع لجهة»", "passes");
            const passes: { partyId: string; partyName: string; amount: string }[] = [];
            for (const x of d.passes) {
                const p = await partyFor(tx, x.partyId);
                const owed = new Decimal(await getBalance(tx, { kind: "party", refId: p.id }, debtCurrency)).neg();
                if (new Decimal(x.amount).gt(owed))
                    throw new DomainError(
                        `المبلغ المسلَّم إلى ${p.name} أكبر مما لها علينا (${formatMoney(Decimal.max(owed, 0).toString(), debtCurrency)})`,
                        "passes",
                    );
                passes.push({ partyId: p.id, partyName: p.name, amount: x.amount });
            }
            const passed = passes.reduce((s, x) => s.plus(x.amount), new Decimal(0));
            const kept = new Decimal(debtAmount).minus(passed);
            const vaultAmount = d.fx ? roundTo(new Decimal(d.amount).mul(kept).div(debtAmount).toString(), d.currency) : kept.toString();
            const paid = { amount: d.amount, currency: d.currency };
            const after = new Decimal(debts.balance).minus(debtAmount).toString();
            return {
                lines: postings.receiveFromTraderPassing({
                    traderId: tr.id,
                    vaultId: v.id,
                    debtCurrency,
                    debtAmount,
                    passes,
                    vaultAmount,
                    paidCurrency: d.currency,
                }),
                description: `قبض من التاجر ${tr.name}`,
                counterpartyLabel: tr.name,
                ...paid,
                fxRate: d.fx ? rateOf(paid, { amount: d.fx.debtAmount, currency: d.fx.debtCurrency }) : null,
                containerTags: plan.covered.map((c) => c.containerId),
                meta: {
                    ...base,
                    traderId: tr.id,
                    traderName: tr.name,
                    vaultName: v.name,
                    fx: d.fx,
                    covered: plan.covered.map((c) => ({ containerNumber: c.containerNumber, amount: c.amount })),
                    balanceBefore: debts.balance,
                    balanceAfter: roundTo(after, debtCurrency),
                    balanceCurrency: debtCurrency,
                    ...(passes.length ? { passes, vaultAmount } : {}),
                },
            };
        }
        case "pay_party": {
            const p = await partyFor(tx, d.partyId);
            const v = await vaultFor(tx, d.vaultId, d.currency, "vaultId");
            const paid = { amount: d.amount, currency: d.currency };
            return {
                lines: d.fx
                    ? postings.payPartyFx({
                          partyId: p.id,
                          vaultId: v.id,
                          paidCurrency: d.currency,
                          paidAmount: d.amount,
                          debtCurrency: d.fx.debtCurrency,
                          debtAmount: d.fx.debtAmount,
                      })
                    : postings.payParty({ partyId: p.id, vaultId: v.id, currency: d.currency, amount: d.amount }),
                description: `دفع إلى ${p.name}`,
                counterpartyLabel: p.name,
                ...paid,
                fxRate: d.fx ? rateOf(paid, { amount: d.fx.debtAmount, currency: d.fx.debtCurrency }) : null,
                meta: { ...base, partyId: p.id, partyName: p.name, vaultName: v.name, fx: d.fx },
            };
        }
        case "receive_party": {
            const p = await partyFor(tx, d.partyId);
            const v = await vaultFor(tx, d.vaultId, d.currency, "vaultId");
            return {
                lines: postings.receiveFromParty({ partyId: p.id, vaultId: v.id, currency: d.currency, amount: d.amount }),
                description: `قبض من ${p.name}`,
                counterpartyLabel: p.name,
                amount: d.amount,
                currency: d.currency,
                fxRate: null,
                meta: { ...base, partyId: p.id, partyName: p.name, vaultName: v.name },
            };
        }
        case "pay_trader": {
            const tr = await traderFor(tx, d.traderId);
            const v = await vaultFor(tx, d.vaultId, d.currency, "vaultId");
            return {
                lines: postings.payTrader({ traderId: tr.id, vaultId: v.id, currency: d.currency, amount: d.amount }),
                description: `دفع للتاجر ${tr.name}${d.reason !== "other" ? ` · ${PAY_REASON_LABEL[d.reason]}` : ""}`,
                counterpartyLabel: tr.name,
                amount: d.amount,
                currency: d.currency,
                fxRate: null,
                meta: { ...base, traderId: tr.id, traderName: tr.name, vaultName: v.name, payReason: d.reason },
            };
        }
        case "deposit":
        case "withdraw": {
            const v = await vaultFor(tx, d.vaultId, d.currency, "vaultId");
            const p = { vaultId: v.id, currency: d.currency, amount: d.amount };
            return {
                lines: d.kind === "deposit" ? postings.deposit(p) : postings.withdraw(p),
                description: d.kind === "deposit" ? `إيداع في ${v.name}` : `سحب من ${v.name}`,
                counterpartyLabel: "المالك",
                amount: d.amount,
                currency: d.currency,
                fxRate: null,
                meta: { ...base, vaultName: v.name },
            };
        }
        case "transfer": {
            const from = await vaultFor(tx, d.fromVaultId, d.currency, "fromVaultId");
            const to = await vaultFor(tx, d.toVaultId, d.currency, "toVaultId");
            return {
                lines: postings.transfer({ fromVaultId: from.id, toVaultId: to.id, currency: d.currency, amount: d.amount }),
                description: `تحويل من ${from.name} إلى ${to.name}`,
                counterpartyLabel: to.name,
                amount: d.amount,
                currency: d.currency,
                fxRate: null,
                meta: { ...base, fromVaultName: from.name, toVaultName: to.name },
            };
        }
        case "exchange": {
            const toCurrency = otherCurrency(d.fromCurrency);
            const from = await vaultFor(tx, d.fromVaultId, d.fromCurrency, "fromVaultId");
            const to = await vaultFor(tx, d.toVaultId, toCurrency, "toVaultId");
            return {
                lines: postings.exchange({
                    fromVaultId: from.id,
                    fromCurrency: d.fromCurrency,
                    fromAmount: d.fromAmount,
                    toVaultId: to.id,
                    toCurrency,
                    toAmount: d.toAmount,
                }),
                description: `تصريف ${formatMoney(d.fromAmount, d.fromCurrency)} إلى ${formatMoney(d.toAmount, toCurrency)}`,
                counterpartyLabel: to.name,
                amount: d.fromAmount,
                currency: d.fromCurrency,
                fxRate: rateOf({ amount: d.fromAmount, currency: d.fromCurrency }, { amount: d.toAmount, currency: toCurrency }),
                meta: { ...base, fromVaultName: from.name, toVaultName: to.name, exchange: { toAmount: d.toAmount, toCurrency } },
            };
        }
        case "expense": {
            const [cat] = await tx.select().from(expenseCategories).where(eq(expenseCategories.id, d.categoryId));
            if (!cat || !cat.isActive) throw new DomainError("اختر التصنيف", "categoryId");
            const v = await vaultFor(tx, d.vaultId, d.currency, "vaultId");
            return {
                lines: postings.generalExpense({ categoryId: cat.id, vaultId: v.id, currency: d.currency, amount: d.amount }),
                description: `مصروف عام · ${cat.name}`,
                counterpartyLabel: d.payee ?? cat.name,
                amount: d.amount,
                currency: d.currency,
                fxRate: null,
                meta: { ...base, categoryName: cat.name, payee: d.payee, vaultName: v.name },
            };
        }
    }
}

const RECEIPT_KIND = {
    receive_trader: "in",
    receive_party: "in",
    deposit: "in",
    pay_party: "out",
    pay_trader: "out",
    withdraw: "out",
    expense: "out",
    transfer: "transfer",
    exchange: "exchange",
} as const;

/** The reason written when the owner leaves البيان empty: the action in words, with its containers. */
function autoReason(d: MoneyData, r: Resolved): string {
    const covered = (r.meta.covered as { containerNumber: string }[] | undefined) ?? [];
    if (d.kind === "receive_trader") {
        const name = r.meta.traderName as string;
        if (!covered.length) return `دفعة من ${name}`;
        return `دفعة من ${name} عن ${covered.length > 1 ? "الحاويات" : "الحاوية"} ${covered.map((c) => c.containerNumber).join("، ")}`;
    }
    return r.description;
}

/**
 * Posts one money action (PRD §6.3 A4–A12) with its receipt number, in the caller's transaction.
 * A vault that would go below zero needs `allowNegative` (the owner confirmed the warning, §6.4).
 */
export async function postMoney(tx: DbOrTx, input: MoneyInput, userId: string): Promise<{ entryId: string; receiptNo: string }> {
    const d = moneySchema.parse(input);
    const r = await resolve(tx, d);
    if (!r.meta.note) r.meta = { ...r.meta, note: autoReason(d, r), autoNote: true };
    if (!d.allowNegative && (await vaultShortfalls(tx, outflowsOf(d))).length) throw new DomainError(t("warn.negativeVault"), "allowNegative");
    const { entryId, receiptNo } = await postEntry(tx, {
        type: ENTRY_TYPE_OF[d.kind],
        date: d.date,
        receiptKind: RECEIPT_KIND[d.kind],
        description: r.description,
        counterpartyLabel: r.counterpartyLabel,
        amount: r.amount,
        currency: r.currency,
        fxRate: r.fxRate,
        meta: { ...r.meta },
        containerTags: r.containerTags,
        userId,
        lines: r.lines,
    });
    await audit(tx, {
        table: "journal_entries",
        recordId: entryId,
        action: "create",
        after: { kind: d.kind, receiptNo, amount: r.amount, currency: r.currency },
        userId,
    });
    return { entryId, receiptNo: receiptNo! };
}

/** The money kind of a receipt, from its entry type (the forms' names). */
const KIND_OF_TYPE: Partial<Record<string, MoneyKind>> = Object.fromEntries(Object.entries(ENTRY_TYPE_OF).map(([k, v]) => [v, k as MoneyKind]));

/**
 * Edits a receipt (owner, 2026-12-05: "edit in place, keep history"). The receipt keeps its number; the old version's money
 * is taken back (reviseEntry) and the new one posted, so the vault and the trader's or company's balance follow. Who
 * changed it, when, and the old and new values go to the history. Same kind only; a cancelled or old-kind receipt can't
 * be edited.
 */
export async function editMoney(tx: DbOrTx, entryId: string, input: MoneyInput, userId: string): Promise<{ entryId: string; receiptNo: string }> {
    const [old] = await tx.select().from(journalEntries).where(eq(journalEntries.id, entryId));
    if (!old || !old.receiptNo) throw new DomainError("لم يُعثر على الوصل");
    if (old.cancelledAt) throw new DomainError("هذا الوصل ملغى، لا يمكن تعديله");
    if (old.supersededBy) throw new DomainError("هذا الوصل عُدّل مسبقاً. افتح النسخة الحالية");
    if (old.type === "container_charge") throw new DomainError("هذا الوصل مصروف حاوية. عدّله من صفحة الحاوية");
    const kind = KIND_OF_TYPE[old.type];
    if (!kind || old.type === "reversal" || old.type === "revision") throw new DomainError("هذا الوصل لا يُعدَّل. ألغِه وسجّل غيره");
    if (input.kind !== kind) throw new DomainError("لا يمكن تغيير نوع الوصل عند التعديل");
    const d = moneySchema.parse(input);
    // Take the old version back first, so debts and vault checks see the money without it.
    const { newEntryId, receiptNo } = await reviseEntry(tx, old.id, userId);
    const r = await resolve(tx, d);
    if (!r.meta.note) r.meta = { ...r.meta, note: autoReason(d, r), autoNote: true };
    if (!d.allowNegative && (await vaultShortfalls(tx, outflowsOf(d))).length) throw new DomainError(t("warn.negativeVault"), "allowNegative");
    await postEntry(tx, {
        id: newEntryId,
        receiptNo,
        type: ENTRY_TYPE_OF[d.kind],
        date: d.date,
        receiptKind: RECEIPT_KIND[d.kind],
        description: r.description,
        counterpartyLabel: r.counterpartyLabel,
        amount: r.amount,
        currency: r.currency,
        fxRate: r.fxRate,
        meta: { ...r.meta, editedFrom: old.id, editedAt: new Date().toISOString() },
        containerTags: r.containerTags,
        userId,
        lines: r.lines,
    });
    await audit(tx, {
        table: "journal_entries",
        recordId: newEntryId,
        action: "update",
        before: {
            entryId: old.id,
            receiptNo,
            date: old.entryDate,
            amount: old.amount,
            currency: old.currency,
            counterparty: old.counterpartyLabel,
            note: (old.meta as MoneyMeta).note ?? null,
        },
        after: { receiptNo, date: d.date, amount: r.amount, currency: r.currency, counterparty: r.counterpartyLabel, note: r.meta.note ?? null },
        userId,
    });
    return { entryId: newEntryId, receiptNo: receiptNo! };
}

/** Vaults this action would take below zero (empty when none). */
export async function willGoNegative(db: DbOrTx, input: MoneyInput): Promise<VaultShortfall[]> {
    return vaultShortfalls(db, outflowsOf(moneySchema.parse(input)));
}

/**
 * Cancels a receipt (A14): the exact reverse with its own number of the same letter. A container charge's
 * receipt is cancelled through the charge, so the container's list and totals stay right.
 */
export async function cancelReceipt(tx: DbOrTx, entryId: string, reason: string, userId: string, date: string = todayISO()) {
    const why = reason.trim();
    if (!why) throw new DomainError("اكتب سبب الإلغاء", "reason");
    const [e] = await tx.select().from(journalEntries).where(eq(journalEntries.id, entryId));
    if (!e) throw new DomainError("لم يُعثر على الوصل");
    if (e.type === "reversal") throw new DomainError("لا يمكن إلغاء قيد إلغاء");
    if (e.cancelledAt) throw new DomainError("هذا الوصل ملغى مسبقاً");
    if (e.type === "container_charge") {
        const [charge] = await tx.select({ id: containerCharges.id }).from(containerCharges).where(eq(containerCharges.journalEntryId, entryId));
        if (charge) return cancelCharge(tx, charge.id, why, userId, date);
    }
    const result = await reverseEntry(tx, entryId, why, date, userId);
    await audit(tx, {
        table: "journal_entries",
        recordId: entryId,
        action: "cancel",
        before: { receiptNo: e.receiptNo },
        after: { cancelReason: why, reversalEntryId: result.entryId, reversalReceiptNo: result.receiptNo },
        userId,
    });
    return result;
}
