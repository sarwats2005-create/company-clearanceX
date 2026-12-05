import type { FC, SVGProps } from "react";
import { ArrowCircleDownLeft, ArrowCircleUpRight } from "@untitledui/icons";
import type { Currency } from "@/db/schema";
import { AuroraBackdrop } from "@/components/app/effects/aurora-backdrop";
import { MoneyCount } from "@/components/app/effects/money-count";
import { ShineBorder } from "@/components/app/effects/shine-border";
import { formatNumber, tradersText } from "@/lib/format";
import { cx } from "@/utils/cx";

export interface TraderCounts {
    all: number;
    owes: number;
    credit: number;
    settled: number;
}

function Side({ icon: Icon, label, amounts, sub }: SummarySide) {
    const parts = (["USD", "IQD"] as Currency[]).filter((c) => Number(amounts[c]) !== 0);
    return (
        <div className="flex min-w-0 flex-col gap-3">
            <span className="flex items-center gap-2 text-md font-medium text-white/85">
                <span className="inline-flex size-9 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25 ring-inset">
                    <Icon className="size-5 text-white" aria-hidden="true" />
                </span>
                {label}
            </span>
            {parts.length ? (
                <span className="flex flex-col gap-0.5">
                    {parts.map((c) => (
                        <bdi key={c} className="num self-start text-display-xs font-bold text-white md:text-display-sm">
                            <MoneyCount amount={amounts[c].replace(/^-/, "")} currency={c} />
                        </bdi>
                    ))}
                </span>
            ) : (
                <span className="text-display-xs font-bold text-white/70">لا شيء</span>
            )}
            <span className="text-sm text-white/75">{sub}</span>
        </div>
    );
}

/**
 * The traders' summary, loud like the vault card (owner, 2026-11-30: the old two plain total boxes looked "boring"):
 * what all traders owe us and what we hold for them side by side, then one bar showing how many owe, have credit or are
 * settled, the way khata (shop ledger) apps put "you'll get / you'll give" and the debt spread on top.
 */
export function TradersSummary({ owed, held, counts }: { owed: Record<Currency, string>; held: Record<Currency, string>; counts: TraderCounts }) {
    return (
        <SummaryHero
            label="ملخص حسابات التجار"
            title="حسابات التجار"
            count={tradersText(counts.all)}
            sides={[
                {
                    icon: ArrowCircleDownLeft,
                    label: "لنا عند التجار",
                    amounts: owed,
                    sub: counts.owes ? `${tradersText(counts.owes)} عليهم دين` : "لا أحد الآن",
                },
                {
                    icon: ArrowCircleUpRight,
                    label: "للتجار عندنا",
                    amounts: held,
                    sub: counts.credit ? `${tradersText(counts.credit)} لهم رصيد عندنا` : "لا أحد الآن",
                },
            ]}
            bar={[
                { value: counts.owes, label: "عليهم دين", text: formatNumber(counts.owes), dot: "bg-utility-green-400" },
                { value: counts.credit, label: "لهم رصيد", text: formatNumber(counts.credit), dot: "bg-utility-neutral-300" },
                { value: counts.settled, label: "مسددون", text: formatNumber(counts.settled), dot: "bg-white/60" },
            ]}
        />
    );
}

export interface SummarySide {
    icon: FC<SVGProps<SVGSVGElement>>;
    label: string;
    amounts: Record<Currency, string>;
    sub: string;
}
export interface SummarySegment {
    value: number;
    label: string;
    /** What the legend shows next to the label (a count, a percentage). */
    text: string;
    dot: string;
}

/**
 * A loud summary card for an accounts list (traders, companies): two sides with big white figures, and one segmented bar
 * with a legend. Shared so every list page opens the same way (owner, 2026-11-30).
 */
export function SummaryHero({
    label,
    title,
    count,
    sides,
    bar,
}: {
    label: string;
    title: string;
    count?: string;
    sides: [SummarySide, SummarySide];
    bar: SummarySegment[];
}) {
    const total = bar.reduce((s, x) => s + x.value, 0);
    return (
        <ShineBorder className="rounded-[1.9rem] shadow-hero">
        <section aria-label={label} className="relative overflow-hidden rounded-[1.75rem] bg-hero p-5 text-white md:p-7">
            <AuroraBackdrop opacity={0.4} />
            <span aria-hidden="true" className="pointer-events-none absolute -end-16 -top-20 size-64 rounded-full bg-white/10 blur-2xl" />
            <div className="relative flex flex-col gap-6">
                <div className="flex items-baseline justify-between gap-3">
                    <h2 className="text-lg font-semibold text-white">{title}</h2>
                    {count && <span className="text-md text-white/80">{count}</span>}
                </div>
                <div className="grid gap-5 md:grid-cols-2 md:gap-0">
                    <div className="md:pe-6">
                        <Side {...sides[0]} />
                    </div>
                    <div className="border-t border-white/20 pt-5 md:border-s md:border-t-0 md:ps-6 md:pt-0">
                        <Side {...sides[1]} />
                    </div>
                </div>
                {total > 0 && (
                    <div className="flex flex-col gap-2.5">
                        <div className="flex h-2.5 overflow-hidden rounded-full bg-white/15" aria-hidden="true">
                            {bar.map((s) =>
                                s.value ? <span key={s.label} className={cx("h-full", s.dot)} style={{ width: `${(s.value / total) * 100}%` }} /> : null,
                            )}
                        </div>
                        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-white/85">
                            {bar.map((s) => (
                                <li key={s.label} className="inline-flex items-center gap-1.5">
                                    <span aria-hidden="true" className={cx("size-2.5 rounded-full", s.dot)} />
                                    {s.label} <bdi className="num font-semibold text-white">{s.text}</bdi>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>
        </section>
        </ShineBorder>
    );
}
