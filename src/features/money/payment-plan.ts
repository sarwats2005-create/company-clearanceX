/**
 * What a customer's payment covers (owner's rules, 2026-11-28). Pure, so the form can preview it and the
 * server can check it with the same code.
 *
 * - Containers are paid oldest first.
 * - Inside a container, what the clearance companies paid is covered before the owner's own part
 *   (his fee and the expenses he paid himself).
 * - Anything above the debt stays as the customer's credit; it is used on the next container automatically,
 *   because the next payment's starting point already includes it.
 */
import Decimal from "decimal.js";
import type { Currency } from "@/db/schema";

/** One slice of a customer's debt: a company's share of a container, or the owner's share (partyId null). */
export interface DebtBucket {
    containerId: string;
    containerNumber: string;
    partyId: string | null;
    partyName: string | null;
    amount: string;
}

/** A customer's debt in one currency, as read from the database (features/money/debts.ts). */
export interface TraderDebts {
    currency: Currency;
    /** What the customer owes now in this currency (negative = credit). */
    balance: string;
    /** Oldest container first; inside a container, the companies' shares before the owner's. */
    buckets: DebtBucket[];
    /** Total charged − balance: what is already paid toward the buckets. */
    paidBefore: string;
    /** What we owe each company now in this currency (positive), for the companies in the buckets. */
    owed: Record<string, string>;
}

export interface PaymentPlan {
    /** Per container, how much of this payment went to it (in order). */
    covered: { containerId: string; containerNumber: string; amount: string }[];
    /** Per company, how much of this payment is its share (what can be handed to it now). */
    byParty: { partyId: string; partyName: string; amount: string }[];
    /** The owner's share of this payment (his fee, his own expenses, an old balance). */
    owner: string;
    /** What is left over after every container: the customer's credit. */
    credit: string;
}

const D = (x: string | number) => new Decimal(x);

/**
 * `paidBefore` = what the customer had already paid toward these buckets (total charged − balance).
 * Negative means an older debt with no container (an opening balance, a refund): that is paid first and
 * belongs to the owner.
 */
export function planPayment(buckets: DebtBucket[], paidBefore: string, amount: string): PaymentPlan {
    let left = D(amount);
    let skip = D(paidBefore);
    let owner = D(0);
    const covered = new Map<string, { containerId: string; containerNumber: string; amount: Decimal }>();
    const byParty = new Map<string, { partyId: string; partyName: string; amount: Decimal }>();

    if (skip.lt(0)) {
        const old = Decimal.min(left, skip.neg());
        owner = owner.plus(old);
        left = left.minus(old);
        skip = D(0);
    }
    for (const b of buckets) {
        if (left.lte(0)) break;
        let size = D(b.amount);
        if (size.lte(0)) continue;
        const already = Decimal.min(size, skip);
        skip = skip.minus(already);
        size = size.minus(already);
        if (size.lte(0)) continue;
        const take = Decimal.min(size, left);
        left = left.minus(take);
        const c = covered.get(b.containerId) ?? { containerId: b.containerId, containerNumber: b.containerNumber, amount: D(0) };
        c.amount = c.amount.plus(take);
        covered.set(b.containerId, c);
        if (b.partyId) {
            const p = byParty.get(b.partyId) ?? { partyId: b.partyId, partyName: b.partyName ?? "", amount: D(0) };
            p.amount = p.amount.plus(take);
            byParty.set(b.partyId, p);
        } else owner = owner.plus(take);
    }
    return {
        covered: [...covered.values()].map((c) => ({ ...c, amount: c.amount.toString() })),
        byParty: [...byParty.values()].map((p) => ({ ...p, amount: p.amount.toString() })),
        owner: owner.toString(),
        credit: Decimal.max(left, 0).toString(),
    };
}

/**
 * What to hand to each company by default: its share of this payment, never more than we still owe it.
 * `owed` = what we owe each company now (positive).
 */
export function defaultPasses(plan: PaymentPlan, owed: Record<string, string>): { partyId: string; partyName: string; amount: string }[] {
    return plan.byParty
        .map((p) => ({ ...p, amount: Decimal.max(0, Decimal.min(D(p.amount), D(owed[p.partyId] ?? 0))).toString() }))
        .filter((p) => D(p.amount).gt(0));
}
