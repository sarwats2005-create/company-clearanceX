import { eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db, withTx } from "@/db";
import { demo } from "@/db/demo";
import { containerCharges, journalEntries, restorePoints, traders, users } from "@/db/schema";
import { seed } from "@/db/seed";
import { containerCounts } from "@/features/containers/queries";
import { getBalance } from "@/features/ledger/balances";
import { loadDemoData } from "@/features/restore/service";
import { hasValidCheckDigit } from "@/lib/container-number";
import { closeDb, resetDb } from "../helpers/db";

let ownerId: string;

beforeEach(async () => {
    await resetDb();
    await seed(db, { username: "owner", password: "owner-pass-123", name: "أبو علي" });
    ownerId = (await db.select().from(users))[0].id;
});
afterAll(closeDb);

describe("pnpm db:demo (PRD §12)", () => {
    it("adds 16 traders and 37 containers across every status, with charges and payments in both currencies", async () => {
        await demo(db, ownerId);

        expect(await db.$count(traders)).toBe(16);
        const c = await containerCounts(db);
        expect(c.all).toBe(37);
        expect(c.registered).toBe(37);
        expect(c.needsCharges).toBe(2);
        for (const n of [c.onTheWay, c.arrived, c.deliveredThisMonth, c.arrivedLate, c.onTheWayLate]) expect(n).toBeGreaterThan(0);

        const numbers = await db.execute<{ container_number: string; is_shared: boolean }>(sql`select container_number, is_shared from containers`);
        expect(numbers.rows.every((r) => hasValidCheckDigit(r.container_number))).toBe(true);
        expect(numbers.rows.some((r) => r.is_shared)).toBe(true);

        const chargeCurrencies = await db.selectDistinct({ c: containerCharges.currency }).from(containerCharges);
        expect(chargeCurrencies.map((x) => x.c).sort()).toEqual(["IQD", "USD"]);
        const receipts = await db.execute<{ prefix: string; currency: string }>(
            sql`select distinct left(receipt_no, 1) as prefix, currency from journal_entries where receipt_no is not null and type in ('receive_from_trader', 'pay_party')`,
        );
        expect(receipts.rows).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ prefix: "ق", currency: "USD" }),
                expect.objectContaining({ prefix: "ق", currency: "IQD" }),
                expect.objectContaining({ prefix: "ص" }),
            ]),
        );

        // Double entry still balances per currency.
        const off = await db.execute<{ currency: string; diff: string }>(
            sql`select a.currency, sum(l.debit - l.credit)::text as diff from journal_lines l join accounts a on a.id = l.account_id group by a.currency`,
        );
        for (const r of off.rows) expect(Number(r.diff)).toBe(0);
        expect(await db.$count(journalEntries)).toBeGreaterThan(30);
    });

    it("covers every money story with the right balances", async () => {
        await demo(db, ownerId);
        const id = async (name: string) => (await db.select().from(traders).where(eq(traders.name, name)))[0].id;
        const tb = async (name: string) => getBalance(db, { kind: "trader", refId: await id(name) }, "IQD");
        // The owner's example: 200,000 credit used on the next container (1,300,000 − 200,000).
        expect(await tb("حسين علي الساعدي")).toBe("1100000");
        // Paid in full into the vault; Umm Qasr paid separately.
        expect(await tb("مرتضى كريم")).toBe("0");
        // Part payment: 5,800,000 − 3,000,000.
        expect(await tb("زيد خالد")).toBe("2800000");
        // Two companies: 3,900,000 − 3,000,000.
        expect(await tb("باسم جاسم")).toBe("900000");
        // Paid in dollars for a dinar debt.
        expect(await tb("نبيل عدنان")).toBe("0");
        // A cancelled receipt, an edited fine, and the 250,000 he overpaid kept as his credit.
        expect(await tb("فراس يوسف")).toBe("-250000");

        // A cancelled receipt, an edited fine and an edited rent receipt exist, and every movement has a reason.
        expect(await db.$count(journalEntries, eq(journalEntries.type, "reversal"))).toBe(1);
        expect(await db.$count(journalEntries, eq(journalEntries.type, "revision"))).toBe(2);
        const noReason = await db.execute(
            sql`select 1 from journal_entries where receipt_no is not null and type not in ('container_charge', 'reversal') and coalesce(meta->>'note', '') = ''`,
        );
        expect(noReason.rows).toEqual([]);
        // Companies paid by hand, a dollar payment for a dinar debt, an exchange, office expenses, deposits and a withdrawal.
        // Paying a trader and receiving from a company are no longer used (owner, 2026-11-30).
        const types = (await db.selectDistinct({ t: journalEntries.type }).from(journalEntries)).map((r) => r.t);
        for (const t of ["receive_from_trader", "pay_party", "deposit", "withdraw", "exchange", "general_expense", "reversal"] as const)
            expect(types).toContain(t);
        // No payment hands money to a company on its own anymore (owner, 2026-12-05).
        const handed = await db.execute(sql`select 1 from journal_entries where meta ? 'passes'`);
        expect(handed.rows).toEqual([]);
        for (const t of ["receive_from_party", "pay_trader"] as const) expect(types).not.toContain(t);
        const fx = await db.execute(sql`select 1 from journal_entries where type = 'receive_from_trader' and fx_rate is not null`);
        expect(fx.rows.length).toBe(1);
    });

    it("reuses traders that already exist", async () => {
        await db.insert(traders).values({ name: "أحمد كاظم", phone: "07700000000" });
        await demo(db, ownerId);
        expect(await db.$count(traders, eq(traders.name, "أحمد كاظم"))).toBe(1);
    });

    it("Settings → بيانات تجريبية: only on an empty app, with an automatic point saved first", async () => {
        const out = await withTx((tx) => loadDemoData(tx, ownerId));
        expect(out.containers).toBe(37);
        const [p] = await db.select().from(restorePoints);
        expect(p.label).toBe("قبل البيانات التجريبية");
        await expect(withTx((tx) => loadDemoData(tx, ownerId))).rejects.toThrow("فارغاً");
    });

    it("refuses to run on a database that already has containers", async () => {
        await demo(db, ownerId);
        await expect(demo(db, ownerId)).rejects.toThrow("يوجد بيانات");
    });
});
