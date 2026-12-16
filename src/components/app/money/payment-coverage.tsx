"use client";

import { Container } from "@untitledui/icons";
import Decimal from "decimal.js";
import type { PaymentPlan, TraderDebts } from "@/features/money/payment-plan";
import { formatMoney } from "@/lib/format";
import { t } from "@/lib/i18n";

/**
 * Customer payment: which containers it pays (oldest first), the clearance companies' share and what stays in
 * the vault (owner's rules, 2026-11-28; whole payment into the vault since 2026-12-05).
 */
export function PaymentCoverage({ plan, debts, paid, vaultName }: {
    plan: PaymentPlan;
    debts: TraderDebts;
    /** What comes off the customer's debt (in the debt's currency). */
    paid: string;
    vaultName: string;
}) {
    const c = debts.currency;
    const stays = Decimal.max(0, new Decimal(paid));

    return (
        <section aria-label={t("moneyUi.coverage.aria")} className="flex flex-col gap-4 rounded-2xl bg-secondary p-4 ring-1 ring-secondary ring-inset md:p-5">
            <div className="flex flex-col gap-2">
                <p className="flex items-center gap-2 text-md font-semibold text-primary">
                    <Container className="size-5 text-fg-brand-primary" aria-hidden="true" />
                    {t("moneyUi.coverage.covers")}
                </p>
                {plan.covered.length ? (
                    <ul className="flex flex-col gap-1.5">
                        {plan.covered.map((x) => (
                            <li key={x.containerId} className="flex items-center justify-between gap-3 text-md">
                                <span className="text-secondary">
                                    {t("moneyUi.coverage.container")} <bdi className="num font-medium text-primary">{x.containerNumber}</bdi>
                                </span>
                                <bdi className="num whitespace-nowrap text-primary">{formatMoney(x.amount, c)}</bdi>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="text-md text-tertiary">{t("moneyUi.coverage.noUnpaid")}</p>
                )}
                {new Decimal(plan.credit).gt(0) && (
                    <p className="flex items-center justify-between gap-3 text-md">
                        <span className="text-secondary">{t("moneyUi.coverage.credit")}</span>
                        <bdi className="num font-medium text-success-primary">{formatMoney(plan.credit, c)}</bdi>
                    </p>
                )}
            </div>

            {/* Every payment goes whole into the main vault (owner, 2026-12-05); companies are paid later with «دفع لجهة». */}
            <p className="text-sm text-tertiary">{t("moneyUi.coverage.note")}</p>

            <p className="flex items-center justify-between gap-3 rounded-xl bg-primary px-3 py-2.5 text-md shadow-xs ring-1 ring-secondary ring-inset">
                <span className="text-secondary">{t("moneyUi.coverage.stays", { vault: vaultName })}</span>
                <bdi className="num text-lg font-semibold whitespace-nowrap text-primary">{formatMoney(stays.toString(), c)}</bdi>
            </p>
        </section>
    );
}
