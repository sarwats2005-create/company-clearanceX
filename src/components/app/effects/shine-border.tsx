"use client";

/**
 * A soft gold light that travels around the edge of the big money cards (owner, 2026-12-05, React Bits StarBorder),
 * so the most important figures stand out. It sits just outside the card; the card keeps its own look.
 */
import type { ReactNode } from "react";
import { cx } from "@/utils/cx";
import StarBorder from "./react-bits/star-border";

export function ShineBorder({ children, className }: { children: ReactNode; className?: string }) {
    // The glow layer reaches 48px past the card; clip it 12px out at the sides (the page has 16px) so the page never scrolls sideways on a phone.
    return (
        <div className="-mx-3 overflow-x-clip px-3">
        <StarBorder
            as="div"
            theme="dark"
            color="rgb(226 196 140)"
            thickness={2}
            radius={34}
            duration={7}
            glow={0.5}
            hover="none"
            clickPulse={false}
            backgroundColor="transparent"
            borderColor="rgba(255, 255, 255, 0)"
            className={cx("!flex !w-full !flex-col !items-stretch !justify-start !gap-0 !p-[2px] !font-normal", className)}
        >
            {children}
        </StarBorder>
        </div>
    );
}
