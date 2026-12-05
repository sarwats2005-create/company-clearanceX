import { eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import "server-only";
import type { DbOrTx } from "@/db";
import { accounts, journalEntries, journalLines } from "@/db/schema";
import { LedgerError, postEntry } from "./post-entry";

/**
 * First half of an edit (owner, 2026-12-05: "edit in place, keep history"). Money records are never changed, so an edit
 * takes the old entry's lines back with a hidden "revision" entry on the old date (the old version nets to zero), marks
 * the old entry as replaced, and frees its receipt number. The caller then posts the new version with `id` = the returned
 * id and `receiptNo` = the returned number, so the receipt keeps its number and the vault balance updates by itself.
 */
export async function reviseEntry(
    tx: DbOrTx,
    entryId: string,
    userId?: string | null,
): Promise<{ newEntryId: string; receiptNo: string | null; old: typeof journalEntries.$inferSelect }> {
    const [old] = await tx.select().from(journalEntries).where(eq(journalEntries.id, entryId)).for("update");
    if (!old) throw new LedgerError("not_found");
    if (old.cancelledAt) throw new LedgerError("already_cancelled");
    if (old.supersededBy || old.type === "reversal" || old.type === "revision") throw new LedgerError("cannot_reverse");

    const lines = await tx
        .select({
            kind: accounts.kind,
            refId: accounts.refId,
            currency: journalLines.currency,
            debit: journalLines.debit,
            credit: journalLines.credit,
            memo: journalLines.memo,
        })
        .from(journalLines)
        .innerJoin(accounts, eq(accounts.id, journalLines.accountId))
        .where(eq(journalLines.entryId, entryId));

    await postEntry(tx, {
        type: "revision",
        date: old.entryDate,
        description: `تعديل: ${old.description}`,
        counterpartyLabel: old.counterpartyLabel,
        amount: old.amount,
        currency: old.currency,
        containerId: old.containerId,
        meta: { revises: old.id, revisesReceiptNo: old.receiptNo },
        userId,
        reversesEntryId: old.id,
        lines: lines.map((l) => ({
            account: { kind: l.kind, refId: l.refId },
            currency: l.currency,
            debit: Number(l.credit) > 0 ? l.credit : undefined,
            credit: Number(l.debit) > 0 ? l.debit : undefined,
            memo: l.memo,
        })),
    });

    const newEntryId = randomUUID();
    await tx.update(journalEntries).set({ supersededBy: newEntryId, supersededAt: new Date(), receiptNo: null }).where(eq(journalEntries.id, entryId));
    return { newEntryId, receiptNo: old.receiptNo, old };
}
