import type { FC, SVGProps } from "react";
import { ArrowCircleDownLeft, ArrowCircleUpRight } from "@untitledui/icons";
import type { Currency } from "@/db/schema";
import { formatMoney, formatNumber, tradersText } from "@/lib/format";
import { cx } from "@/utils/cx";

export interface TraderCounts {
    all: number;
    owes: number;
    credit: number;
    settled: number;
}

function Side({
    icon: Icon,
    label,
    amounts,
    count,
    countWord,
}: {
    icon: FC<SVGProps<SVGSVGElement>>;
    label: string;
    amounts: Record<Currency, string>;
    count: number;
    countWord: string;
}) {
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
                            {formatMoney(amounts[c].replace(/^-/, ""), c)}
                        </bdi>
                    ))}
                </span>
            ) : (
                <span className="text-display-xs font-bold text-white/70">لا شيء</span>
            )}
            <span className="text-sm text-white/75">{count ? `${tradersText(count)} ${countWord}` : "لا أحد الآن"}</span>
        </div>
    );
}

/**
 * The traders' summary, loud like the vault card (owner, 2026-11-30: the old two plain total boxes looked "boring"):
 * what all traders owe us and what we hold for them side by side, then one bar showing how many owe, have credit or are
 * settled, the way khata (shop ledger) apps put "you'll get / you'll give" and the debt spread on top.
 */
export function TradersSummary({ owed, held, counts }: { owed: Record<Currency, string>; held: Record<Currency, string>; counts: TraderCounts }) {
    const seg = [
        { n: counts.owes, label: "عليهم دين", dot: "bg-utility-red-400" },
        { n: counts.credit, label: "لهم رصيد", dot: "bg-utility-green-400" },
        { n: counts.settled, label: "مسددون", dot: "bg-white/60" },
    ];
    return (
        <section aria-label="ملخص حسابات التجار" className="relative overflow-hidden rounded-[1.75rem] bg-hero p-5 text-white shadow-hero md:p-7">
            <span aria-hidden="true" className="pointer-events-none absolute -end-16 -top-20 size-64 rounded-full bg-white/10 blur-2xl" />
            <div className="relative flex flex-col gap-6">
                <div className="flex items-baseline justify-between gap-3">
                    <h2 className="text-lg font-semibold text-white">حسابات التجار</h2>
                    <span className="text-md text-white/80">{tradersText(counts.all)}</span>
                </div>
                <div className="grid gap-5 md:grid-cols-2 md:gap-0">
                    <div className="md:pe-6">
                        <Side icon={ArrowCircleDownLeft} label="لنا عند التجار" amounts={owed} count={counts.owes} countWord="عليهم دين" />
                    </div>
                    <div className="border-t border-white/20 pt-5 md:border-s md:border-t-0 md:ps-6 md:pt-0">
                        <Side icon={ArrowCircleUpRight} label="للتجار عندنا" amounts={held} count={counts.credit} countWord="لهم رصيد عندنا" />
                    </div>
                </div>
                {counts.all > 0 && (
                    <div className="flex flex-col gap-2.5">
                        <div className="flex h-2.5 overflow-hidden rounded-full bg-white/15" aria-hidden="true">
                            {seg.map((s) =>
                                s.n ? <span key={s.label} className={cx("h-full", s.dot)} style={{ width: `${(s.n / counts.all) * 100}%` }} /> : null,
                            )}
                        </div>
                        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-white/85">
                            {seg.map((s) => (
                                <li key={s.label} className="inline-flex items-center gap-1.5">
                                    <span aria-hidden="true" className={cx("size-2.5 rounded-full", s.dot)} />
                                    {s.label} <bdi className="num font-semibold text-white">{formatNumber(s.n)}</bdi>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>
        </section>
    );
}
