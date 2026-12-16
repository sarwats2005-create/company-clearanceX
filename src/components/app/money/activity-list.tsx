import { ArrowCircleDown, ArrowCircleUp, ChevronLeft, CoinsSwap01, Edit05, SlashCircle01, SwitchHorizontal01 } from "@untitledui/icons";
import Link from "next/link";
import { IconTile, type TileColor } from "@/components/app/icon-tile";
import type { JournalRow } from "@/features/money/queries";
import { daysBetween, formatDate, formatMoney } from "@/lib/format";
import { t } from "@/lib/i18n";
import { cx } from "@/utils/cx";
import { ENTRY_TYPE_LABEL } from "./money-kinds";

type Look = { icon: typeof ArrowCircleDown; color: TileColor; sign: "+" | "−" | ""; tone: string };

function lookOf(r: JournalRow): Look {
    if (r.type === "reversal") return { icon: SlashCircle01, color: "gray", sign: "", tone: "text-tertiary" };
    if (r.receiptKind === "in") return { icon: ArrowCircleDown, color: "green", sign: "+", tone: "text-success-primary" };
    if (r.receiptKind === "out") return { icon: ArrowCircleUp, color: "red", sign: "−", tone: "text-error-primary" };
    if (r.receiptKind === "exchange") return { icon: CoinsSwap01, color: "indigo", sign: "", tone: "text-primary" };
    return { icon: SwitchHorizontal01, color: "blue", sign: "", tone: "text-primary" };
}

/** Who the money came from or went to, in one line. */
function titleOf(r: JournalRow) {
    if (r.receiptKind === "in") return r.from || r.description;
    if (r.receiptKind === "out") return r.to || r.description;
    return r.description;
}

/** Receipts the owner can edit here: live money receipts (container expenses are edited on the container's page). */
const canEdit = (r: JournalRow) =>
    !!r.receiptNo &&
    !r.cancelledAt &&
    r.type !== "reversal" &&
    r.type !== "container_charge" &&
    r.type !== "pay_trader" &&
    r.type !== "receive_from_party" &&
    r.type !== "transfer";

function dayLabel(day: string, today: string) {
    const d = daysBetween(day, today);
    if (d === 0) return t("moneyUi.activity.today");
    if (d === 1) return t("moneyUi.activity.yesterday");
    return formatDate(day);
}

/**
 * Recent money as an activity feed (owner, 2026-11-30), the way Wise and Revolut show it: grouped by day, a round
 * direction icon, who it was with, what it was, and the amount on the end side with + for money in and − for money out.
 * The full table stays in سجل المعاملات.
 */
export function ActivityList({ rows, today, editable = false }: { rows: JournalRow[]; today: string; editable?: boolean }) {
    const days: { day: string; rows: JournalRow[] }[] = [];
    for (const r of rows) {
        const last = days.at(-1);
        if (last?.day === r.entryDate) last.rows.push(r);
        else days.push({ day: r.entryDate, rows: [r] });
    }
    return (
        <div className="flex flex-col gap-5">
            {days.map((d) => (
                <section key={d.day} className="flex flex-col gap-1">
                    <h3 className="px-1 text-sm font-semibold text-tertiary">{dayLabel(d.day, today)}</h3>
                    <ul className="flex flex-col divide-y divide-secondary">
                        {d.rows.map((r) => {
                            const l = lookOf(r);
                            const off = !!r.cancelledAt;
                            return (
                                <li key={r.id} className="flex items-center gap-2">
                                    <Link
                                        href={`/money/receipts/${r.id}`}
                                        className="group flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-xl px-1 py-3 outline-focus-ring transition-colors duration-100 hover:bg-primary_hover focus-visible:outline-2"
                                    >
                                        <IconTile icon={l.icon} color={off ? "gray" : l.color} size="md" className="rounded-full" soft />
                                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                                            <span className={cx("truncate text-md font-semibold", off ? "text-tertiary line-through" : "text-primary")}>
                                                {titleOf(r)}
                                            </span>
                                            <span className="line-clamp-2 text-sm text-tertiary">
                                                {r.type === "reversal"
                                                    ? t("moneyUi.journal.cancelLabel", { type: r.reversesType ? ENTRY_TYPE_LABEL[r.reversesType] : "" })
                                                    : ENTRY_TYPE_LABEL[r.type]}
                                                {r.receiptNo && (
                                                    <>
                                                        {" · "}
                                                        <bdi className="num">{r.receiptNo}</bdi>
                                                    </>
                                                )}
                                                {r.note ? ` · ${r.note}` : ""}
                                            </span>
                                        </span>
                                        <span className="flex shrink-0 flex-col items-end gap-0.5">
                                            {r.amount && r.currency ? (
                                                <bdi
                                                    dir="ltr"
                                                    className={cx("num text-md font-bold whitespace-nowrap", off ? "text-tertiary line-through" : l.tone)}
                                                >
                                                    {l.sign}
                                                    {formatMoney(r.amount, r.currency)}
                                                </bdi>
                                            ) : null}
                                            {off && <span className="text-xs font-medium text-error-primary">{t("moneyUi.activity.cancelled")}</span>}
                                        </span>
                                        <ChevronLeft
                                            aria-hidden="true"
                                            className="size-4 shrink-0 text-fg-quaternary transition-transform duration-150 group-hover:-translate-x-0.5"
                                        />
                                    </Link>
                                    {editable && canEdit(r) && (
                                        <Link
                                            href={`/money/receipts/${r.id}/edit`}
                                            className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl px-3 text-sm font-semibold text-brand-secondary ring-1 ring-secondary outline-focus-ring ring-inset hover:bg-primary_hover focus-visible:outline-2"
                                        >
                                            <Edit05 className="size-4" aria-hidden="true" />
                                            {t("moneyUi.activity.edit")}
                                        </Link>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                </section>
            ))}
        </div>
    );
}
