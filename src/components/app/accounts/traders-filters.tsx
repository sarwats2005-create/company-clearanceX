"use client";

import { useEffect, useRef, useState } from "react";
import { SearchLg } from "@untitledui/icons";
import { usePathname, useRouter } from "next/navigation";
import { FilterChip } from "@/components/app/filter-chip";
import { Input } from "@/components/base/input/input";
import type { TraderCounts } from "./traders-summary";

export type TraderShow = "all" | "owes" | "credit" | "settled";

const CHIPS: { value: TraderShow; label: string; count: keyof TraderCounts; dot?: string }[] = [
    { value: "all", label: "الكل", count: "all" },
    { value: "owes", label: "عليهم دين", count: "owes", dot: "bg-error-solid" },
    { value: "credit", label: "لهم رصيد", count: "credit", dot: "bg-success-solid" },
    { value: "settled", label: "مسددون", count: "settled", dot: "bg-fg-quaternary" },
];

/** Search plus one chip per status with its count (like a phone's mail filters). Both live in the URL. */
export function TradersFilters({ q: initialQ, show, counts }: { q?: string; show: TraderShow; counts: TraderCounts }) {
    const router = useRouter();
    const pathname = usePathname();
    const [q, setQ] = useState(initialQ ?? "");
    const first = useRef(true);
    const go = (next: { q?: string; show: TraderShow }) => {
        const s = new URLSearchParams();
        if (next.q) s.set("q", next.q);
        if (next.show !== "all") s.set("show", next.show);
        const str = s.toString();
        router.replace(str ? `${pathname}?${str}` : pathname, { scroll: false });
    };

    useEffect(() => {
        if (first.current) {
            first.current = false;
            return;
        }
        const id = window.setTimeout(() => go({ q: q.trim() || undefined, show }), 300);
        return () => window.clearTimeout(id);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [q]);

    return (
        <div className="flex flex-col gap-3">
            <Input
                aria-label="بحث عن تاجر"
                size="lg"
                icon={SearchLg}
                placeholder="اسم التاجر أو رقم هاتفه أو مدينته…"
                value={q}
                onChange={setQ}
                className="lg:max-w-md"
            />
            <div role="group" aria-label="عرض التجار" className="flex flex-wrap gap-2">
                {CHIPS.map((c) => (
                    <FilterChip key={c.value} pressed={show === c.value} onClick={() => go({ q: q.trim() || undefined, show: c.value })} className="shrink-0">
                        {c.dot && <span aria-hidden="true" className={`size-2 rounded-full ${show === c.value ? "bg-white" : c.dot}`} />}
                        {c.label}
                        <bdi
                            className={`num rounded-full px-2 py-0.5 text-xs font-semibold ${show === c.value ? "bg-white/20" : "bg-secondary text-tertiary"}`}
                        >
                            {counts[c.count]}
                        </bdi>
                    </FilterChip>
                ))}
            </div>
        </div>
    );
}
