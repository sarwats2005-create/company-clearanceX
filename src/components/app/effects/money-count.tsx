"use client";

/**
 * Money that counts up to its value when a page opens (owner, 2026-12-05, React Bits CountUp). Guard rails, because
 * this is money: the real figure is always what screen readers hear and what shows if scripts are slow or off; it
 * counts once per page per visit (coming back shows it still, so it never looks like the balance is changing); and
 * it stays still for reduced motion.
 */
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import type { Currency } from "@/db/schema";
import { formatMoney } from "@/lib/format";
import { cx } from "@/utils/cx";
import CountUp from "./react-bits/count-up";

type Mode = "wait" | "count" | "still";

export function MoneyCount({ amount, currency, className }: { amount: string; currency: Currency; className?: string }) {
    const path = usePathname();
    const [mode, setMode] = useState<Mode>("wait");
    const final = formatMoney(amount, currency);
    const value = Math.abs(Number(amount));

    useEffect(() => {
        const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
        const key = `cc-count:${path}`;
        let seen = false;
        try {
            seen = sessionStorage.getItem(key) === "1";
        } catch {}
        // Marked after this paint, so every amount on the page counts together the first time.
        const mark = window.setTimeout(() => {
            try {
                sessionStorage.setItem(key, "1");
            } catch {}
        }, 0);
        setMode(!reduce && !seen && value > 0 ? "count" : "still");
        return () => window.clearTimeout(mark);
    }, [path, value]);

    if (mode !== "count") {
        // "wait": hidden for the instant before scripts decide, and shown anyway after 1.2 s if they never do.
        return <span className={cx(mode === "wait" && "money-wait", className)}>{final}</span>;
    }
    const plain = formatMoney(amount, currency, { symbol: false });
    const negative = plain.includes("-");
    const decimals = plain.includes(".") ? 2 : 0;
    return (
        <span className={className}>
            <span aria-hidden="true">
                <CountUp
                    to={value}
                    separator=","
                    decimals={decimals}
                    prefix={negative ? "‎-" : ""}
                    suffix={final.slice(plain.length)}
                    duration={0.9}
                    trigger="load"
                />
            </span>
            <span className="sr-only">{final}</span>
        </span>
    );
}
