/** Container status rules (PRD §5.1). Pure: used by the service and by the status dialog. */
import type { ContainerStatus } from "@/db/schema";
import { DomainError } from "@/lib/errors";

/**
 * Exactly three stages (owner, 2026-12-05, second pass): تم التسجيل (shown as "في الطريق" in lists) → خروج من أم قصر
 * (expenses open) → تم التسليم (only with expenses and every trader paid up, see delivery.ts), each with its date.
 * "confirmed" and "arrived" (وصول إلى أم قصر) are only kept for old history rows.
 */
export const STATUS_ORDER: readonly ContainerStatus[] = ["on_the_way", "exited", "delivered"];

/** Old stages rank where they used to sit, so history and old rows still sort sensibly. */
const RANK: Record<ContainerStatus, number> = { confirmed: 0, on_the_way: 1, arrived: 1.5, exited: 2, delivered: 3 };
export const statusIndex = (s: ContainerStatus) => RANK[s];

export const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value: string): boolean {
    if (!ISO_DATE.test(value)) return false;
    const d = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export interface StatusPlan {
    /** One history row per step; skipped steps are recorded with the same date. */
    steps: { from: ContainerStatus; to: ContainerStatus }[];
    isBackward: boolean;
    /** Only the dates that change. null clears a date. */
    dates: { arrivedOn?: string | null; exitedOn?: string | null; deliveredOn?: string | null };
}

export function planStatusChange(
    current: { status: ContainerStatus; arrivedOn: string | null; deliveredOn: string | null },
    to: ContainerStatus,
    date: string,
    note?: string | null,
): StatusPlan {
    const from = statusIndex(current.status);
    const target = statusIndex(to);
    if (!STATUS_ORDER.includes(to)) throw new DomainError("اختر المرحلة", "to");
    if (target === from) throw new DomainError("الحاوية في هذه المرحلة مسبقاً", "to");
    if (!isIsoDate(date)) throw new DomainError("اختر التاريخ", "date");

    if (target < from) {
        if (!note?.trim()) throw new DomainError("اكتب سبب الرجوع إلى مرحلة سابقة", "note");
        const dates: StatusPlan["dates"] = {};
        // An old arrival date (وصول إلى أم قصر, retired 2026-12-05) goes with the stages after it.
        if (target < statusIndex("exited")) dates.arrivedOn = null;
        if (target < statusIndex("exited")) dates.exitedOn = null;
        if (target < statusIndex("delivered")) dates.deliveredOn = null;
        return { steps: [{ from: current.status, to }], isBackward: true, dates };
    }

    const steps: StatusPlan["steps"] = [];
    const path = [current.status, ...STATUS_ORDER.filter((s) => statusIndex(s) > from && statusIndex(s) <= target)];
    for (let i = 0; i < path.length - 1; i++) steps.push({ from: path[i], to: path[i + 1] });
    const dates: StatusPlan["dates"] = {};
    if (from < statusIndex("exited") && target >= statusIndex("exited")) dates.exitedOn = date;
    if (target === statusIndex("delivered")) dates.deliveredOn = date;
    return { steps, isBackward: false, dates };
}

/** Out of Umm Qasr (exited or delivered): the container's expenses are open (owner, 2026-12-05). */
export const expensesOpen = (s: ContainerStatus) => statusIndex(s) >= statusIndex("exited");
