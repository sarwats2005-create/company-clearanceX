import type { FC, ReactNode, SVGProps } from "react";
import { cx } from "@/utils/cx";

export type TileColor = "brand" | "blue" | "sky" | "green" | "teal" | "orange" | "gold" | "red" | "purple" | "pink" | "indigo" | "gray" | "whatsapp";
type Icon = FC<SVGProps<SVGSVGElement>>;

const TILE: Record<TileColor, string> = {
    brand: "tile-brand",
    blue: "tile-blue",
    sky: "tile-sky",
    green: "tile-green",
    teal: "tile-teal",
    orange: "tile-orange",
    gold: "tile-gold",
    red: "tile-red",
    purple: "tile-purple",
    pink: "tile-pink",
    indigo: "tile-indigo",
    gray: "tile-gray",
    whatsapp: "tile-whatsapp",
};

/**
 * Soft look (owner, 2026-12-12: "bright only where you tap"): a light tint with a coloured icon, for section titles and
 * list rows. The bright gradient stays on things you tap: navigation, action tiles, the main buttons.
 */
const SOFT: Record<TileColor, string> = {
    brand: "bg-brand-primary_alt text-fg-brand-primary ring-brand-200",
    blue: "bg-utility-blue-50 text-utility-blue-600 ring-utility-blue-200",
    sky: "bg-utility-sky-50 text-utility-sky-600 ring-utility-sky-200",
    green: "bg-utility-green-50 text-utility-green-600 ring-utility-green-200",
    teal: "bg-utility-green-50 text-utility-green-700 ring-utility-green-200",
    orange: "bg-utility-orange-50 text-utility-orange-600 ring-utility-orange-200",
    gold: "bg-utility-yellow-50 text-utility-yellow-700 ring-utility-yellow-200",
    red: "bg-utility-red-50 text-utility-red-600 ring-utility-red-200",
    purple: "bg-utility-purple-50 text-utility-purple-600 ring-utility-purple-200",
    pink: "bg-utility-pink-50 text-utility-pink-600 ring-utility-pink-200",
    indigo: "bg-utility-indigo-50 text-utility-indigo-600 ring-utility-indigo-200",
    gray: "bg-secondary text-fg-tertiary ring-secondary",
    whatsapp: "bg-utility-green-50 text-utility-green-600 ring-utility-green-200",
};

const SIZE = {
    sm: { box: "size-8 rounded-lg", icon: "size-4" },
    md: { box: "size-10 rounded-xl", icon: "size-5" },
    lg: { box: "size-12 rounded-2xl", icon: "size-6" },
    xl: { box: "size-14 rounded-2xl", icon: "size-7" },
} as const;

/**
 * A colored square with a white icon, like the icons in a phone's Settings app.
 * The color tells the owner which kind of thing this is before they read the words.
 * Decorative: always put a text label next to it.
 */
export function IconTile({
    icon: Icon,
    color = "brand",
    size = "md",
    soft = false,
    className,
}: {
    icon: Icon;
    color?: TileColor;
    size?: keyof typeof SIZE;
    /** Light tint for titles and rows; the bright gradient is for things you tap. */
    soft?: boolean;
    className?: string;
}) {
    const s = SIZE[size];
    return (
        <span
            aria-hidden="true"
            className={cx(
                "inline-flex shrink-0 items-center justify-center",
                soft
                    ? cx("ring-1 ring-inset", SOFT[color])
                    : cx("text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25),0_4px_10px_-4px_rgb(16_24_40/0.35)]", TILE[color]),
                s.box,
                className,
            )}
        >
            <Icon className={s.icon} strokeWidth={2} />
        </span>
    );
}

/** A card title row: icon tile, title, optional hint and actions. */
export function CardTitle({
    icon,
    color,
    title,
    hint,
    actions,
    id,
    className,
}: {
    icon: Icon;
    color?: TileColor;
    title: ReactNode;
    hint?: ReactNode;
    actions?: ReactNode;
    id?: string;
    className?: string;
}) {
    return (
        <div className={cx("flex flex-wrap items-center justify-between gap-3", className)}>
            <div className="flex min-w-0 items-center gap-3">
                <IconTile icon={icon} color={color} size="md" soft />
                <div className="flex min-w-0 flex-col">
                    <h2 id={id} className="text-lg font-semibold text-primary">
                        {title}
                    </h2>
                    {hint && <p className="text-sm text-tertiary">{hint}</p>}
                </div>
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
    );
}

/**
 * A labelled zone of a page (owner, 2026-12-12: "organize section by section as if they look separate"): a heading row
 * (soft icon, title, one-line hint, actions at the end) over a thin line, then the content. Pages put these one under the
 * other with wide space between, so every part reads as its own area. Cards only hold content; no boxes inside boxes.
 */
export function Section({
    icon,
    color,
    title,
    hint,
    actions,
    id,
    children,
    className,
}: {
    icon: Icon;
    color?: TileColor;
    title: ReactNode;
    hint?: ReactNode;
    actions?: ReactNode;
    id: string;
    children: ReactNode;
    className?: string;
}) {
    return (
        <section aria-labelledby={id} className={cx("flex scroll-mt-24 flex-col gap-4", className)}>
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-secondary pb-3">
                <div className="flex min-w-0 items-center gap-3">
                    <IconTile icon={icon} color={color} size="md" soft />
                    <div className="flex min-w-0 flex-col">
                        <h2 id={id} className="text-lg font-semibold text-primary">
                            {title}
                        </h2>
                        {hint && <p className="text-sm text-tertiary">{hint}</p>}
                    </div>
                </div>
                {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
            </div>
            {children}
        </section>
    );
}

