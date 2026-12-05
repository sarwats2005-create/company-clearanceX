/**
 * Sample data for showing and testing the app (PRD §12): 16 traders, 36 containers across every status (some
 * late, some shared), and every money situation the owner's rules allow (2026-11-28): expenses paid by the owner
 * or by the clearance companies, customer payments with and without handing the companies their share, part
 * payments, overpayment credit used on the next container, a dinar debt paid in dollars, two companies on one
 * container, refunds, cancelled receipts and charges, owner deposits and withdrawals, office expenses and a
 * currency exchange. Dates are relative to today so the home page always has something to show.
 *
 * Runs only on a database with no containers, so it never mixes with real work. Used by `pnpm db:demo` and by
 * Settings → نقاط الاسترجاع → "بيانات تجريبية".
 */
import Decimal from "decimal.js";
import { asc, eq, sql } from "drizzle-orm";
import type { DbOrTx } from "@/db";
import {
    type Currency,
    chargeTypes,
    containerSizes,
    containers,
    expenseCategories,
    parties,
    portsOfLoading,
    shippingLines,
    traders,
    vaults,
} from "@/db/schema";
import type { ChargeRowInput } from "@/features/charges/schemas";
import { addCharges, editCharge } from "@/features/charges/service";
import { changeStatus, createContainer } from "@/features/containers/service";
import { getBalance } from "@/features/ledger/balances";
import { getTraderDebts } from "@/features/money/debts";
import { defaultPasses, planPayment } from "@/features/money/payment-plan";
import { cancelReceipt, editMoney, postMoney } from "@/features/money/service";
import { hasValidCheckDigit } from "@/lib/container-number";
import { todayISO } from "@/lib/format";

const TRADERS = [
    { name: "أحمد كاظم", phone: "07701234567", city: "البصرة" },
    { name: "حيدر عبد الله", phone: "07801112233", city: "البصرة" },
    { name: "علي حسين الموسوي", phone: "07709876543", city: "بغداد" },
    { name: "مصطفى جبار", phone: "07502223344", city: "الناصرية" },
    { name: "كرار عباس", phone: "07813334455", city: "العمارة" },
    { name: "محمد رياض", phone: "07714445566", city: "البصرة" },
    { name: "سجاد ناظم", phone: "07725556677", city: "الكوت" },
    { name: "ياسر طالب", phone: "07736667788", city: "الحلة" },
    { name: "عمار فاضل", phone: "07747778899", city: "النجف" },
    { name: "حسن مهدي", phone: "07758889900", city: "كربلاء" },
];

/** One trader per money story, so each story reads cleanly on its own account page. */
const STORY_TRADERS = [
    { name: "حسين علي الساعدي", phone: "07801234001", city: "البصرة", notes: "مثال المالك: يدفع أكثر من دينه ويبقى له رصيد" },
    { name: "مرتضى كريم", phone: "07801234002", city: "البصرة", notes: "يدفع كله للقاصة، ونسدد أم قصر لاحقاً" },
    { name: "زيد خالد", phone: "07801234003", city: "الزبير", notes: "دفعة جزئية: تُسدَّد جهة التخليص أولاً" },
    { name: "باسم جاسم", phone: "07801234004", city: "أبو الخصيب", notes: "حاوية بجهتين: أم قصر والصين" },
    { name: "نبيل عدنان", phone: "07801234005", city: "بغداد", notes: "دينه بالدينار ويدفع بالدولار" },
    { name: "فراس يوسف", phone: "07801234006", city: "البصرة", notes: "وصل ملغى وإرجاع مبلغ زائد" },
];

const GOODS = ["أجهزة كهربائية", "ملابس", "أثاث", "مواد بناء", "قطع غيار سيارات", "أحذية", "أدوات منزلية", "إطارات", "سيراميك", "ألعاب أطفال"];
const OWNER_CODES = ["MSCU", "MAEU", "CMAU", "CSNU", "HLXU", "ONEU", "EGHU", "YMLU", "ZIMU", "HMMU"];

/** A real-looking ISO 6346 number: owner code + serial + the check digit that makes it valid. */
function containerNumber(i: number): string {
    for (let serial = 482917 + i * 7919; ; serial++) {
        const base = `${OWNER_CODES[i % OWNER_CODES.length]}${String(serial % 1_000_000).padStart(6, "0")}`;
        for (let d = 0; d <= 9; d++) if (hasValidCheckDigit(`${base}${d}`)) return `${base}${d}`;
    }
}

function addDays(iso: string, n: number): string {
    const d = new Date(`${iso}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
}

const maxDate = (a: string, b: string) => (a > b ? a : b);

export async function demo(db: DbOrTx, ownerId: string, today: string = todayISO()): Promise<{ containers: number; traders: number }> {
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(containers);
    if (Number(n) > 0) throw new Error("يوجد بيانات حاويات في قاعدة البيانات. بيانات العرض تُضاف إلى قاعدة بيانات فارغة فقط.");

    const lines = await db.select().from(shippingLines).orderBy(asc(shippingLines.sortOrder));
    const ports = await db.select().from(portsOfLoading).orderBy(asc(portsOfLoading.sortOrder));
    const sizes = await db.select().from(containerSizes).orderBy(asc(containerSizes.sortOrder));
    const types = await db.select().from(chargeTypes).orderBy(asc(chargeTypes.sortOrder));
    const cats = await db.select().from(expenseCategories);
    const allParties = await db.select().from(parties);
    const allVaults = await db.select().from(vaults);
    const type = (name: string) => (types.find((t) => t.name === name) ?? types.find((t) => (name.includes("أتعاب") ? t.isFee : !t.isFee))!).id;
    const cat = (name: string) => (cats.find((c) => c.name === name) ?? cats[0]).id;
    const self = allParties.find((p) => p.kind === "self");
    const china = allParties.find((p) => p.name === "شركة التخليص - الصين") ?? allParties.find((p) => p.kind === "clearance_company");
    const ummQasr = allParties.find((p) => p.name === "شراكة تخليص أم قصر") ?? allParties.find((p) => p.kind === "partner");
    const main = allVaults.find((v) => v.kind === "main" && v.isActive);
    const usd = allVaults.find((v) => v.kind === "usd" && v.isActive);
    if (!lines.length || !types.length || !cats.length || !self || !china || !ummQasr || !main || !usd) throw new Error("شغّل pnpm db:seed أولاً.");

    /** Existing traders with the same name are reused (a database can't hold two active traders with one name). */
    const traderFor = async (t: { name: string; phone: string; city: string; notes?: string }) => {
        const [found] = await db.select({ id: traders.id }).from(traders).where(eq(traders.name, t.name));
        if (found) return found.id;
        return (await db.insert(traders).values(t).returning({ id: traders.id }))[0].id;
    };
    const traderIds: string[] = [];
    for (const t of TRADERS) traderIds.push(await traderFor(t));
    const story: string[] = [];
    for (const t of STORY_TRADERS) story.push(await traderFor(t));

    const money = (input: Parameters<typeof postMoney>[1]) => postMoney(db, input, ownerId);

    /**
     * A customer pays. `hand`: "all" hands every company its share of this payment (never more than we owe it),
     * "none" keeps it all in the vault, or exact amounts per company.
     */
    const pay = async (p: {
        traderId: string;
        date: string;
        amount: string;
        currency: Currency;
        note: string;
        hand: "all" | "none" | { partyId: string; amount: string }[];
        fx?: { debtCurrency: Currency; debtAmount: string };
    }) => {
        const debtCurrency = p.fx?.debtCurrency ?? p.currency;
        let passes: { partyId: string; amount: string }[] = [];
        if (p.hand === "all") {
            const debts = await getTraderDebts(db, p.traderId, debtCurrency);
            const plan = planPayment(debts.buckets, debts.paidBefore, p.fx?.debtAmount ?? p.amount);
            passes = defaultPasses(plan, debts.owed).map(({ partyId, amount }) => ({ partyId, amount }));
        } else if (p.hand !== "none") passes = p.hand;
        // Owner, 2026-12-05: the whole payment goes into the vault; the companies' share is then paid out by hand, one
        // «دفع لجهة» receipt each, the same day.
        const r = await money({
            kind: "receive_trader",
            date: p.date,
            traderId: p.traderId,
            vaultId: p.currency === "USD" ? usd.id : main.id,
            amount: p.amount,
            currency: p.currency,
            note: p.note,
            fx: p.fx ?? null,
        });
        for (const x of passes) {
            const [party] = await db.select({ name: parties.name }).from(parties).where(eq(parties.id, x.partyId));
            await money({
                kind: "pay_party",
                date: p.date,
                partyId: x.partyId,
                vaultId: debtCurrency === "USD" ? usd.id : main.id,
                amount: x.amount,
                currency: debtCurrency,
                note: `تسديد ${party?.name ?? "الجهة"} من دفعة ${p.note.replace(/^دفعة (بالدينار |بالدولار )?من /, "")}`,
                allowNegative: true,
            });
        }
        return r;
    };

    const newContainer = async (
        i: number,
        p: { traderId: string; registeredOn: string; shares?: { traderId: string; shareValue: string; goods: string; cartons: string }[] },
    ) =>
        (
            await createContainer(
                db,
                {
                    containerNumber: containerNumber(i),
                    shippingLineId: lines[i % lines.length].id,
                    portOfLoadingId: ports[i % ports.length]?.id ?? null,
                    billOfLadingNumber: i % 3 === 0 ? `MEDU${String(8812340 + i * 13)}` : null,
                    containerSizeId: sizes[i % sizes.length]?.id ?? null,
                    isShared: !!p.shares,
                    splitUnit: p.shares ? "meters" : null,
                    shares: p.shares ?? [{ traderId: p.traderId, goods: GOODS[i % 10], cartons: String(300 + i * 15) }],
                    registeredOn: p.registeredOn,
                    expectedArrivalOn: addDays(p.registeredOn, 35),
                    destination: i % 4 === 0 ? "بغداد" : "البصرة",
                },
                ownerId,
            )
        ).id;
    const charge = (containerId: string, date: string, rows: ChargeRowInput[]) => addCharges(db, { containerId, date, rows, allowNegative: true }, ownerId);
    // A container is "في الطريق" from the moment it is registered; expenses open on its arrival date.
    const arrive = (id: string, arrivedOn: string) => changeStatus(db, id, { to: "arrived", date: arrivedOn }, ownerId);
    const deliver = (id: string, arrivedOn: string, deliveredOn: string) =>
        changeStatus(db, id, { to: "delivered", date: maxDate(deliveredOn, arrivedOn) }, ownerId);

    // ── 1. The owner's own money: opening cash ──────────────────────────────────────────────────────────
    const opening = addDays(today, -100);
    await money({ kind: "deposit", date: opening, vaultId: main.id, amount: "60000000", currency: "IQD", note: "رصيد افتتاحي للقاصة الرئيسية" });
    await money({ kind: "deposit", date: opening, vaultId: usd.id, amount: "45000", currency: "USD", note: "رصيد افتتاحي لقاصة الدولار" });

    // ── 2. Thirty everyday containers across every status ──────────────────────────────────────────────
    const monthStart = `${today.slice(0, 7)}-01`;
    for (let i = 0; i < 30; i++) {
        // 15 on the way (7 just registered, 2 late) · 7 arrived (3 waiting too long, 2 still without expenses) · 8 delivered (4 this month).
        const stage = i < 15 ? "on_the_way" : i < 22 ? "arrived" : "delivered";
        const registeredOn = addDays(today, i < 7 ? -i : stage === "on_the_way" ? -(18 + i) : stage === "arrived" ? -(40 + i) : -(60 + i * 2));
        const shared = [3, 10, 18, 24].includes(i);
        const t1 = traderIds[i % 10];
        const t2 = traderIds[(i + 3) % 10];
        const expectedArrivalOn =
            stage !== "on_the_way" ? null : i < 7 ? addDays(registeredOn, 35) : addDays(today, i === 7 ? -3 : i === 8 ? -1 : 2 + (i - 9) * 3);

        const { id } = await createContainer(
            db,
            {
                containerNumber: containerNumber(i),
                shippingLineId: lines[i % lines.length].id,
                portOfLoadingId: ports[i % ports.length]?.id ?? null,
                billOfLadingNumber: i % 3 === 0 ? `MEDU${String(8812340 + i * 13)}` : null,
                containerSizeId: sizes[i % sizes.length]?.id ?? null,
                isShared: shared,
                splitUnit: shared ? "meters" : null,
                shares: shared
                    ? [
                          { traderId: t1, shareValue: "7", goods: GOODS[i % 10], cartons: String(200 + i * 10) },
                          { traderId: t2, shareValue: "5", goods: GOODS[(i + 4) % 10], cartons: String(120 + i * 5) },
                      ]
                    : [{ traderId: t1, goods: GOODS[i % 10], cartons: String(300 + i * 15) }],
                registeredOn,
                expectedArrivalOn,
                destination: i % 4 === 0 ? "بغداد" : "البصرة",
            },
            ownerId,
        );
        if (stage === "on_the_way") continue;

        const arrivedOn = stage === "arrived" ? addDays(today, i === 15 ? -12 : i === 16 ? -10 : i === 17 ? -9 : -(i - 17)) : addDays(registeredOn, 30);
        await arrive(id, arrivedOn);
        // Two arrived containers still wait for their expenses: the home page reminds the owner.
        if (i === 20 || i === 21) continue;
        // Customs and sea freight are paid by the China clearance company; the fee is ours.
        await charge(id, arrivedOn, [
            { chargeTypeId: type("كمرك بصرة"), amount: String(1200 + (i % 5) * 300), currency: "USD", paidByPartyId: china.id },
            { chargeTypeId: type("أجور نقل بحري"), amount: String(1800 + (i % 3) * 250), currency: "USD", paidByPartyId: china.id },
            { chargeTypeId: type("أتعاب شركة"), amount: String(250 + (i % 4) * 50), currency: "USD" },
        ]);
        const portRows: ChargeRowInput[] = [
            // Port fines: some paid by the Umm Qasr company, some by the owner from the main vault.
            i % 2 === 0
                ? { chargeTypeId: type("غرامة ميناء"), amount: String(250000 + (i % 4) * 75000), currency: "IQD", paidByPartyId: ummQasr.id }
                : { chargeTypeId: type("غرامة ميناء"), amount: String(300000 + (i % 3) * 50000), currency: "IQD", paidByPartyId: self.id, vaultId: main.id },
        ];
        // A shipping-line fine the owner paid himself from the dollar vault.
        if (i % 3 === 0) portRows.push({ chargeTypeId: type("غرامة شركة الشحن"), amount: "450", currency: "USD", paidByPartyId: self.id, vaultId: usd.id });
        await charge(id, arrivedOn, portRows);
        // Two have already left Umm Qasr (خروج من أم قصر) on their way to the trader.
        if (i === 18 || i === 19) await changeStatus(db, id, { to: "exited", date: maxDate(addDays(arrivedOn, 2), arrivedOn) }, ownerId);

        if (stage === "delivered") {
            const deliveredOn = i < 26 ? maxDate(monthStart, addDays(today, -(i - 22) * 2)) : addDays(today, -(35 + (i - 26) * 8));
            await changeStatus(db, id, { to: "delivered", date: maxDate(deliveredOn, arrivedOn) }, ownerId);
        }
    }

    // Everyday traders pay part of what they owe. Even ones hand China its share straight away; odd ones don't.
    for (let k = 0; k < 10; k++) {
        const date = addDays(today, -(2 + k * 3));
        await pay({
            traderId: traderIds[k],
            date,
            amount: String(1500 + k * 400),
            currency: "USD",
            note: `دفعة من ${TRADERS[k].name}`,
            hand: k % 2 === 0 ? "all" : "none",
        });
        if (k % 3 === 0)
            await pay({
                traderId: traderIds[k],
                date,
                amount: String(400000 + k * 50000),
                currency: "IQD",
                note: `دفعة بالدينار من ${TRADERS[k].name}`,
                hand: "all",
            });
    }
    // The owner pays China part of what is still owed from the payments he kept.
    const chinaOwed = new Decimal(await getBalance(db, { kind: "party", refId: china.id }, "USD")).neg();
    if (chinaOwed.gt(0))
        await money({
            kind: "pay_party",
            date: addDays(today, -6),
            partyId: china.id,
            vaultId: usd.id,
            amount: Decimal.min(chinaOwed, 8000).toFixed(0),
            currency: "USD",
            note: "تسديد جزء من مستحقات شركة الصين",
            allowNegative: true,
        });

    // ── 3. The money stories (one trader each) ──────────────────────────────────────────────────────────
    let c = 30;
    const old = (days: number) => addDays(today, -days);

    // 3a. The owner's example: fee 500,000 + Umm Qasr 5,300,000. Pays 6,000,000, Umm Qasr gets its share now,
    //     700,000 stays in the main vault and 200,000 is his credit, used on his next container.
    {
        const t = story[0];
        const id = await newContainer(c, { traderId: t, registeredOn: old(50) });
        await arrive(id, old(20));
        await charge(id, old(20), [
            { chargeTypeId: type("أتعاب شركة"), amount: "500000", currency: "IQD" },
            { chargeTypeId: type("غرامة ميناء"), amount: "5300000", currency: "IQD", paidByPartyId: ummQasr.id },
        ]);
        await deliver(id, old(20), old(14));
        await pay({ traderId: t, date: old(12), amount: "6000000", currency: "IQD", note: "دفعة من حسين علي الساعدي", hand: "all" });
        const next = await newContainer(c + 1, { traderId: t, registeredOn: old(8) });
        // The owner pays this one's fine himself; the 200,000 credit already counts against it.
        await arrive(next, old(3));
        await charge(next, old(3), [
            { chargeTypeId: type("أتعاب شركة"), amount: "500000", currency: "IQD" },
            { chargeTypeId: type("غرامة ميناء"), amount: "800000", currency: "IQD", paidByPartyId: self.id, vaultId: main.id },
        ]);
        c += 2;
    }

    // 3b. Pays everything into the vault without handing over; the owner pays Umm Qasr himself later.
    {
        const t = story[1];
        const id = await newContainer(c, { traderId: t, registeredOn: old(45) });
        await arrive(id, old(22));
        await charge(id, old(22), [
            { chargeTypeId: type("أتعاب شركة"), amount: "450000", currency: "IQD" },
            { chargeTypeId: type("غرامة ميناء"), amount: "3200000", currency: "IQD", paidByPartyId: ummQasr.id },
        ]);
        await deliver(id, old(22), old(16));
        await pay({ traderId: t, date: old(15), amount: "3650000", currency: "IQD", note: "دفعة من مرتضى كريم كاملة", hand: "none" });
        await money({
            kind: "pay_party",
            date: old(11),
            partyId: ummQasr.id,
            vaultId: main.id,
            amount: "3200000",
            currency: "IQD",
            note: "تسديد أم قصر عن حاوية مرتضى كريم",
        });
        c += 1;
    }

    // 3c. A part payment: the clearance company is covered first; the owner's fee waits.
    {
        const t = story[2];
        const id = await newContainer(c, { traderId: t, registeredOn: old(40) });
        await arrive(id, old(18));
        await charge(id, old(18), [
            { chargeTypeId: type("أتعاب شركة"), amount: "500000", currency: "IQD" },
            { chargeTypeId: type("غرامة ميناء"), amount: "5300000", currency: "IQD", paidByPartyId: ummQasr.id },
        ]);
        await pay({ traderId: t, date: old(9), amount: "3000000", currency: "IQD", note: "دفعة أولى من زيد خالد", hand: "all" });
        c += 1;
    }

    // 3d. Two companies on one container; the owner types how much each gets.
    {
        const t = story[3];
        const id = await newContainer(c, { traderId: t, registeredOn: old(38) });
        await arrive(id, old(17));
        await charge(id, old(17), [
            { chargeTypeId: type("أتعاب شركة"), amount: "400000", currency: "IQD" },
            { chargeTypeId: type("غرامة ميناء"), amount: "2000000", currency: "IQD", paidByPartyId: ummQasr.id },
            { chargeTypeId: type("أجور نقل بحري"), amount: "1500000", currency: "IQD", paidByPartyId: china.id, note: "دفعتها شركة الصين بالدينار" },
        ]);
        await deliver(id, old(17), old(10));
        await pay({
            traderId: t,
            date: old(7),
            amount: "3000000",
            currency: "IQD",
            note: "دفعة من باسم جاسم",
            hand: [
                { partyId: ummQasr.id, amount: "2000000" },
                { partyId: china.id, amount: "1000000" },
            ],
        });
        c += 1;
    }

    // 3e. A dinar debt paid in dollars at the typed rate (4,000 $ × 1,310 = 5,240,000 د.ع).
    {
        const t = story[4];
        const id = await newContainer(c, { traderId: t, registeredOn: old(36) });
        await arrive(id, old(16));
        await charge(id, old(16), [
            { chargeTypeId: type("أتعاب شركة"), amount: "500000", currency: "IQD" },
            { chargeTypeId: type("غرامة ميناء"), amount: "4740000", currency: "IQD", paidByPartyId: ummQasr.id },
        ]);
        await deliver(id, old(16), old(8));
        await pay({
            traderId: t,
            date: old(5),
            amount: "4000",
            currency: "USD",
            note: "دفعة بالدولار من نبيل عدنان",
            fx: { debtCurrency: "IQD", debtAmount: "5240000" },
            hand: "all",
        });
        c += 1;
    }

    // 3f. A wrong receipt cancelled and entered again, a fine typed wrong and then edited, and an overpayment kept as credit.
    {
        const t = story[5];
        const id = await newContainer(c, { traderId: t, registeredOn: old(34) });
        await arrive(id, old(15));
        const { charges: added } = await charge(id, old(15), [
            { chargeTypeId: type("أتعاب شركة"), amount: "600000", currency: "IQD" },
            { chargeTypeId: type("غرامة ميناء"), amount: "1990000", currency: "IQD", paidByPartyId: ummQasr.id },
        ]);
        // The fine was typed 1,990,000 instead of 1,900,000: edited in place, the old value stays in the history.
        await editCharge(
            db,
            {
                chargeId: added[1].chargeId,
                reason: "المبلغ كُتب خطأ",
                row: { chargeTypeId: type("غرامة ميناء"), amount: "1900000", currency: "IQD", paidByPartyId: ummQasr.id },
            },
            ownerId,
        );
        await deliver(id, old(15), old(6));
        const wrong = await pay({ traderId: t, date: old(4), amount: "2050000", currency: "IQD", note: "دفعة من فراس يوسف", hand: "none" });
        await cancelReceipt(db, wrong.entryId, "المبلغ مكتوب خطأ (2,050,000 بدل 2,750,000)", ownerId, old(4));
        await pay({ traderId: t, date: old(4), amount: "2750000", currency: "IQD", note: "دفعة من فراس يوسف (مصححة)", hand: "all" });
        // He paid 250,000 more than he owed: it stays as his credit for his next container.
        c += 1;
    }

    // ── 4. Everything else the owner does with money ────────────────────────────────────────────────────
    // A company returning money is a plain deposit with its reason (owner, 2026-11-30).
    await money({ kind: "deposit", date: old(10), vaultId: usd.id, amount: "300", currency: "USD", note: "شركة الصين أرجعت فرق كمرك محسوب زيادة" });
    const rent = await money({
        kind: "expense",
        date: old(25),
        categoryId: cat("إيجار"),
        vaultId: main.id,
        amount: "1400000",
        currency: "IQD",
        payee: "صاحب المكتب",
        note: "إيجار المكتب لهذا الشهر",
    });
    // The rent receipt was edited: 1,400,000 → 1,500,000. Same number; the main vault follows.
    await editMoney(
        db,
        rent.entryId,
        {
            kind: "expense",
            date: old(25),
            categoryId: cat("إيجار"),
            vaultId: main.id,
            amount: "1500000",
            currency: "IQD",
            payee: "صاحب المكتب",
            note: "إيجار المكتب لهذا الشهر",
        },
        ownerId,
    );
    await money({
        kind: "expense",
        date: old(3),
        categoryId: cat("رواتب"),
        vaultId: main.id,
        amount: "2400000",
        currency: "IQD",
        payee: "الموظفون",
        note: "رواتب ثلاثة موظفين",
    });
    await money({
        kind: "expense",
        date: old(1),
        categoryId: cat("وقود ونقل"),
        vaultId: main.id,
        amount: "150000",
        currency: "IQD",
        payee: null,
        note: "وقود سيارة المكتب",
    });
    await money({
        kind: "exchange",
        date: old(13),
        fromVaultId: main.id,
        fromCurrency: "IQD",
        fromAmount: "13100000",
        toVaultId: usd.id,
        toAmount: "10000",
        note: "تصريف دينار إلى دولار لتسديد شركة الصين",
    });
    await money({ kind: "withdraw", date: old(9), vaultId: main.id, amount: "2000000", currency: "IQD", note: "سحب المالك لمصاريف شخصية" });
    await money({ kind: "deposit", date: old(6), vaultId: usd.id, amount: "5000", currency: "USD", note: "المالك أضاف دولار للقاصة" });

    return { containers: c, traders: TRADERS.length + STORY_TRADERS.length };
}

if (process.argv[1]?.endsWith("demo.ts")) {
    void (async () => {
        await import("dotenv/config");
        const { db, pool, withTx } = await import("@/db");
        const { users } = await import("@/db/schema");
        try {
            const [owner] = await db.select({ id: users.id }).from(users).orderBy(asc(users.createdAt)).limit(1);
            if (!owner) throw new Error("شغّل pnpm db:seed أولاً.");
            const out = await withTx((tx) => demo(tx, owner.id));
            console.log(`demo data added: ${out.traders} traders, ${out.containers} containers`);
        } catch (err) {
            console.error(err instanceof Error ? err.message : err);
            process.exitCode = 1;
        } finally {
            await pool.end();
        }
    })();
}
