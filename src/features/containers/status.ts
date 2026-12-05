/** Container status rules (PRD §5.1). Pure: used by the service and by the status dialog. */
import type { ContainerStatus } from "@/db/schema";
import { DomainError } from "@/lib/errors";

/**
 * The stages a container moves through (owner, 2026-11-30, 2026-12-05): تم التسجيل (it is "في الطريق" at once) →
 * وصول إلى أم قصر → خروج من أم قصر → تم التسليم, each with its date. "تم التسجيل" is a count of every container, not a
 * stage, so "confirmed" is only kept for old history rows.
 */
export const STATUS_ORDER: readonly ContainerStatus[] = ["on_the_way", "arrived", "exited", "delivered"];

const ALL: readonly ContainerStatus[] = ["confirmed", ...STATUS_ORDER];
export const statusIndex = (s: ContainerStatus) => ALL.indexOf(s);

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
        if (target < statusIndex("arrived")) dates.arrivedOn = null;
        if (target < statusIndex("exited")) dates.exitedOn = null;
        if (target < statusIndex("delivered")) dates.deliveredOn = null;
        return { steps: [{ from: current.status, to }], isBackward: true, dates };
    }

    const steps: StatusPlan["steps"] = [];
    for (let i = from; i < target; i++) steps.push({ from: ALL[i], to: ALL[i + 1] });
    const dates: StatusPlan["dates"] = {};
    if (from < statusIndex("arrived") && target >= statusIndex("arrived")) dates.arrivedOn = date;
    if (from < statusIndex("exited") && target >= statusIndex("exited")) dates.exitedOn = date;
    if (target === statusIndex("delivered")) dates.deliveredOn = date;
    return { steps, isBackward: false, dates };
}

/** Reached Umm Qasr (arrived, exited or delivered): the container's expenses are open. */
export const hasArrived = (s: ContainerStatus) => statusIndex(s) >= statusIndex("arrived");
