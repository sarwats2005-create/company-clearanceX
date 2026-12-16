"use client";

import { useState } from "react";
import { AlertTriangle, Check, PackageCheck, Receipt, Truck01, XCircle } from "@untitledui/icons";
import { AppDialog } from "@/components/app/app-dialog";
import { useChargesSheet } from "@/components/app/charges-sheet";
import { DateField } from "@/components/app/date-field";
import { optionalLabel } from "@/components/app/field-label";
import { IconTile } from "@/components/app/icon-tile";
import { Button } from "@/components/base/buttons/button";
import { TextArea } from "@/components/base/textarea/textarea";
import type { ContainerStatus } from "@/db/schema";
import { changeStatusAction } from "@/features/containers/actions";
import { STATUS_ORDER, statusIndex } from "@/features/containers/status";
import { useAction } from "@/hooks/use-action";
import { formatDate } from "@/lib/format";
import { t } from "@/lib/i18n";
import { cx } from "@/utils/cx";

interface StatusStepsProps {
    containerId: string;
    status: ContainerStatus;
    /** Last date each status was reached (from the history). */
    reachedOn: Partial<Record<ContainerStatus, string>>;
    today: string;
    registeredOn: string;
    isArchived?: boolean;
    /** Why «تم التسليم» is not allowed yet (owner, 2026-12-05): no expenses, or traders who still owe us. */
    delivery: DeliveryBlock;
}

export interface DeliveryBlock {
    hasCharges: boolean;
    owing: { name: string; text: string }[];
}

/** The big button for the next stage, with its own icon. */
const NEXT: Partial<Record<ContainerStatus, { label: string; icon: typeof Truck01 }>> = {
    exited: { label: t("statusSteps.next.exited"), icon: Truck01 },
    delivered: { label: t("statusSteps.next.delivered"), icon: PackageCheck },
};

/**
 * Exactly three stages (owner, 2026-12-05): (1) تم التسجيل ── (2) خروج من أم قصر (expenses open) ── (3) تم التسليم
 * (only with expenses and every trader paid up), each with its date. One tap moves to the next stage (PRD §5.1, §8.6).
 */
export function StatusSteps({ containerId, status, reachedOn, today, registeredOn, isArchived, delivery }: StatusStepsProps) {
    const [target, setTarget] = useState<ContainerStatus | null>(null);
    const [askCharges, setAskCharges] = useState(false);
    const { open: openCharges } = useChargesSheet();
    // An old «وصول إلى أم قصر» row sits on the first step until it is moved on.
    const current = Math.max(STATUS_ORDER.indexOf(status), 0);
    const next = STATUS_ORDER[current + 1];

    return (
        <div className="flex flex-col gap-4">
            <ol className="flex flex-col gap-0 md:flex-row md:items-start">
                {STATUS_ORDER.map((s, i) => {
                    const done = i < current;
                    const isCurrent = i === current;
                    const date = s === "on_the_way" ? registeredOn : i <= current ? reachedOn[s] : undefined;
                    const label = t(`status.${s}`);
                    return (
                        <li key={s} className="relative flex flex-1 gap-3 pb-6 last:pb-0 md:flex-col md:items-center md:gap-2 md:pb-0 md:text-center">
                            {i < STATUS_ORDER.length - 1 && (
                                <span
                                    aria-hidden="true"
                                    className={cx(
                                        "absolute start-[17px] top-9 bottom-0 w-0.5 md:start-[calc(50%+22px)] md:end-[calc(-50%+22px)] md:top-[17px] md:bottom-auto md:h-0.5 md:w-auto",
                                        i < current ? "bg-brand-solid" : "bg-border-secondary",
                                    )}
                                />
                            )}
                            <button
                                type="button"
                                disabled={isCurrent || isArchived}
                                onClick={() => setTarget(s)}
                                aria-label={isCurrent ? t("statusSteps.currentAria", { status: t(`status.${s}`) }) : t("statusSteps.moveAria", { status: t(`status.${s}`) })}
                                className={cx(
                                    "relative z-10 flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums outline-focus-ring transition-[background-color,transform] duration-150 ease-smooth focus-visible:outline-2 focus-visible:outline-offset-2 enabled:cursor-pointer enabled:active:scale-[0.97]",
                                    done && "bg-brand-solid text-white",
                                    isCurrent && "bg-brand-solid text-white ring-4 ring-brand-100",
                                    !done && !isCurrent && "bg-primary text-tertiary ring-1 ring-primary ring-inset enabled:hover:bg-primary_hover",
                                )}
                            >
                                {done ? <Check className="size-5" aria-hidden="true" /> : i + 1}
                            </button>
                            <div className="flex min-w-0 flex-col gap-0.5 pt-1.5 md:items-center md:pt-0">
                                <span className={cx("text-md", isCurrent ? "font-semibold text-primary" : done ? "text-secondary" : "text-tertiary")}>
                                    {label}
                                </span>
                                <span className="text-sm text-tertiary">{date ? <bdi className="num">{formatDate(date)}</bdi> : isCurrent ? "" : "—"}</span>
                            </div>
                        </li>
                    );
                })}
            </ol>
            {next && !isArchived && (
                <Button
                    size="lg"
                    color="primary"
                    iconLeading={NEXT[next]?.icon}
                    className="self-stretch sm:self-start md:self-center"
                    onClick={() => setTarget(next)}
                >
                    {NEXT[next]?.label ?? t("statusSteps.moveAria", { status: t(`statusShort.${next}`) })}
                </Button>
            )}
            {target && (
                <StatusDialog
                    containerId={containerId}
                    from={status}
                    to={target}
                    today={today}
                    delivery={delivery}
                    onClose={() => setTarget(null)}
                    onExited={() => setAskCharges(true)}
                    onAddCharges={() => {
                        setTarget(null);
                        openCharges();
                    }}
                />
            )}
            <AppDialog
                isOpen={askCharges}
                onOpenChange={(o) => !o && setAskCharges(false)}
                size="sm"
                title={t("statusSteps.askTitle")}
                description={t("statusSteps.askDesc")}
                footer={
                    <>
                        <Button size="lg" color="secondary" onClick={() => setAskCharges(false)}>
                            {t("statusSteps.later")}
                        </Button>
                        <Button
                            size="lg"
                            iconLeading={Receipt}
                            onClick={() => {
                                setAskCharges(false);
                                openCharges();
                            }}
                        >
                            {t("statusSteps.now")}
                        </Button>
                    </>
                }
            >
                <div className="flex items-center gap-3 rounded-2xl bg-secondary p-4">
                    <IconTile icon={Receipt} color="pink" size="md" />
                    <p className="text-md text-secondary">{t("statusSteps.laterNote")}</p>
                </div>
            </AppDialog>
        </div>
    );
}

function StatusDialog({
    containerId,
    from,
    to,
    today,
    delivery,
    onClose,
    onExited,
    onAddCharges,
}: {
    containerId: string;
    from: ContainerStatus;
    to: ContainerStatus;
    today: string;
    delivery: DeliveryBlock;
    onClose: () => void;
    onExited: () => void;
    onAddCharges: () => void;
}) {
    const [date, setDate] = useState<string | null>(today);
    const [note, setNote] = useState("");
    const backward = statusIndex(to) < statusIndex(from);
    const blocked = to === "delivered" && !backward && (!delivery.hasCharges || delivery.owing.length > 0);
    const skipped = backward ? [] : STATUS_ORDER.slice(STATUS_ORDER.indexOf(from) + 1, STATUS_ORDER.indexOf(to));
    const move = useAction(changeStatusAction, {
        success: t("statusSteps.moved", { status: t(`status.${to}`) }),
        onSuccess: () => {
            onClose();
            if (!backward && statusIndex(from) < statusIndex("exited") && statusIndex(to) >= statusIndex("exited") && !delivery.hasCharges) onExited();
        },
    });
    const err = move.fieldErrors;

    return (
        <AppDialog
            isOpen
            onOpenChange={(o) => !o && onClose()}
            size="sm"
            isDismissable={!move.pending}
            title={blocked ? t("statusSteps.blockedTitle") : backward ? t("statusSteps.backTitle", { status: t(`status.${to}`) }) : t("statusSteps.moveTitle", { status: t(`status.${to}`) })}
            description={
                blocked ? t("statusSteps.blockedDesc") : backward ? undefined : t("statusSteps.moveDesc")
            }
            footer={
                <>
                    <Button size="lg" color="secondary" onClick={onClose} isDisabled={move.pending}>
                        {blocked ? t("statusSteps.ok") : t("action.cancel")}
                    </Button>
                    {blocked && !delivery.hasCharges && (
                        <Button size="lg" iconLeading={Receipt} onClick={onAddCharges}>
                            {t("statusSteps.enterCharges")}
                        </Button>
                    )}
                    {!blocked && (
                    <Button
                        size="lg"
                        color={backward ? "primary-destructive" : "primary"}
                        isLoading={move.pending}
                        showTextWhileLoading
                        onClick={() => move.run(containerId, { to: to as "on_the_way" | "exited" | "delivered", date: date ?? "", note })}
                    >
                        {backward ? t("statusSteps.confirmBack") : t("statusSteps.confirmMove")}
                    </Button>
                    )}
                </>
            }
        >
            {blocked ? (
                <ul className="flex flex-col gap-2">
                    {!delivery.hasCharges && (
                        <li className="flex gap-3 rounded-2xl bg-error-primary p-4 text-md text-error-primary ring-1 ring-utility-red-200 ring-inset">
                            <XCircle className="size-5 shrink-0" aria-hidden="true" />
                            {t("statusSteps.noChargesYet")}
                        </li>
                    )}
                    {delivery.owing.map((o) => (
                        <li key={o.name} className="flex gap-3 rounded-2xl bg-error-primary p-4 text-md text-error-primary ring-1 ring-utility-red-200 ring-inset">
                            <XCircle className="size-5 shrink-0" aria-hidden="true" />
                            <span>
                                {t("statusSteps.owing", { name: o.name, amount: o.text })}
                            </span>
                        </li>
                    ))}
                </ul>
            ) : (
                <>
            {backward && (
                <div className="ring-warning-200 flex gap-3 rounded-lg bg-warning-primary p-3 text-sm text-warning-primary ring-1 ring-inset">
                    <AlertTriangle className="size-5 shrink-0" aria-hidden="true" />
                    <p>{t("statusSteps.backwardWarn")}</p>
                </div>
            )}
            {skipped.length > 0 && (
                <p className="rounded-lg bg-secondary p-3 text-sm text-secondary">
                    {t("statusSteps.skipped", { list: skipped.map((s) => t(`statusShort.${s}`)).join("، ") })}
                </p>
            )}
            <DateField
                label={t("statusSteps.date")}
                isRequired
                value={date}
                onChange={setDate}
                isInvalid={!!err.date}
                hint={err.date ?? (date === today ? t("statusSteps.today") : undefined)}
            />
            <TextArea
                label={backward ? t("statusSteps.backReason") : optionalLabel(t("statusSteps.note"))}
                isRequired={backward}
                rows={2}
                value={note}
                onChange={setNote}
                isInvalid={!!err.note}
                hint={err.note}
                placeholder={backward ? t("statusSteps.notePlaceholder") : undefined}
            />
                </>
            )}
        </AppDialog>
    );
}
