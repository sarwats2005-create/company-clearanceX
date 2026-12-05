"use client";

/**
 * Cards glide up softly, one after another, as they come into view (owner, 2026-12-05, React Bits AnimatedContent).
 * Short and small (24px, 0.45 s, 50 ms apart) so the owner is never kept waiting for a button; still for reduced motion.
 * Each direct child moves on its own.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "@/utils/cx";
import AnimatedContent from "./react-bits/animated-content";

export function GlideIn({ children, className, ...rest }: { children: ReactNode; className?: string } & HTMLAttributes<HTMLDivElement>) {
    return (
        <AnimatedContent distance={24} duration={0.45} ease="power3.out" stagger={0.05} threshold={0.02} className={cx("glide-safe", className)} {...rest}>
            {children}
        </AnimatedContent>
    );
}
