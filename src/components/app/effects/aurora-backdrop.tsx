"use client";

/**
 * A slow moving colour light behind the dark brand cards and the login page (owner, 2026-12-05, React Bits Aurora).
 * It uses the phone's graphics chip, so it is skipped on weak or battery-saving devices and for reduced motion; the
 * card's own gradient is underneath either way, so nothing looks broken without it.
 */
import { useEffect, useState } from "react";
import { cx } from "@/utils/cx";
import Aurora from "./react-bits/aurora";

type Nav = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };

export function AuroraBackdrop({ className, opacity = 0.5 }: { className?: string; opacity?: number }) {
    const [on, setOn] = useState(false);
    useEffect(() => {
        const n = navigator as Nav;
        const weak = (n.hardwareConcurrency ?? 8) < 4 || (n.deviceMemory ?? 8) < 4 || !!n.connection?.saveData;
        const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
        setOn(!weak && !reduce);
    }, []);
    if (!on) return null;
    return (
        <div aria-hidden="true" className={cx("pointer-events-none absolute inset-0 animate-[fade-in_600ms_ease-out]", className)}>
            <Aurora colorStops={["#1e3a8a", "#3b82f6", "#e2c48c"]} amplitude={0.9} blend={0.55} speed={0.5} opacity={opacity} dpr={1} mouseInteraction={false} />
        </div>
    );
}
