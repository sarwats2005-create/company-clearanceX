"use client";

/**
 * Animated icons (owner, 2026-12-05) from hugeicons-animated (MIT, https://hugeicons-animated.com), installed as
 * files from its shadcn registry. Only the key actions use them (nav, «+ جديد», add, edit, save, print, delete,
 * search, sign out, download); every other icon stays Untitled UI so pages keep one look.
 *
 * `animated()` turns one into a drop-in replacement for an Untitled UI icon (same `className`, works in `IconTile`,
 * `Button iconLeading`, `IconButton`). It plays when its whole button or link is tapped, or hovered with a mouse, and
 * once when its nav tab is the current page. Reduced-motion users see a still icon (`useIconAnimation`).
 */
import { type FC, type ForwardRefExoticComponent, type HTMLAttributes, type RefAttributes, type SVGProps, useEffect, useRef } from "react";
import { cx } from "@/utils/cx";
import { Delete02Icon } from "./delete-02";
import { Download01Icon } from "./download-01";
import { Edit02Icon } from "./edit-02";
import { GridViewIcon } from "./grid-view";
import { Home01Icon } from "./home-01";
import { Logout01Icon } from "./logout-01";
import { PlusSignIcon } from "./plus-sign";
import { PrinterIcon } from "./printer";
import { SaveIcon } from "./save";
import { Search01Icon } from "./search-01";
import { Settings01Icon } from "./settings-01";
import type { AnimatedIconHandle } from "./use-icon-animation";
import { UserIcon } from "./user";
import { UserAdd01Icon } from "./user-add-01";
import { Wallet01Icon } from "./wallet-01";

type AnimatedComponent = ForwardRefExoticComponent<HTMLAttributes<HTMLDivElement> & { size?: number } & RefAttributes<AnimatedIconHandle>>;
type IconProps = SVGProps<SVGSVGElement> & { "data-icon"?: string | boolean };

/** Anything the owner presses that holds the icon. */
const HOST = "a, button, [role=button], [role=menuitem], [role=menuitemradio], [role=option], [role=tab], label";

function animated(Icon: AnimatedComponent, name: string): FC<IconProps> {
    function Animated({ className, style, strokeWidth, "data-icon": dataIcon }: IconProps) {
        const box = useRef<HTMLSpanElement>(null);
        const handle = useRef<AnimatedIconHandle>(null);

        useEffect(() => {
            const el = box.current;
            const host = el?.closest<HTMLElement>(HOST) ?? el?.parentElement;
            if (!host) return;
            const play = () => handle.current?.startAnimation();
            const onEnter = (e: PointerEvent) => e.pointerType === "mouse" && play();
            host.addEventListener("pointerenter", onEnter);
            host.addEventListener("pointerdown", play);
            // A nav tab greets the owner once when its page opens (a tap on a link leaves the page before it plays).
            const timer = host.getAttribute("aria-current") === "page" ? window.setTimeout(play, 250) : undefined;
            return () => {
                host.removeEventListener("pointerenter", onEnter);
                host.removeEventListener("pointerdown", play);
                window.clearTimeout(timer);
            };
        }, []);

        return (
            <span
                ref={box}
                aria-hidden="true"
                data-icon={dataIcon}
                className={cx("inline-flex shrink-0 items-center justify-center *:size-full [&_svg]:size-full", className)}
                style={strokeWidth ? { ...style, ["--icon-stroke" as string]: String(strokeWidth) } : style}
            >
                <Icon ref={handle} className={cx("flex", strokeWidth && "[&_[stroke-width]]:[stroke-width:var(--icon-stroke)]")} />
            </span>
        );
    }
    Animated.displayName = `Animated(${name})`;
    return Animated;
}

export const AnimatedHome = animated(Home01Icon, "Home");
export const AnimatedWallet = animated(Wallet01Icon, "Wallet");
export const AnimatedUser = animated(UserIcon, "User");
export const AnimatedUserAdd = animated(UserAdd01Icon, "UserAdd");
export const AnimatedSettings = animated(Settings01Icon, "Settings");
export const AnimatedGrid = animated(GridViewIcon, "Grid");
export const AnimatedPlus = animated(PlusSignIcon, "Plus");
export const AnimatedSearch = animated(Search01Icon, "Search");
export const AnimatedPrinter = animated(PrinterIcon, "Printer");
export const AnimatedSave = animated(SaveIcon, "Save");
export const AnimatedDelete = animated(Delete02Icon, "Delete");
export const AnimatedLogout = animated(Logout01Icon, "Logout");
export const AnimatedEdit = animated(Edit02Icon, "Edit");
export const AnimatedDownload = animated(Download01Icon, "Download");
