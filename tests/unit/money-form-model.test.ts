import { describe, expect, it } from "vitest";
import {
    KIND_BY_SLUG,
    SLUG_BY_KIND,
    emptyForm,
    fullAmount,
    noteText,
    onAmountChange,
    onDebtChange,
    onRateChange,
    passesFor,
    paymentPlanFor,
    toMoneyInput,
    validateForm,
} from "@/features/money/form-model";
import type { TraderDebts } from "@/features/money/payment-plan";

const opts = {
    traders: [{ id: "t1", name: "أحمد كاظم", phone: null, balance: { IQD: "0", USD: "2400.00" } }],
    parties: [{ id: "p1", name: "شركة التخليص - الصين", balance: { IQD: "-50000", USD: "-3000.00" } }],
    vaults: [
        { id: "v-main", name: "القاصة الرئيسية", kind: "main" as const, allowedCurrencies: ["IQD" as const], balance: { IQD: "1000000", USD: "0.00" } },
        { id: "v-usd", name: "قاصة الدولار", kind: "usd" as const, allowedCurrencies: ["USD" as const], balance: { IQD: "0", USD: "500.00" } },
    ],
    categories: [{ id: "c1", name: "إيجار" }],
    defaultVaults: { IQD: "v-main", USD: "v-usd" },
    defaultRate: "1310",
};

describe("slugs", () => {
    it("maps every URL slug to a money action and back", () => {
        expect(KIND_BY_SLUG["receive-trader"]).toBe("receive_trader");
        expect(KIND_BY_SLUG.expense).toBe("expense");
        expect(Object.keys(KIND_BY_SLUG)).toHaveLength(9);
        for (const [slug, kind] of Object.entries(KIND_BY_SLUG)) expect(SLUG_BY_KIND[kind]).toBe(slug);
    });
});

describe("emptyForm", () => {
    it("fills today, the default vault and the default rate", () => {
        const f = emptyForm("receive_trader", opts, "2026-11-24", {});
        expect(f).toMatchObject({ date: "2026-11-24", currency: "IQD", vaultId: "v-main", rate: "1310", fxOn: false });
        expect(emptyForm("pay_party", opts, "2026-11-24", { currency: "USD", party: "p1" })).toMatchObject({
            currency: "USD",
            vaultId: "v-usd",
            partyId: "p1",
        });
        expect(emptyForm("exchange", opts, "2026-11-24", {})).toMatchObject({ currency: "IQD", fromVaultId: "v-main", toVaultId: "v-usd" });
    });
});

describe("cross-currency fields stay in step (PRD §6.3 A4x)", () => {
    it("recomputes the debt from the amount and the rate, and the rate from both amounts", () => {
        let f = { ...emptyForm("receive_trader", opts, "2026-11-24", {}), fxOn: true };
        f = onAmountChange(f, "3,144,000");
        expect(f.debtAmount).toBe("2400.00");
        f = onRateChange(f, "1300");
        expect(f.debtAmount).toBe("2418.46");
        f = onDebtChange(f, "2400");
        expect(f.rate).toBe("1310");
        expect(onRateChange(f, "١٣١٠").debtAmount).toBe("2400.00");
        expect(onRateChange(f, "abc").debtAmount).toBe("");
        expect(validateForm("receive_trader", { ...onRateChange(f, "0"), traderId: "t1" })).toEqual({ rate: "اكتب سعر الصرف", "fx.debtAmount": "اكتب المبلغ", note: "اكتب البيان (سبب هذه الحركة)" });
    });
});

describe("fullAmount", () => {
    it("fills what the trader owes, or what we owe the party, in the right currency", () => {
        const f = emptyForm("receive_trader", opts, "2026-11-24", { trader: "t1", currency: "USD" });
        expect(fullAmount("receive_trader", f, opts)).toEqual({ amount: "2400" });
        const fx = { ...emptyForm("receive_trader", opts, "2026-11-24", { trader: "t1" }), fxOn: true };
        expect(fullAmount("receive_trader", fx, opts)).toEqual({ amount: "3144000", debtAmount: "2400" });
        const p = emptyForm("pay_party", opts, "2026-11-24", { party: "p1", currency: "USD" });
        expect(fullAmount("pay_party", p, opts)).toEqual({ amount: "3000" });
        expect(fullAmount("pay_party", { ...p, partyId: null }, opts)).toBeNull();
    });
});

describe("validateForm", () => {
    it("names each missing field before the server is asked", () => {
        expect(validateForm("receive_trader", emptyForm("receive_trader", opts, "2026-11-24", {}))).toEqual({ traderId: "اختر التاجر", amount: "اكتب المبلغ", note: "اكتب البيان (سبب هذه الحركة)" });
        const tr = { ...emptyForm("transfer", opts, "2026-11-24", {}), amount: "10", toVaultId: "v-main", note: "نقل" };
        expect(validateForm("transfer", tr)).toEqual({ toVaultId: "اختر قاصة غير القاصة التي يخرج منها المبلغ" });
        expect(validateForm("expense", { ...emptyForm("expense", opts, "2026-11-24", {}), amount: "5" })).toEqual({ categoryId: "اختر التصنيف", note: "اكتب البيان (سبب هذه الحركة)" });
    });
});

describe("toMoneyInput", () => {
    it("sends only what the action needs", () => {
        const f = { ...emptyForm("receive_trader", opts, "2026-11-24", { trader: "t1" }), amount: "3,144,000", fxOn: true, debtAmount: "2400", note: "  " };
        expect(toMoneyInput("receive_trader", f, false)).toEqual({
            kind: "receive_trader",
            date: "2026-11-24",
            traderId: "t1",
            vaultId: "v-main",
            amount: "3,144,000",
            currency: "IQD",
            fx: { debtCurrency: "USD", debtAmount: "2400" },
            passes: [],
            note: "",
            allowNegative: false,
        });
        const ex = { ...emptyForm("exchange", opts, "2026-11-24", {}), amount: "655000", toAmount: "500" };
        expect(toMoneyInput("exchange", ex, true)).toEqual({
            kind: "exchange",
            date: "2026-11-24",
            fromVaultId: "v-main",
            fromCurrency: "IQD",
            fromAmount: "655000",
            toVaultId: "v-usd",
            toAmount: "500",
            note: "",
            allowNegative: true,
        });
    });
});

describe("customer payment (owner's rules, 2026-11-28)", () => {
    // Container 1: Umm Qasr paid 5,300,000; the owner's fee 500,000. Container 2: the owner paid 1,000,000.
    const debts: TraderDebts = {
        currency: "IQD",
        balance: "6800000",
        paidBefore: "0",
        owed: { uq: "5300000" },
        buckets: [
            { containerId: "c1", containerNumber: "MSCU1111111", partyId: "uq", partyName: "أم قصر", amount: "5300000" },
            { containerId: "c1", containerNumber: "MSCU1111111", partyId: null, partyName: null, amount: "500000" },
            { containerId: "c2", containerNumber: "MSCU2222222", partyId: null, partyName: null, amount: "1000000" },
        ],
    };
    const base = { ...emptyForm("receive_trader", opts, "2026-11-28", { trader: "t1" }), amount: "6,000,000" };

    it("covers the oldest container first and the company before the owner", () => {
        const plan = paymentPlanFor(base, debts)!;
        expect(plan.covered).toEqual([
            { containerId: "c1", containerNumber: "MSCU1111111", amount: "5800000" },
            { containerId: "c2", containerNumber: "MSCU2222222", amount: "200000" },
        ]);
        expect(plan.byParty).toEqual([{ partyId: "uq", partyName: "أم قصر", amount: "5300000" }]);
        expect(plan.owner).toBe("700000");
        expect(plan.credit).toBe("0");
        // A part payment pays the clearance company first.
        expect(paymentPlanFor({ ...base, amount: "3000000" }, debts)!.byParty[0].amount).toBe("3000000");
        // Overpaying leaves credit.
        expect(paymentPlanFor({ ...base, amount: "7000000" }, debts)!.credit).toBe("200000");
    });

    it("hands the company its share by default, the owner can change it or switch it off", () => {
        const extra = { debts, plan: paymentPlanFor(base, debts), traderName: "أحمد" };
        expect(passesFor(base, extra)).toEqual([{ partyId: "uq", partyName: "أم قصر", suggested: "5300000", amount: "5,300,000" }]);
        expect(toMoneyInput("receive_trader", base, false, extra)).toMatchObject({ passes: [{ partyId: "uq", amount: "5,300,000" }] });
        expect(toMoneyInput("receive_trader", { ...base, passOn: false }, false, extra)).toMatchObject({ passes: [] });
        const typed = { ...base, passAmounts: { uq: "9,000,000" } };
        expect(validateForm("receive_trader", typed, extra)["passes.uq"]).toBe("أكبر مما لها علينا");
    });

    it("writes the reason for the owner until he edits it", () => {
        const extra = { debts, plan: paymentPlanFor(base, debts), traderName: "أحمد" };
        expect(noteText("receive_trader", base, extra)).toBe("دفعة من أحمد عن الحاويات MSCU1111111، MSCU2222222");
        expect(noteText("receive_trader", { ...base, note: "نقداً", noteTouched: true }, extra)).toBe("نقداً");
        expect(validateForm("receive_trader", base, extra).note).toBeUndefined();
    });
});
