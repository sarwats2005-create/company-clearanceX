import Decimal from "decimal.js";
import { sql } from "drizzle-orm";
import "server-only";
import type { DbOrTx } from "@/db";
import type { Currency } from "@/db/schema";
import { getBalance } from "@/features/ledger/balances";
import type { DebtBucket, TraderDebts } from "./payment-plan";

export type { TraderDebts };

/**
 * A customer's debt split by container and by who paid each expense (the owner, or a clearance company).
 * Cancelled charges don't count. A charge the owner paid from his vault, and the fee, are the owner's share.
 */
export async function getTraderDebts(db: DbOrTx, traderId: string, currency: Currency): Promise<TraderDebts> {
    const rows = await db.execute<{
        container_id: string;
        container_number: string;
        party_id: string | null;
        party_name: string | null;
        amount: string;
    }>(sql`
        SELECT container_id, container_number, party_id, party_name, sum(amount) AS amount
          FROM (SELECT c.id AS container_id, c.container_number, c.registered_on, c.created_at AS c_created, ch.created_at AS ch_created, a.amount,
                       CASE WHEN ch.is_fee OR ch.paid_from_vault_id IS NOT NULL OR p.kind = 'self' THEN NULL ELSE ch.paid_by_party_id END AS party_id,
                       CASE WHEN ch.is_fee OR ch.paid_from_vault_id IS NOT NULL OR p.kind = 'self' THEN NULL ELSE p.name END AS party_name
                  FROM container_charge_allocations a
                  JOIN container_charges ch ON ch.id = a.charge_id AND ch.cancelled_at IS NULL AND ch.superseded_by IS NULL
                  JOIN containers c ON c.id = ch.container_id
                  LEFT JOIN parties p ON p.id = ch.paid_by_party_id
                 WHERE a.trader_id = ${traderId} AND ch.currency = ${currency}) x
         GROUP BY container_id, container_number, party_id, party_name
         ORDER BY min(registered_on), min(c_created), container_id, (party_id IS NULL), min(ch_created)`);
    const buckets: DebtBucket[] = rows.rows
        .filter((r) => new Decimal(r.amount).gt(0))
        .map((r) => ({
            containerId: r.container_id,
            containerNumber: r.container_number,
            partyId: r.party_id,
            partyName: r.party_name,
            amount: new Decimal(r.amount).toString(),
        }));
    const balance = await getBalance(db, { kind: "trader", refId: traderId }, currency);
    const total = buckets.reduce((s, b) => s.plus(b.amount), new Decimal(0));
    const owed: Record<string, string> = {};
    for (const id of new Set(buckets.flatMap((b) => (b.partyId ? [b.partyId] : [])))) {
        const bal = new Decimal(await getBalance(db, { kind: "party", refId: id }, currency));
        owed[id] = Decimal.max(0, bal.neg()).toString();
    }
    return { currency, balance, buckets, paidBefore: total.minus(balance).toString(), owed };
}
