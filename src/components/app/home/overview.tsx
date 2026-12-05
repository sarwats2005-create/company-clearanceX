import {
    Truck01,
    ArrowCircleDown,
    ArrowCircleUp,
    BellRinging01,
    Building07,
    ChevronLeft,
    ClipboardCheck,
    CoinsSwap01,
    Container,
    Receipt,
    Route,
    Scales02,
    TrendDown01,
    TrendUp01,
} from "@untitledui/icons";
import Link from "next/link";
import { GlideIn } from "@/components/app/effects/glide-in";
import { AmountsLine } from "@/components/app/accounts/balance-band";
import { CardTitle, IconTile, type TileColor } from "@/components/app/icon-tile";
import { STATUS_META } from "@/components/app/status-dot";
import { type HeroAmount, VaultHero } from "@/components/app/vault-hero";
import type { ContainerStatus, Currency } from "@/db/schema";
import { PARTY_KIND_LABEL } from "@/features/accounts/model";
import { listQuery } from "@/features/containers/list-params";
import { type HomeFilter, homeQuery } from "@/features/home/model";
import { getHomeCounts, getHomeMoney } from "@/features/home/queries";
import { balanceSide, daysText, formatMoney, formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { cx } from "@/utils/cx";

const CARD_LINK =
    "surface group relative flex w-full min-w-0 flex-col gap-3 p-4 outline-focus-ring transition-[box-shadow,transform] duration-150 ease-smooth hover:shadow-card-hover focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.985] md:p-5";

/** A company's balance in its own words: "لهم 3,600,000 د.ع" (we owe them, red) or "لنا …" (green). */
function PartyAmounts({ balance, className }: { balance: Record<Currency, string>; className?: string }) {
    const parts = (["USD", "IQD"] as Currency[]).filter((c) => balanceSide(balance[c], c) !== "settled");
    if (!parts.length) return <span className={cx("shrink-0 text-md text-quaternary", className)}>مسدد</span>;
    return (
        <span className={cx("flex shrink-0 flex-col gap-0.5", className)}>
            {parts.map((c) => {
                const weOwe = balanceSide(balance[c], c) === "weOwe";
                return (
                    <span key={c} className={cx("text-md font-bold whitespace-nowrap", weOwe ? "text-error-primary" : "text-success-primary")}>
                        {weOwe ? "لهم" : "لنا"} <bdi className="num">{formatMoney(balance[c].replace(/^-/, ""), c)}</bdi>
                    </span>
                );
            })}
        </span>
    );
}

type StageKey = ContainerStatus | "registered";

/** One stop of the containers' journey. Tapping filters the list below; "تم التسجيل" opens all containers. */
function Stage({ status, label, count, active, last }: { status: StageKey; label: string; count: number; active: boolean; last: boolean }) {
    const m = status === "registered" ? { icon: ClipboardCheck, tile: "brand" as const } : STATUS_META[status];
    return (
        <li className="relative flex">
            <Link
                href={status === "registered" ? "/containers" : `${homeQuery({ filter: active ? "all" : (status as HomeFilter), page: 1 })}#current`}
                aria-current={active ? "true" : undefined}
                className={cx(
                    "flex w-full flex-col items-center gap-2 rounded-2xl p-3 text-center outline-focus-ring transition-[background-color,transform] duration-150 ease-smooth hover:bg-primary_hover focus-visible:outline-2 active:scale-[0.97] md:p-4",
                    active && "bg-brand-primary_alt ring-2 ring-brand ring-inset",
                )}
            >
                <IconTile icon={m.icon} color={m.tile} size="lg" />
                <span className="num text-display-sm font-bold text-primary">{formatNumber(count)}</span>
                <span className="text-md text-secondary">{label}</span>
            </Link>
            {!last && (
                <ChevronLeft
                    aria-hidden="true"
                    className="absolute -end-3 top-10 z-10 hidden size-6 rounded-full bg-primary p-1 text-fg-quaternary shadow-xs ring-1 ring-secondary lg:block"
                />
            )}
        </li>
    );
}

/** Home overview: the main vault first and loud, then the container counts, what's owed, and late alerts. */
export async function HomeOverview({ filter }: { filter: HomeFilter }) {
    const [c, money] = await Promise.all([getHomeCounts(), getHomeMoney()]);
    const statuses: { status: StageKey; label: string; count: number }[] = [
        { status: "registered", label: "تم التسجيل (كل الحاويات)", count: c.registered },
        { status: "on_the_way", label: t("statusShort.on_the_way"), count: c.onTheWay },
        { status: "exited", label: t("statusShort.exited"), count: c.exited },
        { status: "delivered", label: "تم التسليم هذا الشهر", count: c.deliveredThisMonth },
    ];
    const amounts: HeroAmount[] = [
        money.main && { label: `${money.main.name} · دينار`, amount: money.main.balance.IQD, currency: "IQD" as const },
        money.usd && { label: `${money.usd.name} · دولار`, amount: money.usd.balance.USD, currency: "USD" as const },
    ].filter((x) => !!x);
    const alerts: { key: string; count: number; text: string; action: string; href: string; icon: typeof Receipt; color: TileColor; tone: string }[] = [
        c.needsCharges > 0 && {
            key: "no_charges",
            count: c.needsCharges,
            text: "خرجت من أم قصر بدون مصاريف",
            action: "أدخل المصاريف",
            href: `/containers${listQuery({ needsCharges: true })}`,
            icon: Receipt,
            color: "pink" as const,
            tone: "bg-utility-pink-50 ring-utility-pink-200",
        },
        c.exitedLate > 0 && {
            key: "exited",
            count: c.exitedLate,
            text: `خرجت من أم قصر ولم تُسلَّم منذ أكثر من ${c.warningDays === 2 ? "يومين" : daysText(c.warningDays)}`,
            action: "عرض",
            href: `/containers${listQuery({ statuses: ["exited"], lateOnly: true })}`,
            icon: Truck01,
            color: "indigo" as const,
            tone: "bg-utility-indigo-50 ring-utility-indigo-200",
        },
        c.onTheWayLate > 0 && {
            key: "on_the_way",
            count: c.onTheWayLate,
            text: "تأخرت عن موعد الوصول المتوقع",
            action: "عرض",
            href: `/containers${listQuery({ statuses: ["on_the_way"], lateOnly: true })}`,
            icon: Route,
            color: "orange" as const,
            tone: "bg-utility-orange-50 ring-utility-orange-200",
        },
    ].filter((x) => !!x);

    return (
        <div className="flex flex-col gap-6">
            <VaultHero
                title={money.main?.name ?? "القاصة الرئيسية"}
                subtitle="الرصيد الآن"
                href={money.main ? `/accounts/vaults/${money.main.id}` : "/accounts/vaults"}
                amounts={amounts}
                actions={[
                    { href: "/money/new/receive-trader", label: "قبض", icon: ArrowCircleDown, tone: "in" },
                    { href: "/money/new/pay-party", label: "دفع", icon: ArrowCircleUp, tone: "out" },
                    { href: "/money/new/exchange", label: "تصريف", icon: CoinsSwap01, tone: "between" },
                    { href: "/money/new/expense", label: "مصروف", icon: Receipt, tone: "out" },
                ]}
            />

            {alerts.length > 0 && (
                <section aria-labelledby="todo-title" className="flex flex-col gap-3">
                    <h2 id="todo-title" className="inline-flex items-center gap-2 text-lg font-semibold text-primary">
                        <BellRinging01 className="size-5 text-fg-warning-secondary" aria-hidden="true" />
                        يحتاج انتباهك
                    </h2>
                    <GlideIn role="list" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {alerts.map((a) => (
                            <div role="listitem" key={a.key} className="flex">
                                <Link
                                    href={a.href}
                                    className={cx(
                                        "group flex w-full items-center gap-3 rounded-[1.25rem] p-4 ring-1 outline-focus-ring transition-[box-shadow,transform] duration-150 ease-smooth ring-inset hover:shadow-card-hover focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.98] sm:flex-col sm:items-start",
                                        a.tone,
                                    )}
                                >
                                    <IconTile icon={a.icon} color={a.color} size="lg" />
                                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                                        <span className="num text-display-xs font-bold text-primary">{formatNumber(a.count)}</span>
                                        <span className="text-md font-medium text-secondary">{a.text}</span>
                                    </span>
                                    <span className="inline-flex shrink-0 items-center gap-0.5 text-md font-semibold text-brand-secondary sm:justify-end sm:self-stretch">
                                        {a.action}
                                        <ChevronLeft className="size-4 transition-transform duration-150 group-hover:-translate-x-0.5" aria-hidden="true" />
                                    </span>
                                </Link>
                            </div>
                        ))}
                    </GlideIn>
                </section>
            )}

            <section aria-labelledby="status-title" className="flex flex-col gap-4 surface p-4 md:p-6">
                <CardTitle
                    id="status-title"
                    icon={Container}
                    color="orange"
                    title="رحلة الحاويات"
                    hint="من التسجيل حتى التسليم. اضغط على مرحلة لعرض حاوياتها"
                />
                <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5 lg:gap-6">
                    {statuses.map((s, i) => (
                        <Stage key={s.status} {...s} active={filter === s.status} last={i === statuses.length - 1} />
                    ))}
                </ol>
            </section>

            <section aria-labelledby="balances-title" className="flex flex-col gap-5 surface p-4 md:p-6">
                <CardTitle id="balances-title" icon={Scales02} color="purple" title="ما لنا وما علينا" hint="أرصدة التجار والجهات الآن" />
                <div className="grid gap-3 md:grid-cols-2">
                    <Link
                        href="/accounts/traders?show=owes"
                        className="group flex flex-col gap-2 rounded-2xl bg-success-primary p-4 ring-1 ring-utility-green-200 outline-focus-ring transition-transform duration-150 ease-smooth ring-inset focus-visible:outline-2 active:scale-[0.98] md:p-5"
                    >
                        <span className="flex items-center gap-2 text-md font-semibold text-secondary">
                            <TrendUp01 className="size-5 text-fg-success-secondary" aria-hidden="true" />
                            لنا عند التجار
                            <ChevronLeft
                                className="ms-auto size-5 text-fg-quaternary transition-transform duration-150 group-hover:-translate-x-0.5"
                                aria-hidden="true"
                            />
                        </span>
                        <span className="text-display-xs font-bold">
                            <AmountsLine amounts={money.tradersOweUs} tone="text-success-primary" />
                        </span>
                        <span className="text-sm text-tertiary">ما يجب أن يدفعه التجار لنا</span>
                    </Link>
                    <Link
                        href="/accounts/parties"
                        className="group flex flex-col gap-2 rounded-2xl bg-error-primary p-4 ring-1 ring-utility-red-200 outline-focus-ring transition-transform duration-150 ease-smooth ring-inset focus-visible:outline-2 active:scale-[0.98] md:p-5"
                    >
                        <span className="flex items-center gap-2 text-md font-semibold text-secondary">
                            <TrendDown01 className="size-5 text-fg-error-secondary" aria-hidden="true" />
                            علينا للجهات
                            <ChevronLeft
                                className="ms-auto size-5 text-fg-quaternary transition-transform duration-150 group-hover:-translate-x-0.5"
                                aria-hidden="true"
                            />
                        </span>
                        <span className="text-display-xs font-bold">
                            <AmountsLine amounts={money.weOweParties} tone="text-error-primary" />
                        </span>
                        <span className="text-sm text-tertiary">ما يجب أن ندفعه للشركات والشركاء</span>
                    </Link>
                </div>
                {money.companies.length > 0 && (
                    <div className="flex flex-col gap-1">
                        <h3 className="px-1 text-sm font-semibold text-tertiary">كل جهة</h3>
                        <ul className="flex flex-col divide-y divide-secondary">
                            {money.companies.map((r) => (
                                <li key={r.id}>
                                    <Link
                                        href={`/accounts/parties/${r.id}`}
                                        className="group flex min-h-16 items-center gap-3 rounded-xl px-1 py-3 outline-focus-ring transition-colors duration-100 hover:bg-primary_hover focus-visible:outline-2"
                                    >
                                        <IconTile icon={Building07} color="green" size="md" />
                                        <span className="flex min-w-0 flex-1 flex-col">
                                            <span className="truncate text-md font-semibold text-primary">{r.name}</span>
                                            <span className="truncate text-sm text-tertiary">{PARTY_KIND_LABEL[r.kind]}</span>
                                            <PartyAmounts balance={r.balance} className="mt-1 items-start sm:hidden" />
                                        </span>
                                        <PartyAmounts balance={r.balance} className="hidden items-end sm:flex" />
                                        <ChevronLeft aria-hidden="true" className="size-4 shrink-0 text-fg-quaternary" />
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </section>
        </div>
    );
}
