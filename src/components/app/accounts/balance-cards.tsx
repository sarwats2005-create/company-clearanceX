import type { FC, SVGProps } from "react";
import { Building07, ChevronLeft, User01 } from "@untitledui/icons";
import Link from "next/link";
import { IconTile, type TileColor } from "@/components/app/icon-tile";
import type { Currency } from "@/db/schema";
import { balanceSide, formatMoney } from "@/lib/format";
import { cx } from "@/utils/cx";

type Side = ReturnType<typeof balanceSide>;

/** The owner's words for each side, per kind of account (owner, 2026-11-30: every balance shown loudly). */
const WORDS: Record<"trader" | "party", Record<Exclude<Side, "settled">, string>> = {
    trader: { owesUs: "عليه لنا", weOwe: "له عندنا" },
    party: { owesUs: "لنا عليهم", weOwe: "لهم علينا" },
};
const TONE: Record<Exclude<Side, "settled">, string> = { owesUs: "text-error-primary", weOwe: "text-success-primary" };

export interface BalanceCardItem {
    id: string;
    href: string;
    name: string;
    /** Phone, city, kind… one quiet line. */
    detail?: string;
    balance: Record<Currency, string>;
    isInactive?: boolean;
}

/** Overall side of a card: any debt to us wins, so a trader who owes is always red. */
function sideOf(balance: Record<Currency, string>): Side {
    const sides = (["USD", "IQD"] as Currency[]).map((c) => balanceSide(balance[c], c));
    if (sides.includes("owesUs")) return "owesUs";
    if (sides.includes("weOwe")) return "weOwe";
    return "settled";
}

/** One big balance card: name, then each currency's amount large, in the owner's words. */
export function BalanceCard({ item, kind }: { item: BalanceCardItem; kind: "trader" | "party" }) {
    const side = sideOf(item.balance);
    const parts = (["USD", "IQD"] as Currency[]).filter((c) => balanceSide(item.balance[c], c) !== "settled");
    const icon: FC<SVGProps<SVGSVGElement>> = kind === "trader" ? User01 : Building07;
    const color: TileColor = side === "owesUs" ? "red" : side === "weOwe" ? "green" : "gray";
    return (
        <Link
            href={item.href}
            className={cx(
                "group relative flex h-full min-w-0 flex-col gap-4 overflow-hidden surface p-4 outline-focus-ring transition-[box-shadow,transform] duration-150 ease-smooth hover:shadow-card-hover focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.985] md:p-5",
                item.isInactive && "opacity-70",
            )}
        >
            <span
                aria-hidden="true"
                className={cx(
                    "absolute inset-x-0 top-0 h-1.5",
                    side === "owesUs" ? "bg-error-solid" : side === "weOwe" ? "bg-success-solid" : "bg-border-secondary",
                )}
            />
            <span className="flex items-center gap-3">
                <IconTile icon={icon} color={color} size="md" />
                <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-lg font-semibold text-primary">{item.name}</span>
                    {item.detail && <span className="truncate text-sm text-tertiary">{item.detail}</span>}
                </span>
                <ChevronLeft aria-hidden="true" className="size-5 shrink-0 text-fg-quaternary transition-transform duration-150 group-hover:-translate-x-0.5" />
            </span>
            {parts.length ? (
                <span className="flex flex-col gap-2">
                    {parts.map((c) => {
                        const s = balanceSide(item.balance[c], c) as Exclude<Side, "settled">;
                        return (
                            <span key={c} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                                <span className="text-md text-secondary">{WORDS[kind][s]}</span>
                                <bdi className={cx("num text-display-xs font-semibold", TONE[s])}>{formatMoney(item.balance[c].replace(/^-/, ""), c)}</bdi>
                            </span>
                        );
                    })}
                </span>
            ) : (
                <span className="text-lg font-semibold text-quaternary">{kind === "trader" ? "مسدد · لا شيء عليه ولا له" : "مسدد · لا شيء لنا ولا علينا"}</span>
            )}
        </Link>
    );
}

/** A grid of balance cards: 1 column on phones, 2 on tablets, 3 on computers. */
export function BalanceCards({ items, kind, label }: { items: BalanceCardItem[]; kind: "trader" | "party"; label: string }) {
    return (
        <ul aria-label={label} className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((it) => (
                <li key={it.id} className="flex">
                    <BalanceCard item={it} kind={kind} />
                </li>
            ))}
        </ul>
    );
}
