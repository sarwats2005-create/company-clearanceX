import { asc, eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db, withTx } from "@/db";
import { chargeTypes, containerCharges, containerSizes, journalEntries, parties, shippingLines, traders, users, vaults } from "@/db/schema";
import { seed } from "@/db/seed";
import { getChargeSheetData } from "@/features/charges/queries";
import * as charges from "@/features/charges/service";
import * as containers from "@/features/containers/service";
import { getBalance } from "@/features/ledger/balances";
import { getStatement } from "@/features/ledger/statements";
import { getReceipt, getReceiptEdits, listJournal } from "@/features/money/queries";
import * as money from "@/features/money/service";
import { arrived, closeDb, resetDb } from "../helpers/db";

/** Owner's rules of 2026-12-05: expenses after arrival, each type once per container, and edits that keep the receipt number. */
const D = "2026-12-01";
let ownerId: string;
let ahmed: string;
let ummQasr: string;
let self: string;
let main: string;
let msc: string;
let size40: string;
const type: Record<string, string> = {};

const bal = (kind: "trader" | "party" | "vault", refId: string, currency: "IQD" | "USD" = "IQD") => getBalance(db, { kind, refId }, currency);
const post = (input: money.MoneyInput) => withTx((tx) => money.postMoney(tx, input, ownerId));
const create = (number: string) =>
    withTx((tx) =>
        containers.createContainer(
            tx,
            { containerNumber: number, shippingLineId: msc, containerSizeId: size40, isShared: false, shares: [{ traderId: ahmed }] },
            ownerId,
        ),
    );
const add = (containerId: string, rows: Parameters<typeof charges.addCharges>[1]["rows"]) =>
    withTx((tx) => charges.addCharges(tx, { containerId, date: D, rows }, ownerId));

beforeEach(async () => {
    await resetDb();
    await seed(db, { username: "owner", password: "owner-pass-123", name: "أبو علي" });
    ownerId = (await db.select().from(users))[0].id;
    msc = (await db.select().from(shippingLines).orderBy(asc(shippingLines.sortOrder)))[0].id;
    size40 = (await db.select().from(containerSizes).where(eq(containerSizes.code, "40ft")))[0].id;
    ahmed = (await db.insert(traders).values({ name: "أحمد كاظم" }).returning())[0].id;
    ummQasr = (await db.select().from(parties).where(eq(parties.name, "شراكة تخليص أم قصر")))[0].id;
    self = (await db.select().from(parties).where(eq(parties.kind, "self")))[0].id;
    main = (await db.select().from(vaults).where(eq(vaults.kind, "main")))[0].id;
    for (const ct of await db.select().from(chargeTypes)) type[ct.name] = ct.id;
});
afterAll(closeDb);

describe("container expenses (owner, 2026-12-05)", () => {
    it("are refused before the container reaches Umm Qasr, sea freight included", async () => {
        const c = await create("MSCU4829175");
        await expect(add(c.id, [{ chargeTypeId: type["أجور نقل بحري"], amount: "1800", currency: "USD", paidByPartyId: ummQasr }])).rejects.toThrow(
            "وصول إلى أم قصر",
        );
        await arrived(c);
        await add(c.id, [{ chargeTypeId: type["أجور نقل بحري"], amount: "1800", currency: "USD", paidByPartyId: ummQasr }]);
    });

    it("take each type once: a used type is refused and shown as used on the expenses sheet", async () => {
        const c = await arrived(await create("MSCU4829175"));
        await add(c.id, [{ chargeTypeId: type["غرامة ميناء"], amount: "300000", currency: "IQD", paidByPartyId: ummQasr }]);
        await expect(add(c.id, [{ chargeTypeId: type["غرامة ميناء"], amount: "1000", currency: "IQD", paidByPartyId: ummQasr }])).rejects.toThrow(
            "مسجّل على هذه الحاوية مسبقاً",
        );
        await expect(
            add(c.id, [
                { chargeTypeId: type["كمرك بصرة"], amount: "10", currency: "USD", paidByPartyId: ummQasr },
                { chargeTypeId: type["كمرك بصرة"], amount: "20", currency: "USD", paidByPartyId: ummQasr },
            ]),
        ).rejects.toThrow("مسجّل على هذه الحاوية مسبقاً");
        expect((await getChargeSheetData(db, c.id))!.usedTypeIds).toEqual([type["غرامة ميناء"]]);
    });

    it("can be edited: everything changes, balances follow, the old one stays as history and its type is free again", async () => {
        const c = await arrived(await create("MSCU4829175"));
        const { charges: added } = await add(c.id, [{ chargeTypeId: type["غرامة ميناء"], amount: "1990000", currency: "IQD", paidByPartyId: ummQasr }]);
        expect(await bal("party", ummQasr)).toBe("-1990000");

        // Paid by Umm Qasr → now paid by the owner from the main vault, with a corrected amount: a vault receipt appears.
        await post({ kind: "deposit", date: D, vaultId: main, amount: "5000000", currency: "IQD", note: "رأس مال" });
        const edited = await withTx((tx) =>
            charges.editCharge(
                tx,
                {
                    chargeId: added[0].chargeId,
                    reason: "المبلغ كُتب خطأ",
                    row: { chargeTypeId: type["غرامة ميناء"], amount: "1900000", currency: "IQD", paidByPartyId: self, vaultId: main },
                },
                ownerId,
            ),
        );
        expect(await bal("party", ummQasr)).toBe("0");
        expect(await bal("trader", ahmed)).toBe("1900000");
        expect(await bal("vault", main)).toBe("3100000");
        expect(edited.receiptNo).toMatch(/^ص-/);

        const rows = await db.select().from(containerCharges).where(eq(containerCharges.containerId, c.id));
        const old = rows.find((r) => r.id === added[0].chargeId)!;
        expect(old.supersededBy).toBe(edited.chargeId);
        // The edited type is still the container's (once); editing it again works, adding it again doesn't.
        await expect(add(c.id, [{ chargeTypeId: type["غرامة ميناء"], amount: "1", currency: "IQD", paidByPartyId: ummQasr }])).rejects.toThrow("مسجّل");
        await expect(
            withTx((tx) =>
                charges.editCharge(
                    tx,
                    { chargeId: added[0].chargeId, row: { chargeTypeId: type["غرامة ميناء"], amount: "1", currency: "IQD", paidByPartyId: ummQasr } },
                    ownerId,
                ),
            ),
        ).rejects.toThrow("عُدّل مسبقاً");
    });
});

describe("editing a receipt (owner, 2026-12-05)", () => {
    it("keeps its number, updates the vault, hides the old version and records old → new with who and when", async () => {
        const r = await post({ kind: "deposit", date: D, vaultId: main, amount: "1000000", currency: "IQD", note: "إيداع" });
        expect(await bal("vault", main)).toBe("1000000");
        const e = await withTx((tx) =>
            money.editMoney(tx, r.entryId, { kind: "deposit", date: D, vaultId: main, amount: "1500000", currency: "IQD", note: "إيداع مصحح" }, ownerId),
        );
        expect(e.receiptNo).toBe(r.receiptNo);
        expect(await bal("vault", main)).toBe("1500000");

        const now = (await getReceipt(db, e.entryId))!;
        expect(now.receiptNo).toBe(r.receiptNo);
        expect(now.amount).toBe("1500000.00");
        expect(await getReceipt(db, r.entryId)).toBeNull(); // the old version has no number now

        const list = await listJournal(db, { page: 1 });
        expect(list.rows.filter((x) => x.receiptNo === r.receiptNo)).toHaveLength(1);
        const st = await getStatement(db, { kind: "vault", refId: main }, "IQD");
        expect(st.rows).toHaveLength(1);
        expect(st.closing).toBe("1500000");

        const edits = await getReceiptEdits(db, r.receiptNo);
        expect(edits).toHaveLength(1);
        expect(edits[0]).toMatchObject({ by: "أبو علي", before: { amount: "1000000.00" }, after: { amount: "1500000" } });
        const [old] = await db.select().from(journalEntries).where(eq(journalEntries.id, r.entryId));
        expect(old.supersededBy).toBe(e.entryId);
    });

    it("refuses a cancelled receipt, a different kind, and an old version", async () => {
        const r = await post({ kind: "deposit", date: D, vaultId: main, amount: "1000", currency: "IQD", note: "إيداع" });
        await expect(
            withTx((tx) => money.editMoney(tx, r.entryId, { kind: "withdraw", date: D, vaultId: main, amount: "1", currency: "IQD" }, ownerId)),
        ).rejects.toThrow("نوع الوصل");
        const e = await withTx((tx) => money.editMoney(tx, r.entryId, { kind: "deposit", date: D, vaultId: main, amount: "2000", currency: "IQD" }, ownerId));
        await expect(
            withTx((tx) => money.editMoney(tx, r.entryId, { kind: "deposit", date: D, vaultId: main, amount: "3000", currency: "IQD" }, ownerId)),
        ).rejects.toThrow();
        await withTx((tx) => money.cancelReceipt(tx, e.entryId, "خطأ", ownerId));
        await expect(
            withTx((tx) => money.editMoney(tx, e.entryId, { kind: "deposit", date: D, vaultId: main, amount: "3000", currency: "IQD" }, ownerId)),
        ).rejects.toThrow("ملغى");
        expect(await bal("vault", main)).toBe("0");
    });

    it("can't be faked in the database: a number only moves to the entry that replaces it", async () => {
        const r = await post({ kind: "deposit", date: D, vaultId: main, amount: "1000", currency: "IQD", note: "إيداع" });
        await expect(db.update(journalEntries).set({ receiptNo: null }).where(eq(journalEntries.id, r.entryId))).rejects.toThrow();
        await expect(db.update(journalEntries).set({ amount: "5" }).where(eq(journalEntries.id, r.entryId))).rejects.toThrow();
    });
});
