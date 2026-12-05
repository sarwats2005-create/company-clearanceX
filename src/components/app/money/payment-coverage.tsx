"use client";

import { Container } from "@untitledui/icons";
import Decimal from "decimal.js";
import { Input } from "@/components/base/input/input";
import { Toggle } from "@/components/base/toggle/toggle";
import type { PaymentPlan, TraderDebts } from "@/features/money/payment-plan";
import { formatMoney } from "@/lib/format";
import { parseAmount } from "@/lib/money";

const numInput = "num [direction:ltr] text-end";

/**
 * Customer payment: which containers it pays (oldest first), the clearance companies' share and whether to hand
 * it to them now, and what stays in the vault (owner's rules, 2026-11-28).
 */
export function PaymentCoverage({
    plan,
    debts,
    paid,
    passOn,
    passes,
    errors,
    vaultName,
    onPassOn,
    onPassAmount,
}: {
    plan: PaymentPlan;
    debts: TraderDebts;
    /** What comes off the customer's debt (in the debt's currency). */
    paid: string;
    passOn: boolean;
    passes: { partyId: string; partyName: string; suggested: string; amount: string }[];
    errors: Record<string, string>;
    vaultName: string;
    onPassOn: (on: boolean) => void;
    onPassAmount: (partyId: string, value: string) => void;
}) {
    const c = debts.currency;
    const handed = passOn ? passes.reduce((s, p) => s.plus(parseAmount(p.amount, c) ?? 0), new Decimal(0)) : new Decimal(0);
    const stays = Decimal.max(0, new Decimal(paid).minus(handed));

    return (
        <section aria-label="ماذا تغطي هذه الدفعة" className="flex flex-col gap-4 rounded-2xl bg-secondary p-4 ring-1 ring-secondary ring-inset md:p-5">
            <div className="flex flex-col gap-2">
                <p className="flex items-center gap-2 text-md font-semibold text-primary">
                    <Container className="size-5 text-fg-brand-primary" aria-hidden="true" />
                    هذه الدفعة تغطي
                </p>
                {plan.covered.length ? (
                    <ul className="flex flex-col gap-1.5">
                        {plan.covered.map((x) => (
                            <li key={x.containerId} className="flex items-center justify-between gap-3 text-md">
                                <span className="text-secondary">
                                    الحاوية <bdi className="num font-medium text-primary">{x.containerNumber}</bdi>
                                </span>
                                <bdi className="num whitespace-nowrap text-primary">{formatMoney(x.amount, c)}</bdi>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="text-md text-tertiary">لا توجد حاوية غير مسدَّدة.</p>
                )}
                {new Decimal(plan.credit).gt(0) && (
                    <p className="flex items-center justify-between gap-3 text-md">
                        <span className="text-secondary">زيادة تبقى رصيداً للتاجر</span>
                        <bdi className="num font-medium text-success-primary">{formatMoney(plan.credit, c)}</bdi>
                    </p>
                )}
            </div>

            {/* Every payment goes whole into the main vault (owner, 2026-12-05); companies are paid later with «دفع لجهة». */}
            <p className="text-sm text-tertiary">المبلغ كله يدخل القاصة. حصة الجهات تبقى علينا حتى تدفع لها بنفسك من «دفع لجهة».</p>

            <p className="flex items-center justify-between gap-3 rounded-xl bg-primary px-3 py-2.5 text-md shadow-xs ring-1 ring-secondary ring-inset">
                <span className="text-secondary">يبقى في {vaultName}</span>
                <bdi className="num text-lg font-semibold whitespace-nowrap text-primary">{formatMoney(stays.toString(), c)}</bdi>
            </p>
        </section>
    );
}
