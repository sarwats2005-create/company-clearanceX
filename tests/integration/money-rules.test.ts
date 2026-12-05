import { asc, eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db, withTx } from "@/db";
import { chargeTypes, containerSizes, entryContainers, journalEntries, parties, shippingLines, traders, users, vaults } from "@/db/schema";
import { seed } from "@/db/seed";
import * as accounts from "@/features/accounts/service";
import * as charges from "@/features/charges/service";
import * as containers from "@/features/containers/service";
import { getBalance } from "@/features/ledger/balances";
import { getReceipt } from "@/features/money/queries";
import * as money from "@/features/money/service";
import { arrived, closeDb, resetDb } from "../helpers/db";

/**
 * The owner's example (2026-11-28): a container with a 500,000 company fee and 5,300,000 of clearance expenses
 * paid by the Umm Qasr company. The customer pays 6,000,000: Umm Qasr's 5,300,000 is handed to it, 700,000
 * stays in the main vault, and 200,000 is the customer's credit.
 */
const D = "2026-11-28";
let ownerId: string;
let ahmed: string;
let ummQasr: string;
let self: string;
let main: string;
let usd: string;
let msc: string;
let size40: string;
const type: Record<string, string> = {};

const bal = (kind: "trader" | "party" | "vault" | "fee_income", refId: string | null, currency: "IQD" | "USD" = "IQD") =>
    getBalance(db, { kind, refId }, currency);
const post = (input: money.MoneyInput) => withTx((tx) => money.postMoney(tx, input, ownerId));

const newContainer = (number: string) =>
    withTx((tx) =>
        containers.createContainer(
            tx,
            { containerNumber: number, shippingLineId: msc, containerSizeId: size40, isShared: false, shares: [{ traderId: ahmed }] },
            ownerId,
        ),
    )
        .then((r) => arrived(r))
        .then((r) => r.id);

const addRows = (containerId: string, rows: Parameters<typeof charges.addCharges>[1]["rows"]) =>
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
    usd = (await db.select().from(vaults).where(eq(vaults.kind, "usd")))[0].id;
    for (const ct of await db.select().from(chargeTypes)) type[ct.name] = ct.id;
});
afterAll(closeDb);

async function ownersExample() {
    const c = await newContainer("MSCU4829175");
    await addRows(c, [
        { chargeTypeId: type["أتعاب شركة"], amount: "500000", currency: "IQD" },
        { chargeTypeId: type["غرامة ميناء"], amount: "5300000", currency: "IQD", paidByPartyId: ummQasr },
    ]);
    return c;
}

describe("the owner's money rules", () => {
    it("after the container: the customer owes 5,800,000, we owe Umm Qasr 5,300,000, the main vault doesn't move", async () => {
        await ownersExample();
        expect(await bal("trader", ahmed)).toBe("5800000");
        expect(await bal("party", ummQasr)).toBe("-5300000");
        expect(await bal("vault", main)).toBe("0");
        expect(await bal("fee_income", null)).toBe("-500000");
    });

    it("the customer pays 6,000,000: all of it into the main vault; paying Umm Qasr by hand leaves 700,000 and a 200,000 credit", async () => {
        const c = await ownersExample();
        const r = await post({ kind: "receive_trader", date: D, traderId: ahmed, vaultId: main, amount: "6000000", currency: "IQD", note: "دفعة من أحمد" });
        expect(await bal("vault", main)).toBe("6000000");
        expect(await bal("party", ummQasr)).toBe("-5300000");
        await post({ kind: "pay_party", date: D, partyId: ummQasr, vaultId: main, amount: "5300000", currency: "IQD", note: "تسديد أم قصر" });
        expect(await bal("vault", main)).toBe("700000");
        expect(await bal("party", ummQasr)).toBe("0");
        expect(await bal("trader", ahmed)).toBe("-200000");

        // The receipt: one total, the container, the balance before and after; never the hand-over.
        const rc = (await getReceipt(db, r.entryId))!;
        expect(rc.amount).toBe("6000000.00");
        expect(rc.lines).toContainEqual(["عن الحاوية", "MSCU4829175 (5,800,000 د.ع)"]);
        expect(rc.lines).toContainEqual(["الرصيد قبل الدفعة", "عليه 5,800,000 د.ع"]);
        expect(rc.lines).toContainEqual(["الرصيد بعد الدفعة", "له 200,000 د.ع (رصيد دائن)"]);
        expect(JSON.stringify(rc.lines)).not.toContain("أم قصر");
        expect((await db.select().from(entryContainers).where(eq(entryContainers.entryId, r.entryId))).map((x) => x.containerId)).toEqual([c]);
    });

    it("without handing over, all of it stays in the vault and Umm Qasr is still owed until paid later", async () => {
        await ownersExample();
        await post({ kind: "receive_trader", date: D, traderId: ahmed, vaultId: main, amount: "6000000", currency: "IQD", note: "دفعة" });
        expect(await bal("vault", main)).toBe("6000000");
        expect(await bal("party", ummQasr)).toBe("-5300000");
        await post({ kind: "pay_party", date: D, partyId: ummQasr, vaultId: main, amount: "5300000", currency: "IQD", note: "تسديد أم قصر" });
        expect(await bal("vault", main)).toBe("700000");
        expect(await bal("party", ummQasr)).toBe("0");
    });

    it("never hands money to a company on its own: every payment goes whole into the vault (owner, 2026-12-05)", async () => {
        await ownersExample();
        await expect(
            post({
                kind: "receive_trader",
                date: D,
                traderId: ahmed,
                vaultId: main,
                amount: "6000000",
                currency: "IQD",
                note: "دفعة",
                passes: [{ partyId: ummQasr, amount: "5300000" }],
            }),
        ).rejects.toThrow("كل دفعة تدخل القاصة كاملة");
        expect(await bal("vault", main)).toBe("0");
    });

    it("the credit counts toward the next container, and the next payment covers the oldest unpaid one", async () => {
        await ownersExample();
        await post({ kind: "receive_trader", date: D, traderId: ahmed, vaultId: main, amount: "6000000", currency: "IQD", note: "دفعة" });
        await post({ kind: "pay_party", date: D, partyId: ummQasr, vaultId: main, amount: "5300000", currency: "IQD", note: "تسديد أم قصر" });
        await post({ kind: "deposit", date: D, vaultId: main, amount: "1000000", currency: "IQD", note: "رأس مال" });
        const c2 = await newContainer("MSCU1234565");
        // The owner pays this one himself from the main vault.
        await addRows(c2, [{ chargeTypeId: type["غرامة ميناء"], amount: "1000000", currency: "IQD", paidByPartyId: self, vaultId: main }]);
        expect(await bal("vault", main)).toBe("700000");
        expect(await bal("trader", ahmed)).toBe("800000"); // 1,000,000 − the 200,000 credit

        const r = await post({ kind: "receive_trader", date: D, traderId: ahmed, vaultId: main, amount: "800000", currency: "IQD", note: "دفعة" });
        const rc = (await getReceipt(db, r.entryId))!;
        expect(rc.lines).toContainEqual(["عن الحاوية", "MSCU1234565 (800,000 د.ع)"]);
        expect(rc.lines).toContainEqual(["الرصيد بعد الدفعة", "لا شيء (مسدَّد)"]);
    });

    it("pays a dinar debt in dollars at a typed rate: all 4,400 $ go into the dollar vault", async () => {
        await ownersExample();
        // 4,400 $ at 1,318.18 ≈ 5,800,000 د.ع clears the dinar debt; Umm Qasr is still owed until paid by hand.
        await post({
            kind: "receive_trader",
            date: D,
            traderId: ahmed,
            vaultId: usd,
            amount: "4400",
            currency: "USD",
            note: "دفعة بالدولار",
            fx: { debtCurrency: "IQD", debtAmount: "5800000" },
        });
        expect(await bal("trader", ahmed)).toBe("0");
        expect(await bal("party", ummQasr)).toBe("-5300000");
        expect(await bal("vault", usd, "USD")).toBe("4400.00");
    });

    it("every movement has a reason (written by the app when left empty), and money only uses the main and dollar vaults", async () => {
        // The reason is optional since 2026-11-30: left empty, the app writes one from the action itself.
        const { entryId } = await post({ kind: "deposit", date: D, vaultId: main, amount: "100", currency: "IQD", note: "  " });
        const [e] = await db.select({ meta: journalEntries.meta }).from(journalEntries).where(eq(journalEntries.id, entryId));
        expect(e.meta).toMatchObject({ note: "إيداع في القاصة الرئيسية", autoNote: true });
        const paid = await post({ kind: "receive_trader", date: D, traderId: ahmed, vaultId: main, amount: "100", currency: "IQD" });
        const [p] = await db.select({ meta: journalEntries.meta }).from(journalEntries).where(eq(journalEntries.id, paid.entryId));
        expect((p.meta as { note: string }).note).toMatch(/^دفعة من /);
        const shop = await withTx((tx) => accounts.saveVault(tx, { name: "صيرفة", kind: "exchange_shop", allowedCurrencies: ["IQD"] }, ownerId));
        await expect(post({ kind: "deposit", date: D, vaultId: shop, amount: "100", currency: "IQD", note: "إيداع" })).rejects.toThrow(
            "القاصة الرئيسية أو قاصة الدولار",
        );
        const c = await newContainer("MSCU7654321");
        await expect(addRows(c, [{ chargeTypeId: type["غرامة ميناء"], amount: "1000", currency: "IQD", paidByPartyId: self, vaultId: shop }])).rejects.toThrow(
            "القاصة الرئيسية أو قاصة الدولار",
        );
    });
});
