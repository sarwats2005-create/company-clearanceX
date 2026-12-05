import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import "server-only";
import type { DbOrTx } from "@/db";
import {
    type Currency,
    type SplitUnit,
    chargeTypes,
    containerChargeAllocations,
    containerCharges,
    containerShares,
    containers,
    journalEntries,
    parties,
    traders,
    vaults,
} from "@/db/schema";
import { audit } from "@/features/audit/log";
import { expensesOpen } from "@/features/containers/status";
import { postEntry } from "@/features/ledger/post-entry";
import * as postings from "@/features/ledger/postings";
import { reverseEntry } from "@/features/ledger/reverse-entry";
import { reviseEntry } from "@/features/ledger/revise-entry";
import { vaultShortfalls } from "@/features/ledger/vault-check";
import { OWNER_VAULT_KINDS } from "@/features/money/schemas";
import { DomainError } from "@/lib/errors";
import { formatMoney, todayISO } from "@/lib/format";
import { t } from "@/lib/i18n";
import { type ChargeSplit, allocateCharge, chargeMemo } from "./allocate";
import { type AddChargesInput, type ChargeRow, type EditChargeInput, addChargesSchema, editChargeSchema } from "./schemas";
import { type Allocation, SplitError } from "./split";

export type { AddChargesInput };

const RESPLIT_REASON = "إعادة توزيع المصاريف بعد تعديل الحصص";

interface ContainerCtx {
    id: string;
    containerNumber: string;
    isShared: boolean;
    splitUnit: SplitUnit | null;
    shares: { traderId: string; shareValue: string | null }[];
    /** Arrived or delivered: every expense is open. Before that only sea freight (owner, 2026-11-30). */
    expensesOpen: boolean;
}

async function loadContainer(tx: DbOrTx, containerId: string, lock: boolean): Promise<ContainerCtx> {
    const q = tx.select().from(containers).where(eq(containers.id, containerId));
    const [c] = lock ? await q.for("update") : await q;
    if (!c) throw new DomainError("لم يُعثر على الحاوية");
    if (c.archivedAt) throw new DomainError("هذه الحاوية ملغاة، لا يمكن تسجيل مصاريف عليها");
    const shares = await tx
        .select({ traderId: containerShares.traderId, shareValue: containerShares.shareValue })
        .from(containerShares)
        .where(eq(containerShares.containerId, containerId))
        .orderBy(asc(containerShares.sortOrder));
    return {
        id: c.id,
        containerNumber: c.containerNumber,
        isShared: c.isShared,
        splitUnit: c.isShared ? c.splitUnit : null,
        shares,
        expensesOpen: expensesOpen(c.status),
    };
}

type Payer =
    { kind: "party"; partyId: string; label: string } | { kind: "vault"; vaultId: string; label: string; vaultName: string } | { kind: "fee"; label: string };

interface PreparedCharge {
    row: ChargeRow;
    typeName: string;
    isFee: boolean;
    payer: Payer;
    split: ChargeSplit;
    allocations: Allocation[];
}

/** Checks one row against the database and computes its allocations. Throws DomainError on the row's field. */
async function prepareRow(tx: DbOrTx, ctx: ContainerCtx, row: ChargeRow, i: number): Promise<PreparedCharge> {
    const f = (name: string) => `rows.${i}.${name}`;
    const [type] = await tx.select().from(chargeTypes).where(eq(chargeTypes.id, row.chargeTypeId));
    if (!type || !type.isActive) throw new DomainError("نوع المصروف غير موجود أو موقوف", f("chargeTypeId"));
    // Expenses open when the container exits Umm Qasr (owner, 2026-12-05).
    if (!ctx.expensesOpen) throw new DomainError("المصاريف تُدخل بعد «خروج من أم قصر». انقل الحاوية إلى هذه المرحلة أولاً", f("chargeTypeId"));

    let payer: Payer;
    if (type.isFee) {
        payer = { kind: "fee", label: "ربح الشركة" };
    } else {
        if (!row.paidByPartyId) throw new DomainError("اختر من دفع المبلغ", f("paidByPartyId"));
        const [party] = await tx.select().from(parties).where(eq(parties.id, row.paidByPartyId));
        if (!party || !party.isActive) throw new DomainError("اختر من دفع المبلغ", f("paidByPartyId"));
        if (party.kind === "self") {
            if (!row.vaultId) throw new DomainError("اختر القاصة التي دُفع منها", f("vaultId"));
            const [vault] = await tx.select().from(vaults).where(eq(vaults.id, row.vaultId));
            if (!vault || !vault.isActive) throw new DomainError("اختر القاصة التي دُفع منها", f("vaultId"));
            if (!OWNER_VAULT_KINDS.includes(vault.kind)) throw new DomainError("المصاريف تُدفع من القاصة الرئيسية أو قاصة الدولار فقط", f("vaultId"));
            if (!vault.allowedCurrencies.includes(row.currency)) throw new DomainError(t("error.vaultCurrency"), f("vaultId"));
            payer = { kind: "vault", vaultId: vault.id, label: `${party.name} · ${vault.name}`, vaultName: vault.name };
        } else {
            payer = { kind: "party", partyId: party.id, label: party.name };
        }
    }

    // A normal container has one trader: anything but "by share" makes no sense there.
    const split: ChargeSplit = ctx.isShared ? row.split : { mode: "by_share" };
    let allocations: Allocation[];
    try {
        allocations = allocateCharge({ amount: row.amount, currency: row.currency, unit: ctx.splitUnit, shares: ctx.shares, split });
    } catch (e) {
        if (!(e instanceof SplitError)) throw e;
        if (e.code === "manual_mismatch") {
            throw new DomainError(
                t("error.manualSplitTotal", { total: formatMoney(row.amount, row.currency), remaining: formatMoney(e.remaining ?? "0", row.currency) }),
                f("manual"),
            );
        }
        if (e.code === "unknown_trader") throw new DomainError("اختر التاجر", f("splitTraderId"));
        throw new DomainError(t("error.shareZero"), f("amount"));
    }
    return { row, typeName: type.name, isFee: type.isFee, payer, split, allocations };
}

/** Posts one prepared charge: one journal entry, one container_charges row, its allocations. */
async function postCharge(
    tx: DbOrTx,
    ctx: ContainerCtx,
    p: PreparedCharge,
    date: string,
    userId: string,
    edit?: { entryId: string; receiptNo: string | null },
) {
    const names = new Map(
        (
            await tx
                .select({ id: traders.id, name: traders.name })
                .from(traders)
                .where(
                    inArray(
                        traders.id,
                        p.allocations.map((a) => a.traderId),
                    ),
                )
        ).map((x) => [x.id, x.name]),
    );
    const lines = postings.containerCharge({
        currency: p.row.currency,
        amount: p.row.amount,
        allocations: p.allocations.map((a) => ({ ...a, memo: chargeMemo(p.split, ctx.splitUnit, ctx.shares, a.traderId) })),
        payer:
            p.payer.kind === "party"
                ? { kind: "party", partyId: p.payer.partyId }
                : p.payer.kind === "vault"
                  ? { kind: "vault", vaultId: p.payer.vaultId }
                  : { kind: "fee" },
        memo: p.row.note,
    });
    const { entryId, receiptNo } = await postEntry(tx, {
        // An edit keeps the receipt number (when it is still paid from a vault) and the id the old entry points to.
        ...(edit ? { id: edit.entryId, receiptNo: p.payer.kind === "vault" ? edit.receiptNo : null } : {}),
        type: "container_charge",
        date,
        receiptKind: p.payer.kind === "vault" ? "out" : null,
        description: `${p.typeName} · ${ctx.containerNumber}`,
        counterpartyLabel: p.payer.label,
        amount: p.row.amount,
        currency: p.row.currency,
        containerId: ctx.id,
        meta: {
            chargeType: p.typeName,
            containerNumber: ctx.containerNumber,
            payer: p.payer.label,
            ...(p.payer.kind === "vault" ? { vaultName: p.payer.vaultName } : {}),
            traders: p.allocations.filter((a) => Number(a.amount) > 0).map((a) => ({ name: names.get(a.traderId) ?? "", amount: a.amount })),
        },
        userId,
        lines,
    });
    const [charge] = await tx
        .insert(containerCharges)
        .values({
            containerId: ctx.id,
            chargeTypeId: p.row.chargeTypeId,
            amount: p.row.amount,
            currency: p.row.currency,
            paidByPartyId: p.payer.kind === "fee" ? null : (p.row.paidByPartyId ?? null),
            paidFromVaultId: p.payer.kind === "vault" ? p.payer.vaultId : null,
            isFee: p.isFee,
            splitMode: p.split.mode,
            journalEntryId: entryId,
            note: p.row.note,
            userId,
        })
        .returning();
    const parts = p.allocations.filter((a) => Number(a.amount) > 0);
    if (parts.length) await tx.insert(containerChargeAllocations).values(parts.map((a) => ({ chargeId: charge.id, traderId: a.traderId, amount: a.amount })));
    await audit(tx, { table: "container_charges", recordId: charge.id, action: "create", after: { ...charge, allocations: parts }, userId });
    return { chargeId: charge.id, entryId, receiptNo };
}

/** Expense types already on the container (live, not cancelled, not replaced by an edit), with their names. */
export async function usedTypes(tx: DbOrTx, containerId: string, exceptChargeId?: string): Promise<Map<string, string>> {
    const rows = await tx
        .select({ id: containerCharges.id, typeId: containerCharges.chargeTypeId, name: chargeTypes.name })
        .from(containerCharges)
        .innerJoin(chargeTypes, eq(chargeTypes.id, containerCharges.chargeTypeId))
        .where(and(eq(containerCharges.containerId, containerId), isNull(containerCharges.cancelledAt), isNull(containerCharges.supersededBy)));
    return new Map(rows.filter((r) => r.id !== exceptChargeId).map((r) => [r.typeId, r.name]));
}

async function typeName(tx: DbOrTx, id: string) {
    const [t] = await tx.select({ name: chargeTypes.name }).from(chargeTypes).where(eq(chargeTypes.id, id));
    return t?.name ?? "هذا النوع";
}

/**
 * Edits a container expense (owner, 2026-12-05: everything can change: type, amount, currency, who paid, note). The old
 * charge stays as history, linked to the new one; its money is taken back and the new amounts posted, so the trader's,
 * the company's and the vault's balances all follow. A receipt paid from a vault keeps its number.
 */
export async function editCharge(tx: DbOrTx, input: EditChargeInput, userId: string): Promise<{ chargeId: string; receiptNo: string | null }> {
    const data = editChargeSchema.parse(input);
    const [old] = await tx.select().from(containerCharges).where(eq(containerCharges.id, data.chargeId)).for("update");
    if (!old) throw new DomainError("لم يُعثر على المصروف");
    if (old.cancelledAt) throw new DomainError("هذا المصروف ملغى، لا يمكن تعديله");
    if (old.supersededBy) throw new DomainError("هذا المصروف عُدّل مسبقاً. افتح النسخة الحالية");
    const ctx = await loadContainer(tx, old.containerId, true);
    const used = await usedTypes(tx, ctx.id, old.id);
    const clash = used.get(data.row.chargeTypeId);
    if (clash) throw new DomainError(`«${clash}» مسجّل على هذه الحاوية مسبقاً`, "rows.0.chargeTypeId");
    const p = await prepareRow(tx, ctx, data.row, 0);
    if (!data.allowNegative && p.payer.kind === "vault") {
        const short = await vaultShortfalls(tx, [{ vaultId: p.payer.vaultId, currency: p.row.currency, amount: p.row.amount }]);
        if (short.length) throw new DomainError(t("warn.negativeVault"), "allowNegative");
    }
    const [oldEntry] = await tx
        .select({
            entryDate: journalEntries.entryDate,
            payer: journalEntries.counterpartyLabel,
            receiptNo: journalEntries.receiptNo,
            containerNumber: sql<string>`${journalEntries.meta} ->> 'containerNumber'`,
        })
        .from(journalEntries)
        .where(eq(journalEntries.id, old.journalEntryId));
    const oldTypeName = await typeName(tx, old.chargeTypeId);
    const { newEntryId, receiptNo } = await reviseEntry(tx, old.journalEntryId, userId);
    const out = await postCharge(tx, ctx, p, oldEntry.entryDate, userId, { entryId: newEntryId, receiptNo });
    await tx.update(containerCharges).set({ supersededBy: out.chargeId, supersededAt: new Date() }).where(eq(containerCharges.id, old.id));
    await audit(tx, {
        table: "container_charges",
        recordId: out.chargeId,
        action: "update",
        before: {
            chargeId: old.id,
            type: oldTypeName,
            amount: old.amount,
            currency: old.currency,
            payer: oldEntry.payer,
            note: old.note,
            container: oldEntry.containerNumber,
        },
        after: {
            type: p.typeName,
            amount: p.row.amount,
            currency: p.row.currency,
            payer: p.payer.label,
            note: p.row.note,
            reason: data.reason,
            container: ctx.containerNumber,
            receiptNo: out.receiptNo,
        },
        userId,
    });
    return { chargeId: out.chargeId, receiptNo: out.receiptNo };
}

/**
 * Adds the rows of the charges sheet in one transaction (PRD §5.4). A vault that would go
 * below zero needs `allowNegative` (the owner confirmed the warning).
 */
export async function addCharges(
    tx: DbOrTx,
    input: AddChargesInput,
    userId: string,
): Promise<{ charges: { chargeId: string; entryId: string; receiptNo: string | null }[] }> {
    const data = addChargesSchema.parse(input);
    const ctx = await loadContainer(tx, data.containerId, true);
    // Each expense type once per container (owner, 2026-12-05): a used type is changed with «تعديل», not added again.
    const used = await usedTypes(tx, ctx.id);
    const seen = new Set<string>();
    for (const [i, row] of data.rows.entries()) {
        const name = used.get(row.chargeTypeId) ?? (seen.has(row.chargeTypeId) ? await typeName(tx, row.chargeTypeId) : null);
        if (name) throw new DomainError(`«${name}» مسجّل على هذه الحاوية مسبقاً. لتغييره اضغط «تعديل» عليه`, `rows.${i}.chargeTypeId`);
        seen.add(row.chargeTypeId);
    }
    const prepared: PreparedCharge[] = [];
    for (const [i, row] of data.rows.entries()) prepared.push(await prepareRow(tx, ctx, row, i));

    if (!data.allowNegative) {
        const short = await vaultShortfalls(
            tx,
            prepared.flatMap((p) => (p.payer.kind === "vault" ? [{ vaultId: p.payer.vaultId, currency: p.row.currency, amount: p.row.amount }] : [])),
        );
        if (short.length) throw new DomainError(t("warn.negativeVault"), "allowNegative");
    }

    const out = [];
    for (const p of prepared) out.push(await postCharge(tx, ctx, p, data.date, userId));
    return { charges: out };
}

/** Cancels a charge (A14): reverses its entry and marks it cancelled with the reason. Both stay visible. */
export async function cancelCharge(tx: DbOrTx, chargeId: string, reason: string, userId: string, date: string = todayISO()) {
    const why = reason.trim();
    if (!why) throw new DomainError("اكتب سبب الإلغاء", "reason");
    const [charge] = await tx.select().from(containerCharges).where(eq(containerCharges.id, chargeId)).for("update");
    if (!charge) throw new DomainError("لم يُعثر على المصروف");
    if (charge.cancelledAt) throw new DomainError("هذا المصروف ملغى مسبقاً");
    const result = await reverseEntry(tx, charge.journalEntryId, why, date, userId);
    await tx.update(containerCharges).set({ cancelledAt: new Date(), cancelReason: why }).where(eq(containerCharges.id, chargeId));
    await audit(tx, {
        table: "container_charges",
        recordId: chargeId,
        action: "cancel",
        before: charge,
        after: { cancelReason: why, reversalEntryId: result.entryId },
        userId,
    });
    return result;
}

export interface ResplitItem {
    chargeId: string;
    chargeTypeName: string;
    amount: string;
    currency: Currency;
    newMode: ChargeSplit["mode"];
    before: (Allocation & { traderName: string })[];
    after: (Allocation & { traderName: string })[];
}

const sameParts = (a: Allocation[], b: Allocation[]) => {
    const key = (xs: Allocation[]) =>
        xs
            .filter((x) => Number(x.amount) > 0)
            .map((x) => `${x.traderId}:${Number(x.amount)}`)
            .sort()
            .join("|");
    return key(a) === key(b);
};

/**
 * Active charges whose saved parts no longer match the container's shares (PRD §5.3 "changing shares later").
 * By-share charges follow the shares; one-trader and manual charges keep their parts while those traders are still
 * on the container, otherwise they fall back to the shares.
 */
export async function planResplit(db: DbOrTx, containerId: string): Promise<ResplitItem[]> {
    const ctx = await loadContainer(db, containerId, false);
    const active = await db
        .select({
            id: containerCharges.id,
            amount: containerCharges.amount,
            currency: containerCharges.currency,
            splitMode: containerCharges.splitMode,
            typeName: chargeTypes.name,
        })
        .from(containerCharges)
        .innerJoin(chargeTypes, eq(chargeTypes.id, containerCharges.chargeTypeId))
        .where(and(eq(containerCharges.containerId, containerId), isNull(containerCharges.cancelledAt), isNull(containerCharges.supersededBy)))
        .orderBy(asc(containerCharges.createdAt));
    if (!active.length) return [];

    const allocs = await db
        .select({ chargeId: containerChargeAllocations.chargeId, traderId: containerChargeAllocations.traderId, amount: containerChargeAllocations.amount })
        .from(containerChargeAllocations)
        .where(
            inArray(
                containerChargeAllocations.chargeId,
                active.map((c) => c.id),
            ),
        );
    const traderIds = [...new Set([...allocs.map((a) => a.traderId), ...ctx.shares.map((s) => s.traderId)])];
    const names = new Map(
        (await db.select({ id: traders.id, name: traders.name }).from(traders).where(inArray(traders.id, traderIds))).map((x) => [x.id, x.name]),
    );
    const onContainer = new Set(ctx.shares.map((s) => s.traderId));
    const named = (xs: Allocation[]) => xs.map((x) => ({ ...x, traderName: names.get(x.traderId) ?? "" }));

    const out: ResplitItem[] = [];
    for (const c of active) {
        const before = allocs.filter((a) => a.chargeId === c.id).map((a) => ({ traderId: a.traderId, amount: a.amount }));
        const keepsParts = c.splitMode !== "by_share" && before.every((a) => Number(a.amount) === 0 || onContainer.has(a.traderId));
        if (keepsParts) continue;
        let after: Allocation[];
        try {
            after = allocateCharge({ amount: c.amount, currency: c.currency, unit: ctx.splitUnit, shares: ctx.shares, split: { mode: "by_share" } });
        } catch {
            continue;
        }
        if (sameParts(before, after)) continue;
        out.push({
            chargeId: c.id,
            chargeTypeName: c.typeName,
            amount: c.amount,
            currency: c.currency,
            newMode: "by_share",
            before: named(before),
            after: named(after.filter((a) => Number(a.amount) > 0)),
        });
    }
    return out;
}

/** Cancels and re-posts every charge planResplit lists, in one transaction. The cash side is unchanged. */
export async function resplitCharges(tx: DbOrTx, containerId: string, userId: string, date: string = todayISO()): Promise<{ count: number }> {
    const ctx = await loadContainer(tx, containerId, true);
    const plan = await planResplit(tx, containerId);
    for (const item of plan) {
        const [old] = await tx.select().from(containerCharges).where(eq(containerCharges.id, item.chargeId));
        await cancelCharge(tx, item.chargeId, RESPLIT_REASON, userId, date);
        const [type] = await tx.select({ name: chargeTypes.name }).from(chargeTypes).where(eq(chargeTypes.id, old.chargeTypeId));
        const payer: Payer = old.isFee
            ? { kind: "fee", label: "ربح الشركة" }
            : old.paidFromVaultId
              ? await vaultPayer(tx, old.paidByPartyId, old.paidFromVaultId)
              : { kind: "party", partyId: old.paidByPartyId!, label: await partyName(tx, old.paidByPartyId!) };
        await postCharge(
            tx,
            ctx,
            {
                row: {
                    chargeTypeId: old.chargeTypeId,
                    amount: old.amount,
                    currency: old.currency,
                    paidByPartyId: old.paidByPartyId,
                    vaultId: old.paidFromVaultId,
                    split: { mode: "by_share" },
                    note: old.note,
                },
                typeName: type.name,
                isFee: old.isFee,
                payer,
                split: { mode: "by_share" },
                allocations: allocateCharge({
                    amount: old.amount,
                    currency: old.currency,
                    unit: ctx.splitUnit,
                    shares: ctx.shares,
                    split: { mode: "by_share" },
                }),
            },
            date,
            userId,
        );
    }
    return { count: plan.length };
}

async function partyName(tx: DbOrTx, id: string) {
    const [p] = await tx.select({ name: parties.name }).from(parties).where(eq(parties.id, id));
    return p?.name ?? "";
}

async function vaultPayer(tx: DbOrTx, partyId: string | null, vaultId: string): Promise<Payer> {
    const [v] = await tx.select({ name: vaults.name }).from(vaults).where(eq(vaults.id, vaultId));
    const who = partyId ? await partyName(tx, partyId) : "شركتنا";
    return { kind: "vault", vaultId, label: `${who} · ${v?.name ?? ""}`, vaultName: v?.name ?? "" };
}
