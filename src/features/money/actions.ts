"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, withTx } from "@/db";
import { requireSession } from "@/lib/auth";
import { DomainError } from "@/lib/errors";
import { runAction } from "@/lib/run-action";
import { getTraderDebts } from "./debts";
import { type MoneyInput, RETIRED_KINDS, cancelReceiptSchema } from "./schemas";
import * as service from "./service";

const done = () => revalidatePath("/", "layout");

/** Saves one money action and returns its receipt (PRD §8.7: the receipt page opens next). */
export async function postMoneyAction(input: MoneyInput) {
    return runAction(async () => {
        const s = await requireSession();
        if (RETIRED_KINDS.includes(input.kind)) throw new DomainError("هذه العملية لم تعد مستخدمة");
        const result = await withTx((tx) => service.postMoney(tx, input, s.userId));
        done();
        return result;
    });
}

/** Edits a receipt in place: same number, the vault updates, the old version stays in the history (owner, 2026-12-05). */
export async function editMoneyAction(entryId: string, input: MoneyInput) {
    return runAction(async () => {
        const s = await requireSession();
        const id = z.string().uuid().parse(entryId);
        if (RETIRED_KINDS.includes(input.kind)) throw new DomainError("هذه العملية لم تعد مستخدمة");
        const result = await withTx((tx) => service.editMoney(tx, id, input, s.userId));
        done();
        return result;
    });
}

/** Vaults this action would take below zero; the confirmation shows the warning (PRD §6.4). */
export async function checkMoneyAction(input: MoneyInput) {
    return runAction(async () => {
        await requireSession();
        return service.willGoNegative(db, input);
    });
}

export async function cancelReceiptAction(input: { entryId: string; reason: string }) {
    return runAction(async () => {
        const s = await requireSession();
        const data = cancelReceiptSchema.parse(input);
        const result = await withTx((tx) => service.cancelReceipt(tx, data.entryId, data.reason, s.userId));
        done();
        return { entryId: result.entryId, receiptNo: result.receiptNo };
    });
}

/** A customer's debt by container and by company, for the payment form's preview (what this payment covers). */
export async function traderDebtsAction(input: { traderId: string; currency: string }) {
    return runAction(async () => {
        await requireSession();
        const data = z.object({ traderId: z.string().uuid(), currency: z.enum(["IQD", "USD"]) }).parse(input);
        return getTraderDebts(db, data.traderId, data.currency);
    });
}
