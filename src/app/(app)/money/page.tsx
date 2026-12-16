import { ArrowCircleDown, ArrowCircleUp, ChevronLeft, ClockRewind, Wallet02 } from "@untitledui/icons";
import type { Metadata } from "next";
import Link from "next/link";
import { VAULT_KIND_ICON } from "@/components/app/accounts/vault-kinds";
import { IconTile, Section } from "@/components/app/icon-tile";
import { ActivityList } from "@/components/app/money/activity-list";
import { MONEY_GROUPS, MONEY_KIND_META, type MoneyGroup } from "@/components/app/money/money-kinds";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/base/buttons/button";
import { db } from "@/db";
import type { Currency } from "@/db/schema";
import { SLUG_BY_KIND } from "@/features/money/form-model";
import { getMonthFlow, listJournal, listVaultBalances } from "@/features/money/queries";
import { requireSession } from "@/lib/auth";
import { formatMoney, todayISO } from "@/lib/format";
import { t } from "@/lib/i18n";
import { cx } from "@/utils/cx";

export const metadata: Metadata = { title: t("nav.money") };

const GROUP_WORD: Record<MoneyGroup, { label: string; dot: string }> = {
    in: { label: t("moneyKind.group.in"), dot: "bg-success-solid" },
    out: { label: t("moneyKind.group.out"), dot: "bg-error-solid" },
    internal: { label: t("moneyKind.group.internal"), dot: "bg-utility-indigo-500" },
};

/** "+ 1,200 $ · + 3,000,000 د.ع" for one direction; "لا شيء" when nothing moved. */
function FlowAmounts({ amounts, sign }: { amounts: Record<Currency, string>; sign: "+" | "−" }) {
    const parts = (["IQD", "USD"] as Currency[]).filter((c) => Number(amounts[c]) !== 0);
    if (!parts.length) return <span className="text-md font-semibold text-white/70">{t("moneyPage.nothing")}</span>;
    return (
        <span className="flex flex-col items-end sm:items-start">
            {parts.map((c) => (
                <bdi key={c} dir="ltr" className="num text-lg font-bold whitespace-nowrap text-white">
                    {sign}
                    {formatMoney(amounts[c], c)}
                </bdi>
            ))}
        </span>
    );
}

/**
 * المالية, redesigned (owner, 2026-11-30) from what top money apps do:
 * - a deep card with each vault as its own currency card (Wise) and this month's money in and out (bank apps);
 * - the actions as one compact hub of big labelled tiles (Revolut's Hub) instead of half-empty cards per row;
 * - the latest movements as an activity feed grouped by day (Wise, Revolut), the full table in سجل المعاملات.
 */
export default async function MoneyPage() {
    await requireSession();
    const today = todayISO();
    const [vaults, recent, flow] = await Promise.all([listVaultBalances(db), listJournal(db, { page: 1 }), getMonthFlow(db, today)]);
    const kinds = MONEY_GROUPS.flatMap((g) => g.kinds.map((k) => ({ kind: k, group: g.group })));

    return (
        <div className="flex flex-col gap-8 md:gap-10">
            <PageHeader
                icon={Wallet02}
                iconColor="teal"
                title={t("nav.money")}
                description={t("moneyPage.description")}
                actions={
                    <Button size="lg" color="secondary" href="/money/journal" iconLeading={<ClockRewind data-icon aria-hidden="true" />}>
                        {t("journalPage.navTitle")}
                    </Button>
                }
            />

            <section aria-label={t("moneyPage.ariaBalance")} className="relative overflow-hidden rounded-[1.75rem] bg-hero p-5 text-white shadow-hero md:p-7">
                <span aria-hidden="true" className="pointer-events-none absolute -end-20 -top-24 size-72 rounded-full bg-white/10 blur-2xl" />
                <div className="relative flex flex-col gap-6">
                    <h2 className="text-lg font-semibold text-white">{t("moneyPage.headingBalance")}</h2>
                    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {vaults.map((v) => (
                            <li key={v.id}>
                                <Link
                                    href={`/accounts/vaults/${v.id}`}
                                    className="group flex h-full flex-col gap-3 rounded-2xl bg-white/95 p-4 text-primary shadow-lg outline-focus-ring transition-transform duration-150 ease-smooth focus-visible:outline-2 active:scale-[0.98] md:p-5"
                                >
                                    <span className="flex items-center gap-2.5">
                                        <IconTile icon={VAULT_KIND_ICON[v.kind]} color="gold" size="md" />
                                        <span className="flex-1 truncate text-md font-semibold text-secondary">{v.name}</span>
                                        <ChevronLeft
                                            aria-hidden="true"
                                            className="size-5 text-fg-quaternary transition-transform duration-150 group-hover:-translate-x-0.5"
                                        />
                                    </span>
                                    {(v.allowedCurrencies as Currency[]).map((c) => (
                                        <bdi
                                            key={c}
                                            className={cx(
                                                "num self-start text-display-xs font-bold md:text-display-sm",
                                                v.balance[c].startsWith("-") ? "text-error-primary" : "text-primary",
                                            )}
                                        >
                                            {formatMoney(v.balance[c], c)}
                                        </bdi>
                                    ))}
                                </Link>
                            </li>
                        ))}
                    </ul>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1.5 rounded-2xl bg-white/12 p-4 ring-1 ring-white/20 ring-inset sm:flex-col sm:flex-nowrap sm:items-start sm:justify-start">
                            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-white/85">
                                <ArrowCircleDown className="size-5 text-utility-green-300" aria-hidden="true" />
                                {t("moneyPage.flowIn")}
                            </span>
                            <FlowAmounts amounts={flow.in} sign="+" />
                        </div>
                        <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1.5 rounded-2xl bg-white/12 p-4 ring-1 ring-white/20 ring-inset sm:flex-col sm:flex-nowrap sm:items-start sm:justify-start">
                            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-white/85">
                                <ArrowCircleUp className="size-5 text-utility-red-300" aria-hidden="true" />
                                {t("moneyPage.flowOut")}
                            </span>
                            <FlowAmounts amounts={flow.out} sign="−" />
                        </div>
                    </div>
                </div>
            </section>

            <Section id="new-title" icon={Wallet02} color="teal" title={t("moneyPage.newTitle")} hint={t("moneyPage.newHint")}>
                <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    {kinds.map(({ kind, group }) => {
                        const m = MONEY_KIND_META[kind];
                        return (
                            <li key={kind} className="flex">
                                <Link
                                    href={`/money/new/${SLUG_BY_KIND[kind]}`}
                                    className="flex w-full flex-col items-center gap-3 rounded-2xl bg-primary p-4 text-center shadow-card ring-1 ring-secondary outline-focus-ring transition-[background-color,box-shadow,transform] duration-150 ease-smooth ring-inset hover:shadow-card-hover focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.97] md:p-5"
                                >
                                    <IconTile icon={m.icon} color={m.color} size="xl" />
                                    <span className="flex flex-col items-center gap-1">
                                        <span className="text-md font-semibold text-primary md:text-lg">{m.title}</span>
                                        <span className="text-sm text-tertiary">{m.hint}</span>
                                    </span>
                                    <span className="mt-auto inline-flex items-center gap-1.5 rounded-full bg-primary px-2.5 py-0.5 text-xs font-medium text-secondary ring-1 ring-secondary ring-inset">
                                        <span aria-hidden="true" className={cx("size-2 rounded-full", GROUP_WORD[group].dot)} />
                                        {GROUP_WORD[group].label}
                                    </span>
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </Section>

            <Section
                id="recent-title"
                icon={ClockRewind}
                color="gray"
                title={t("moneyPage.recentTitle")}
                actions={
                    recent.total > 0 && (
                        <Button size="md" color="link-color" href="/money/journal" iconTrailing={<ChevronLeft data-icon aria-hidden="true" />}>
                            {t("moneyPage.allJournal")}
                        </Button>
                    )
                }
            >
                {recent.rows.length ? (
                    <div className="surface p-3 md:p-5">
                        <ActivityList rows={recent.rows.slice(0, 12)} today={today} />
                    </div>
                ) : (
                    <p className="surface py-10 text-center text-md text-tertiary">{t("moneyPage.empty")}</p>
                )}
            </Section>
        </div>
    );
}
