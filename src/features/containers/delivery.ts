import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import type { DbOrTx } from "@/db";
import { type Currency, containerCharges, containerShares, traders } from "@/db/schema";
import { getBalancesMany } from "@/features/ledger/balances";
import { DomainError } from "@/lib/errors";
import { balanceSide, formatMoney } from "@/lib/format";

export interface DeliveryCheck {
    /** At least one active expense on the container. */
    hasCharges: boolean;
    /** The container's traders who still owe us anything, in either currency. */
    owing: { traderId: string; name: string; balance: Record<Currency, string> }[];
}

/**
 * «تم التسليم» is the last stage, reached only when everything is settled (owner, 2026-12-05): the container has its
 * expenses, and every trader on it has paid his whole account (nothing «عليه لنا»).
 */
export async function getDeliveryCheck(db: DbOrTx, containerId: string): Promise<DeliveryCheck> {
    const [charge] = await db
        .select({ id: containerCharges.id })
        .from(containerCharges)
        .where(and(eq(containerCharges.containerId, containerId), isNull(containerCharges.cancelledAt), isNull(containerCharges.supersededBy)))
        .limit(1);
    const people = await db
        .select({ traderId: containerShares.traderId, name: traders.name })
        .from(containerShares)
        .innerJoin(traders, eq(traders.id, containerShares.traderId))
        .where(eq(containerShares.containerId, containerId));
    const balances = await getBalancesMany(
        db,
        "trader",
        people.map((p) => p.traderId),
    );
    const owing = people
        .map((p) => ({ ...p, balance: balances.get(p.traderId)! }))
        .filter((p) => (["USD", "IQD"] as Currency[]).some((c) => balanceSide(p.balance[c], c) === "owesUs"));
    return { hasCharges: !!charge, owing };
}

/** "عليه لنا 1,200 $ و 300,000 د.ع" for one trader. */
export function owedText(balance: Record<Currency, string>): string {
    return (["USD", "IQD"] as Currency[])
        .filter((c) => balanceSide(balance[c], c) === "owesUs")
        .map((c) => formatMoney(balance[c], c))
        .join(" و ");
}

/** Throws the owner-facing reason when the container cannot be delivered yet. */
export function assertCanDeliver(check: DeliveryCheck): void {
    if (!check.hasCharges) throw new DomainError("لا تُسلَّم الحاوية بدون مصاريف. أدخل مصاريفها أولاً", "to");
    if (check.owing.length) {
        const who = check.owing.map((o) => `${o.name} (عليه لنا ${owedText(o.balance)})`).join("، ");
        throw new DomainError(`لا تُسلَّم الحاوية قبل أن يسدّد التاجر كل ما عليه: ${who}`, "to");
    }
}
