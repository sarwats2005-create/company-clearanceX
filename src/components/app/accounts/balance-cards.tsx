import type { ReactNode } from "react";
import { Building07, CheckCircle, ChevronLeft, Clock, Container } from "@untitledui/icons";
import Link from "next/link";
import { GlideIn } from "@/components/app/effects/glide-in";
import { IconTile } from "@/components/app/icon-tile";
import type { Currency } from "@/db/schema";
import { balanceSide, daysBetween, daysText, formatDate, formatMoney } from "@/lib/format";
import { cx } from "@/utils/cx";

type Side = ReturnType<typeof balanceSide>;
type Owing = Exclude<Side, "settled">;

/** The owner's words for each side, per kind of account (owner, 2026-11-30: every balance shown loudly). */
const WORDS: Record<"trader" | "party", Record<Owing, string>> = {
    trader: { owesUs: "عليه لنا", weOwe: "له عندنا" },
    party: { owesUs: "لنا عليهم", weOwe: "لهم علينا" },
};
const PILL: Record<"trader" | "party", Record<Side, string>> = {
    trader: { owesUs: "عليه دين", weOwe: "له رصيد", settled: "مسدد" },
    party: { owesUs: "يرجعون لنا", weOwe: "ندفع لهم", settled: "مسدد" },
};
const GREEN_PILL = "bg-utility-green-50 text-utility-green-700 ring-utility-green-200";
const RED_PILL = "bg-utility-red-50 text-utility-red-700 ring-utility-red-200";
const GRAY_PILL = "bg-utility-neutral-50 text-utility-neutral-700 ring-utility-neutral-200";
/**
 * Money owed to us is green, money we owe a company is red (owner, 2026-12-05). A trader's credit with us is grey: it is
 * only his money waiting with us, not a debt to chase.
 */
const PILL_TONE: Record<"trader" | "party", Record<Side, string>> = {
    trader: { owesUs: GREEN_PILL, weOwe: GRAY_PILL, settled: GRAY_PILL },
    party: { owesUs: GREEN_PILL, weOwe: RED_PILL, settled: GRAY_PILL },
};
/**
 * Loud cards (owner, 2026-12-05: "make the cards of customers louder", then "the same red box for company cards"):
 * money to collect sits in a solid green box and money we must pay in a solid red one, like a bank card, with big
 * white numbers. A trader's credit with us stays a calm grey box.
 */
const GREEN_BOX = "bg-linear-to-br from-utility-green-500 to-utility-green-700 shadow-sm";
const RED_BOX = "bg-linear-to-br from-utility-red-500 to-utility-red-700 shadow-sm";
const GRAY_BOX = "bg-utility-neutral-100 ring-1 ring-utility-neutral-200 ring-inset";
const INSET: Record<"trader" | "party", Record<Owing, string>> = {
    trader: { owesUs: GREEN_BOX, weOwe: GRAY_BOX },
    party: { owesUs: GREEN_BOX, weOwe: RED_BOX },
};
const LOUD: Record<"trader" | "party", Record<Owing, boolean>> = {
    trader: { owesUs: true, weOwe: false },
    party: { owesUs: true, weOwe: true },
};
const QUIET_LABEL = "text-utility-neutral-700";
const QUIET_FIGURE = "text-utility-neutral-700 text-display-xs";
/** The card itself carries its side's colour: a tinted card and a coloured top edge. */
const GREEN_CARD = "bg-linear-to-b from-utility-green-50 to-bg-primary ring-1 ring-utility-green-200 ring-inset";
const RED_CARD = "bg-linear-to-b from-utility-red-50 to-bg-primary ring-1 ring-utility-red-200 ring-inset";
const PLAIN_CARD = "ring-1 ring-secondary ring-inset";
const CARD: Record<"trader" | "party", Record<Side, string>> = {
    trader: { owesUs: GREEN_CARD, weOwe: PLAIN_CARD, settled: PLAIN_CARD },
    party: { owesUs: GREEN_CARD, weOwe: RED_CARD, settled: PLAIN_CARD },
};
const EDGE: Record<"trader" | "party", Record<Side, string>> = {
    trader: { owesUs: "bg-utility-green-500", weOwe: "bg-utility-neutral-300", settled: "bg-utility-neutral-300" },
    party: { owesUs: "bg-utility-green-500", weOwe: "bg-utility-red-500", settled: "bg-utility-neutral-300" },
};

/** A steady colour per person, so each trader is recognised at a glance (like contacts in a phone). */
const AVATAR = [
    "from-utility-indigo-500 to-utility-indigo-700",
    "from-utility-orange-500 to-utility-orange-700",
    "from-utility-green-500 to-utility-green-700",
    "from-utility-pink-500 to-utility-pink-700",
    "from-utility-blue-500 to-utility-blue-700",
    "from-utility-purple-500 to-utility-purple-700",
    "from-utility-yellow-500 to-utility-yellow-700",
];
function avatarTone(name: string) {
    let h = 0;
    for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return AVATAR[h % AVATAR.length];
}
/** The first letter of the name, like a phone's contacts (two Arabic letters side by side would join into a word). */
const initials = (name: string) => name.trim().charAt(0);

export interface BalanceCardItem {
    id: string;
    href: string;
    name: string;
    /** City, kind… one quiet line under the name. */
    detail?: string;
    balance: Record<Currency, string>;
    /** Traders: containers still being worked on. */
    activeContainers?: number;
    /** Traders: "آخر دفعة" line at the bottom. */
    footer?: ReactNode;
    isInactive?: boolean;
}

/** Overall side of a card: any debt to us wins, so a trader who owes is always green (ours to collect). */
export function sideOf(balance: Record<Currency, string>): Side {
    const sides = (["USD", "IQD"] as Currency[]).map((c) => balanceSide(balance[c], c));
    if (sides.includes("owesUs")) return "owesUs";
    if (sides.includes("weOwe")) return "weOwe";
    return "settled";
}

/**
 * One account as a card (owner, 2026-11-30): who (a coloured initial for a trader, a building for a company), a status pill,
 * then the balance in a tinted box per currency, big and in the owner's words, like Wise's currency cards and the
 * khata (ledger) apps shop owners use. Settled accounts get a calm grey box with a tick instead of empty space.
 */
export function BalanceCard({ item, kind }: { item: BalanceCardItem; kind: "trader" | "party" }) {
    const side = sideOf(item.balance);
    const parts = (["USD", "IQD"] as Currency[]).filter((c) => balanceSide(item.balance[c], c) !== "settled");
    const trader = kind === "trader";
    return (
        <Link
            href={item.href}
            className={cx(
                "group relative flex h-full w-full min-w-0 flex-col gap-4 overflow-hidden surface p-4 outline-focus-ring transition-[box-shadow,transform] duration-150 ease-smooth hover:shadow-card-hover focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.985] md:p-5",
                CARD[kind][side],
                item.isInactive && "opacity-70",
            )}
        >
            <span aria-hidden="true" className={cx("absolute inset-x-0 top-0 h-1.5", EDGE[kind][side])} />
            <span className="flex items-start gap-3">
                {kind === "trader" ? (
                    <span
                        aria-hidden="true"
                        className={cx(
                            "inline-flex size-14 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br text-display-sm font-bold text-white shadow-md",
                            avatarTone(item.name),
                        )}
                    >
                        {initials(item.name)}
                    </span>
                ) : (
                    <IconTile icon={Building07} color={side === "owesUs" ? "green" : side === "weOwe" ? "red" : "gray"} size="lg" soft />
                )}
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className={cx("truncate font-semibold text-primary", trader ? "text-xl font-bold" : "text-lg")}>{item.name}</span>
                    <span className="flex flex-wrap items-center gap-1.5">
                        <span
                            className={cx(
                                "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-medium ring-1 ring-inset",
                                PILL_TONE[kind][side],
                            )}
                        >
                            {side === "settled" && <CheckCircle className="size-3.5" aria-hidden="true" />}
                            {PILL[kind][side]}
                        </span>
                        {!!item.activeContainers && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-utility-orange-50 px-2.5 py-0.5 text-sm font-medium text-utility-orange-700 ring-1 ring-utility-orange-200 ring-inset">
                                <Container className="size-3.5" aria-hidden="true" />
                                <bdi className="num">{item.activeContainers}</bdi> قيد العمل
                            </span>
                        )}
                        {item.detail && <span className="truncate text-sm text-tertiary">{item.detail}</span>}
                    </span>
                </span>
                <ChevronLeft
                    aria-hidden="true"
                    className="mt-1 size-5 shrink-0 text-fg-quaternary transition-transform duration-150 group-hover:-translate-x-0.5"
                />
            </span>

            {parts.length ? (
                <span className="flex flex-col gap-2">
                    {parts.map((c) => {
                        const s = balanceSide(item.balance[c], c) as Owing;
                        return (
                            <span
                                key={c}
                                className={cx(
                                    "flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 rounded-2xl px-4",
                                    LOUD[kind][s] ? "py-4" : "py-3",
                                    INSET[kind][s],
                                )}
                            >
                                <span className={cx("text-md font-medium", LOUD[kind][s] ? "text-white/90" : QUIET_LABEL)}>{WORDS[kind][s]}</span>
                                <bdi className={cx("num font-bold", LOUD[kind][s] ? "text-display-sm text-white" : QUIET_FIGURE)}>
                                    {formatMoney(item.balance[c].replace(/^-/, ""), c)}
                                </bdi>
                            </span>
                        );
                    })}
                </span>
            ) : (
                <span className="flex items-center gap-2 rounded-2xl bg-secondary px-4 py-3 text-md font-medium text-tertiary">
                    <CheckCircle className="size-5 text-fg-success-secondary" aria-hidden="true" />
                    {kind === "trader" ? "الحساب مسدد، لا شيء عليه ولا له" : "مسدد، لا شيء لنا ولا علينا"}
                </span>
            )}

            {item.footer && (
                <span className="mt-auto flex items-center gap-1.5 border-t border-secondary pt-3 text-sm text-tertiary">
                    <Clock className="size-4 shrink-0" aria-hidden="true" />
                    {item.footer}
                </span>
            )}
        </Link>
    );
}

/** "آخر دفعة 07/11/2026 · قبل 23 يوماً" for a card's footer. */
export function lastPaidText(on: string | null, today: string, what = "آخر دفعة") {
    if (!on) return what === "آخر دفعة" ? "لم يدفع أي دفعة بعد" : "لم ندفع لهم بعد";
    const d = daysBetween(on, today);
    return (
        <>
            {what} <bdi className="num">{formatDate(on)}</bdi>
            <span aria-hidden="true">·</span>
            {d <= 0 ? "اليوم" : `قبل ${daysText(d)}`}
        </>
    );
}

/** A grid of balance cards: 1 column on phones, 2 on tablets, 3 on computers. */
export function BalanceCards({ items, kind, label }: { items: BalanceCardItem[]; kind: "trader" | "party"; label: string }) {
    return (
        <GlideIn role="list" aria-label={label} className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((it) => (
                <div role="listitem" key={it.id} className="flex">
                    <BalanceCard item={it} kind={kind} />
                </div>
            ))}
        </GlideIn>
    );
}
