/** Pure state of the money forms (PRD §8.7): defaults, linked cross-currency fields, checks, and the action input. */
import Decimal from "decimal.js";
import type { Currency, VaultKind } from "@/db/schema";
import { formatMoney } from "@/lib/format";
import { normalizeDigits, parseAmount } from "@/lib/money";
import { type SentenceInput, convertAtRate, moneySentence, rateOf } from "./describe";
import { type PaymentPlan, type TraderDebts, defaultPasses, planPayment } from "./payment-plan";
import { type MoneyInput, type MoneyKind, type PayReason, otherCurrency } from "./schemas";

export type Balances = Record<Currency, string>;

export interface MoneyFormOptions {
    traders: { id: string; name: string; phone: string | null; balance: Balances }[];
    /** Active parties other than our own company. Negative balance = we owe them. */
    parties: { id: string; name: string; balance: Balances }[];
    vaults: { id: string; name: string; kind: VaultKind; allowedCurrencies: Currency[]; balance: Balances }[];
    categories: { id: string; name: string }[];
    defaultVaults: Partial<Record<Currency, string>>;
    /** Dinars per dollar to pre-fill. */
    defaultRate: string;
}

export const KIND_BY_SLUG: Record<string, MoneyKind> = {
    "receive-trader": "receive_trader",
    "receive-party": "receive_party",
    deposit: "deposit",
    "pay-party": "pay_party",
    "pay-trader": "pay_trader",
    withdraw: "withdraw",
    transfer: "transfer",
    exchange: "exchange",
    expense: "expense",
};
export const SLUG_BY_KIND = Object.fromEntries(Object.entries(KIND_BY_SLUG).map(([s, k]) => [k, s])) as Record<MoneyKind, string>;

export interface MoneyFormState {
    kind: MoneyKind;
    date: string | null;
    /** The paid amount; for an exchange, what leaves the first vault. */
    amount: string;
    currency: Currency;
    vaultId: string | null;
    traderId: string | null;
    partyId: string | null;
    categoryId: string | null;
    payReason: PayReason;
    payee: string;
    /** The reason (البيان). Required; for a customer's payment it is written for the owner until he edits it. */
    note: string;
    noteTouched: boolean;
    /** Customer payment: hand the companies' share to them now ("أسلّمها الآن"). */
    passOn: boolean;
    /** Amounts the owner typed per company (empty = the suggested amount). */
    passAmounts: Record<string, string>;
    /** "الدفع بعملة أخرى" (receive from a trader / pay a party). */
    fxOn: boolean;
    rate: string;
    debtAmount: string;
    fromVaultId: string | null;
    toVaultId: string | null;
    /** Exchange: what arrives in the second vault. */
    toAmount: string;
}

export interface Prefill {
    trader?: string;
    party?: string;
    vault?: string;
    currency?: string;
}

const accepts = (o: MoneyFormOptions, vaultId: string | null | undefined, c: Currency) =>
    !!vaultId && !!o.vaults.find((v) => v.id === vaultId)?.allowedCurrencies.includes(c);

/** The default vault for a currency, keeping the current one when it still fits. */
export function vaultFor(o: MoneyFormOptions, c: Currency, current?: string | null): string | null {
    if (accepts(o, current, c)) return current!;
    const d = o.defaultVaults[c];
    if (accepts(o, d, c)) return d!;
    return o.vaults.find((v) => v.allowedCurrencies.includes(c))?.id ?? null;
}

/** "2400.00" → "2400" for an input field. */
const plain = (x: string) => new Decimal(x).toString();

export function emptyForm(kind: MoneyKind, o: MoneyFormOptions, today: string, prefill: Prefill): MoneyFormState {
    const currency: Currency = prefill.currency === "USD" || prefill.currency === "IQD" ? prefill.currency : "IQD";
    const vault = vaultFor(o, currency, prefill.vault);
    return {
        kind,
        date: today,
        amount: "",
        currency,
        vaultId: vault,
        traderId: o.traders.some((x) => x.id === prefill.trader) ? prefill.trader! : null,
        partyId: o.parties.some((x) => x.id === prefill.party) ? prefill.party! : null,
        categoryId: null,
        payReason: "other",
        payee: "",
        note: "",
        noteTouched: false,
        passOn: true,
        passAmounts: {},
        fxOn: false,
        rate: o.defaultRate,
        debtAmount: "",
        fromVaultId: vault,
        toVaultId: kind === "exchange" ? vaultFor(o, otherCurrency(currency)) : null,
        toAmount: "",
    };
}

/** A typed rate ("1,310", "١٣١٠", "1310.5") as a plain positive number, or null. */
export function parseRate(raw: string): string | null {
    const s = normalizeDigits(raw)
        .replace(/[\s,٬،]/g, "")
        .replace(/٫/g, ".");
    if (!/^\d+(\.\d+)?$/.test(s)) return null;
    const d = new Decimal(s);
    return d.gt(0) ? d.toString() : null;
}

/** The other side at the current rate, or "" when it can't be computed yet. */
function converted(amount: string, from: Currency, rate: string): string {
    const a = parseAmount(amount, from);
    const r = parseRate(rate);
    if (a === null || r === null) return "";
    return convertAtRate(a, from, r) ?? "";
}

const linked = (f: MoneyFormState) => f.kind === "exchange" || f.fxOn;

export function onAmountChange(f: MoneyFormState, amount: string): MoneyFormState {
    const next = { ...f, amount };
    if (!linked(f)) return next;
    const other = converted(amount, f.currency, f.rate);
    return f.kind === "exchange" ? { ...next, toAmount: other } : { ...next, debtAmount: other };
}

export function onRateChange(f: MoneyFormState, rate: string): MoneyFormState {
    const next = { ...f, rate };
    const other = converted(f.amount, f.currency, rate);
    return f.kind === "exchange" ? { ...next, toAmount: other } : { ...next, debtAmount: other };
}

/** The owner typed the other side (debt or received amount): the rate follows. */
export function onDebtChange(f: MoneyFormState, value: string): MoneyFormState {
    const next = f.kind === "exchange" ? { ...f, toAmount: value } : { ...f, debtAmount: value };
    const a = parseAmount(f.amount, f.currency);
    const b = parseAmount(value, otherCurrency(f.currency));
    const r = a && b ? rateOf({ amount: a, currency: f.currency }, { amount: b, currency: otherCurrency(f.currency) }) : null;
    return r ? { ...next, rate: plain(r) } : next;
}

/** "تسديد الدين كاملاً" / "تسديد كامل المستحق": what fills the amount (and the debt side when paying in the other currency). */
export function fullAmount(kind: MoneyKind, f: MoneyFormState, o: MoneyFormOptions): { amount: string; debtAmount?: string } | null {
    let balance: Balances | undefined;
    let sign = 1;
    if (kind === "receive_trader") balance = o.traders.find((x) => x.id === f.traderId)?.balance;
    else if (kind === "pay_party") {
        balance = o.parties.find((x) => x.id === f.partyId)?.balance;
        sign = -1;
    }
    if (!balance) return null;
    const debtCurrency = f.fxOn ? otherCurrency(f.currency) : f.currency;
    const owed = new Decimal(balance[debtCurrency]).mul(sign);
    if (owed.lte(0)) return null;
    if (!f.fxOn) return { amount: plain(owed.toString()) };
    const paid = converted(owed.toString(), debtCurrency, f.rate);
    return paid ? { amount: plain(paid), debtAmount: plain(owed.toString()) } : null;
}

export type FormErrors = Record<string, string>;

const needsVault: MoneyKind[] = ["receive_trader", "receive_party", "deposit", "pay_party", "pay_trader", "withdraw", "expense"];

/** What the form can tell the owner before asking the server. Keys match the server's field names. */
export function validateForm(kind: MoneyKind, f: MoneyFormState, extra?: PaymentExtra): FormErrors {
    const e: FormErrors = {};
    const pos = (raw: string, c: Currency) => {
        const a = parseAmount(raw, c);
        return a !== null && Number(a) > 0;
    };
    if (!f.date) e.date = "اختر التاريخ";
    if (!noteText(kind, f, extra).trim()) e.note = "اكتب البيان (سبب هذه الحركة)";
    if (kind === "receive_trader" && extra?.plan && f.passOn) {
        const debtCur = f.fxOn ? otherCurrency(f.currency) : f.currency;
        const debt = parseAmount(f.fxOn ? f.debtAmount : f.amount, debtCur);
        const passes = passesFor(f, extra);
        for (const p of passes) {
            if (parseAmount(p.amount, debtCur) === null) e[`passes.${p.partyId}`] = "اكتب المبلغ";
            else if (new Decimal(parseAmount(p.amount, debtCur)!).gt(extra.debts?.owed[p.partyId] ?? 0)) e[`passes.${p.partyId}`] = "أكبر مما لها علينا";
        }
        const total = passes.reduce((s, p) => s.plus(parseAmount(p.amount, debtCur) ?? 0), new Decimal(0));
        if (debt !== null && total.gt(debt)) e.passes = "ما يُسلَّم للجهات أكبر من الدفعة";
    }
    if ((kind === "receive_trader" || kind === "pay_trader") && !f.traderId) e.traderId = "اختر التاجر";
    if ((kind === "receive_party" || kind === "pay_party") && !f.partyId) e.partyId = "اختر الجهة";
    if (kind === "expense" && !f.categoryId) e.categoryId = "اختر التصنيف";
    if (needsVault.includes(kind) && !f.vaultId) e.vaultId = "اختر القاصة";
    if (kind === "transfer" || kind === "exchange") {
        if (!f.fromVaultId) e.fromVaultId = "اختر القاصة";
        if (!f.toVaultId) e.toVaultId = "اختر القاصة";
        else if (kind === "transfer" && f.toVaultId === f.fromVaultId) e.toVaultId = "اختر قاصة غير القاصة التي يخرج منها المبلغ";
    }
    if (!pos(f.amount, f.currency)) e[kind === "exchange" ? "fromAmount" : "amount"] = "اكتب المبلغ";
    if (kind === "exchange" && !pos(f.toAmount, otherCurrency(f.currency))) e.toAmount = "اكتب المبلغ";
    if (linked(f) && !parseRate(f.rate)) e.rate = "اكتب سعر الصرف";
    if (linked(f) && kind !== "exchange" && !pos(f.debtAmount, otherCurrency(f.currency))) e["fx.debtAmount"] = "اكتب المبلغ";
    return e;
}

export function toMoneyInput(kind: MoneyKind, f: MoneyFormState, allowNegative: boolean, extra?: PaymentExtra): MoneyInput {
    const common = { date: f.date ?? "", note: noteText(kind, f, extra).trim(), allowNegative };
    const cash = { vaultId: f.vaultId ?? "", amount: f.amount, currency: f.currency };
    const fx = f.fxOn ? { debtCurrency: otherCurrency(f.currency), debtAmount: f.debtAmount } : null;
    switch (kind) {
        case "receive_trader":
            return {
                kind,
                ...common,
                ...cash,
                traderId: f.traderId ?? "",
                fx,
                passes: f.passOn ? passesFor(f, extra).map(({ partyId, amount }) => ({ partyId, amount })) : [],
            };
        case "pay_party":
            return { kind, ...common, ...cash, partyId: f.partyId ?? "", fx };
        case "receive_party":
            return { kind, ...common, ...cash, partyId: f.partyId ?? "" };
        case "pay_trader":
            return { kind, ...common, ...cash, traderId: f.traderId ?? "", reason: f.payReason };
        case "deposit":
        case "withdraw":
            return { kind, ...common, ...cash };
        case "transfer":
            return { kind, ...common, fromVaultId: f.fromVaultId ?? "", toVaultId: f.toVaultId ?? "", amount: f.amount, currency: f.currency };
        case "exchange":
            return {
                kind,
                ...common,
                fromVaultId: f.fromVaultId ?? "",
                fromCurrency: f.currency,
                fromAmount: f.amount,
                toVaultId: f.toVaultId ?? "",
                toAmount: f.toAmount,
            };
        case "expense":
            return { kind, ...common, ...cash, categoryId: f.categoryId ?? "", payee: f.payee.trim() || null };
    }
}

/** The confirmation sentence for the current form (names looked up in the options). */
export function formSentence(kind: MoneyKind, f: MoneyFormState, o: MoneyFormOptions): string {
    const vault = (id: string | null) => o.vaults.find((v) => v.id === id)?.name ?? "";
    const other = otherCurrency(f.currency);
    const amount = parseAmount(f.amount, f.currency) ?? "0";
    const s: SentenceInput = {
        amount,
        currency: f.currency,
        traderName: o.traders.find((x) => x.id === f.traderId)?.name,
        partyName: o.parties.find((x) => x.id === f.partyId)?.name,
        vaultName: vault(f.vaultId),
        fromVaultName: vault(f.fromVaultId),
        toVaultName: vault(f.toVaultId),
        categoryName: o.categories.find((x) => x.id === f.categoryId)?.name,
        payee: f.payee.trim() || null,
        payReason: f.payReason,
    };
    if (kind === "exchange") {
        const to = parseAmount(f.toAmount, other) ?? "0";
        s.exchange = { toAmount: to, toCurrency: other };
        s.rate = rateOf({ amount, currency: f.currency }, { amount: to, currency: other });
    } else if (f.fxOn && (kind === "receive_trader" || kind === "pay_party")) {
        const debt = parseAmount(f.debtAmount, other) ?? "0";
        s.fx = { debtCurrency: other, debtAmount: debt };
        s.rate = rateOf({ amount, currency: f.currency }, { amount: debt, currency: other });
    }
    return moneySentence(kind, s);
}

// ── Customer payment: what it covers and what goes to the companies (owner's rules, 2026-11-28) ─────────────

/** What the payment form knows besides its fields: the customer's debts and the plan for this amount. */
export interface PaymentExtra {
    debts?: TraderDebts | null;
    plan?: PaymentPlan | null;
    traderName?: string;
}

/** The amount that comes off the customer's debt (the debt side when paying in the other currency). */
export function debtSide(f: MoneyFormState): { amount: string | null; currency: Currency } {
    const currency = f.fxOn ? otherCurrency(f.currency) : f.currency;
    return { amount: parseAmount(f.fxOn ? f.debtAmount : f.amount, currency), currency };
}

/** Which containers this payment covers and each company's share; null until there is an amount and debts. */
export function paymentPlanFor(f: MoneyFormState, debts: TraderDebts | null | undefined): PaymentPlan | null {
    const d = debtSide(f);
    if (!debts || !d.amount || debts.currency !== d.currency || Number(d.amount) <= 0) return null;
    return planPayment(debts.buckets, debts.paidBefore, d.amount);
}

/** Per company: the suggested hand-over, replaced by what the owner typed. */
export function passesFor(f: MoneyFormState, extra?: PaymentExtra): { partyId: string; partyName: string; suggested: string; amount: string }[] {
    if (!extra?.plan || !extra.debts) return [];
    const suggested = new Map(defaultPasses(extra.plan, extra.debts.owed).map((p) => [p.partyId, p.amount]));
    return extra.plan.byParty
        .filter((p) => Number(extra.debts!.owed[p.partyId] ?? 0) > 0)
        .map((p) => {
            const s = suggested.get(p.partyId) ?? "0";
            const typed = f.passAmounts[p.partyId];
            return {
                partyId: p.partyId,
                partyName: p.partyName,
                suggested: s,
                amount: typed !== undefined && typed.trim() !== "" ? typed : formatMoney(s, extra.debts!.currency, { symbol: false }),
            };
        });
}

/** The reason written for the owner on a customer's payment: "دفعة من أحمد عن الحاوية MSCU…". */
export function autoNote(kind: MoneyKind, extra?: PaymentExtra): string {
    if (kind !== "receive_trader" || !extra?.traderName) return "";
    const nums = extra.plan?.covered.map((c) => c.containerNumber) ?? [];
    if (!nums.length) return `دفعة من ${extra.traderName}`;
    return `دفعة من ${extra.traderName} عن ${nums.length > 1 ? "الحاويات" : "الحاوية"} ${nums.join("، ")}`;
}

/** The reason that will be saved: the owner's text, or the written one until he edits it. */
export function noteText(kind: MoneyKind, f: MoneyFormState, extra?: PaymentExtra): string {
    return f.noteTouched || kind !== "receive_trader" ? f.note : autoNote(kind, extra);
}
