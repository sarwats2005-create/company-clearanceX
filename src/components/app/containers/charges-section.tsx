"use client";

import { useState } from "react";
import { AlertTriangle, ChevronDown, Receipt, Truck01 } from "@untitledui/icons";
import { AnimatedEdit } from "@/components/app/animated-icons";
import { AppDialog } from "@/components/app/app-dialog";
import { BalanceText } from "@/components/app/balance-text";
import { AddChargesButton, useChargesSheet } from "@/components/app/charges-sheet";
import { CardTitle } from "@/components/app/icon-tile";
import { Button } from "@/components/base/buttons/button";
import { Dropdown } from "@/components/base/dropdown/dropdown";
import { TextArea } from "@/components/base/textarea/textarea";
import type { Currency } from "@/db/schema";
import { cancelChargeAction, resplitChargesAction } from "@/features/charges/actions";
import type { ChargeSheetData, ContainerChargeRow, ContainerMoney } from "@/features/charges/queries";
import type { ResplitItem } from "@/features/charges/service";
import { useAction } from "@/hooks/use-action";
import { formatDate, formatMoney } from "@/lib/format";
import { t } from "@/lib/i18n";
import { cx } from "@/utils/cx";
import { EditChargeDialog } from "./edit-charge-dialog";

type PerCurrency = Record<Currency, string>;

function Amounts({ x, className }: { x: PerCurrency; className?: string }) {
    const parts = (["USD", "IQD"] as Currency[]).filter((c) => Number(x[c]) !== 0);
    if (!parts.length) return <span className={cx("text-quaternary", className)}>0</span>;
    return (
        <span className={cx("flex flex-col items-end gap-0.5", className)}>
            {parts.map((c) => (
                <bdi key={c} className="num whitespace-nowrap">
                    {formatMoney(x[c], c)}
                </bdi>
            ))}
        </span>
    );
}

const partsText = (parts: { traderName: string; amount: string }[], currency: Currency) =>
    parts.map((p) => `${p.traderName} ${formatMoney(p.amount, currency)}`).join(" · ");

function splitLabel(c: ContainerChargeRow) {
    if (c.splitMode === "manual") return t("chargesSection.split.manual");
    if (c.splitMode === "single_trader")
        return t("chargesSection.split.single", { name: c.allocations[0]?.traderName ?? t("chargesSection.split.singleFallback") });
    return t("chargesSection.split.byShare");
}

/** The charges block of the container page (PRD §8.6): list, cancel / cancel-and-replace, money summary. */
export function ChargesSection({
    charges,
    money,
    isShared,
    canEdit,
    expensesOpen = true,
    sheet = null,
}: {
    charges: ContainerChargeRow[];
    money: ContainerMoney;
    isShared: boolean;
    canEdit: boolean;
    /** Expenses open when the container reaches Umm Qasr (owner, 2026-12-05). */
    expensesOpen?: boolean;
    /** Types, companies and vaults, for «تعديل». */
    sheet?: ChargeSheetData | null;
}) {
    const [editing, setEditing] = useState<ContainerChargeRow | null>(null);
    // An edited expense's old version is history only (owner, 2026-12-05).
    const active = charges.filter((c) => !c.cancelledAt && !c.supersededBy);
    const cancelled = charges.filter((c) => c.cancelledAt);
    const [showCancelled, setShowCancelled] = useState(false);
    const [cancel, setCancel] = useState<{ charge: ContainerChargeRow; replace: boolean } | null>(null);

    return (
        <section id="charges" aria-labelledby="charges-title" className="flex scroll-mt-6 flex-col gap-4 surface p-5 md:p-6">
            <CardTitle
                id="charges-title"
                icon={Receipt}
                color="pink"
                title={t("chargesSection.title")}
                actions={
                    canEdit && expensesOpen && active.length > 0 ? (
                        <AddChargesButton size="md" color="secondary" className="max-lg:hidden">
                            {t("chargesSection.addMore")}
                        </AddChargesButton>
                    ) : undefined
                }
            />
            {!expensesOpen && (
                <p className="flex items-center gap-2 rounded-2xl bg-utility-indigo-50 px-4 py-3 text-md text-utility-indigo-700">
                    <Truck01 className="size-5 shrink-0" aria-hidden="true" />
                    {t("chargesSection.notOpen")}
                </p>
            )}

            {active.length === 0 ? (
                <p className="rounded-2xl bg-secondary px-4 py-6 text-center text-md text-tertiary">{t("chargesSection.empty")}</p>
            ) : (
                <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-10">
                    <ul className="flex flex-col divide-y divide-secondary">
                        {active.map((c) => (
                            <ChargeItem
                                key={c.id}
                                charge={c}
                                isShared={isShared}
                                onCancel={canEdit ? (replace) => setCancel({ charge: c, replace }) : undefined}
                                onEdit={canEdit && sheet && expensesOpen ? () => setEditing(c) : undefined}
                            />
                        ))}
                    </ul>
                    <MoneySummary money={money} isShared={isShared} />
                </div>
            )}

            {cancelled.length > 0 && (
                <div className="flex flex-col gap-2">
                    <button
                        type="button"
                        aria-expanded={showCancelled}
                        onClick={() => setShowCancelled((v) => !v)}
                        className="inline-flex cursor-pointer items-center gap-1 self-start rounded-md text-sm text-tertiary outline-focus-ring hover:text-secondary focus-visible:outline-2"
                    >
                        <ChevronDown className={cx("size-4 transition-transform duration-150 ease-smooth", showCancelled && "rotate-180")} aria-hidden="true" />
                        <span>
                            {t("chargesSection.cancelledToggle", { count: cancelled.length })}
                        </span>
                    </button>
                    {showCancelled && (
                        <ul className="flex flex-col divide-y divide-secondary border-y border-secondary">
                            {cancelled.map((c) => (
                                <ChargeItem key={c.id} charge={c} isShared={isShared} />
                            ))}
                        </ul>
                    )}
                </div>
            )}

            {editing && sheet && <EditChargeDialog charge={editing} sheet={sheet} onClose={() => setEditing(null)} />}
            {cancel && <CancelChargeDialog charge={cancel.charge} replace={cancel.replace} onClose={() => setCancel(null)} />}
        </section>
    );
}

function ChargeItem({
    charge: c,
    isShared,
    onCancel,
    onEdit,
}: {
    charge: ContainerChargeRow;
    isShared: boolean;
    onCancel?: (replace: boolean) => void;
    onEdit?: () => void;
}) {
    const off = !!c.cancelledAt;
    return (
        <li className={cx("flex items-start gap-3 py-4", off && "text-tertiary")}>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex items-baseline justify-between gap-3">
                    <p className={cx("text-md", off ? "text-tertiary" : "text-primary")}>
                        {c.chargeTypeName}
                        {c.isFee && !off && <span className="ms-2 rounded-full bg-success-primary px-2 py-0.5 text-xs text-success-primary">{t("chargesSection.feeBadge")}</span>}
                        {off && <span className="ms-2 rounded-full bg-secondary px-2 py-0.5 text-xs text-tertiary ring-1 ring-secondary ring-inset">{t("chargesSection.cancelledBadge")}</span>}
                    </p>
                    <bdi className={cx("num shrink-0 text-md", off ? "text-quaternary line-through" : "text-primary")}>{formatMoney(c.amount, c.currency)}</bdi>
                </div>
                <p className="text-sm text-tertiary">
                    {c.payerLabel}
                    {" · "}
                    <bdi className="num">{formatDate(c.entryDate)}</bdi>
                    {c.receiptNo && (
                        <>
                            {" · "}
                            {t("chargesSection.receiptPrefix")} <bdi className="num">{c.receiptNo}</bdi>
                        </>
                    )}
                </p>
                {isShared && c.allocations.length > 0 && (
                    <p className="text-sm text-tertiary">
                        <span className="text-secondary">{splitLabel(c)}:</span> {partsText(c.allocations, c.currency)}
                    </p>
                )}
                {c.note && <p className="text-sm text-secondary">{c.note}</p>}
                {off && c.cancelReason && <p className="text-sm text-tertiary">{t("chargesSection.cancelReason", { reason: c.cancelReason })}</p>}
            </div>
            {onEdit && (
                <Button size="sm" color="secondary" iconLeading={AnimatedEdit} onClick={onEdit} className="shrink-0">
                    {t("chargesSection.edit")}
                </Button>
            )}
            {onCancel && (
                <Dropdown.Root>
                    <Dropdown.DotsButton aria-label={t("chargesSection.options", { name: c.chargeTypeName })} className="-me-1 size-10 shrink-0 rounded-lg" />
                    <Dropdown.Popover className="w-64">
                        <Dropdown.Menu onAction={(key) => onCancel(key === "replace")}>
                            <Dropdown.Item id="cancel" label={t("chargesSection.cancelCharge")} />
                        </Dropdown.Menu>
                    </Dropdown.Popover>
                </Dropdown.Root>
            )}
        </li>
    );
}

function CancelChargeDialog({ charge: c, replace, onClose }: { charge: ContainerChargeRow; replace: boolean; onClose: () => void }) {
    const sheet = useChargesSheet();
    const [reason, setReason] = useState(replace ? t("chargesSection.defaultReason") : "");
    const run = useAction(cancelChargeAction, {
        success: replace ? t("chargesSection.cancelSuccessReplace") : t("chargesSection.cancelSuccess"),
        onSuccess: () => {
            onClose();
            if (!replace) return;
            const single = c.splitMode === "single_trader" ? c.allocations[0]?.traderId : null;
            sheet.open({
                chargeTypeId: c.chargeTypeId,
                row: {
                    amount: c.amount.replace(/\.00$/, ""),
                    currency: c.currency,
                    paidByPartyId: c.isFee ? null : c.paidByPartyId,
                    vaultId: c.paidFromVaultId,
                    splitMode: c.splitMode,
                    splitTraderId: single ?? null,
                    manual: c.splitMode === "manual" ? Object.fromEntries(c.allocations.map((a) => [a.traderId, a.amount.replace(/\.00$/, "")])) : {},
                    note: c.note ?? "",
                },
            });
        },
    });
    const who = c.isFee
        ? t("chargesSection.whoFee")
        : c.paidFromVaultId
          ? t("chargesSection.whoVault")
          : t("chargesSection.whoParty", { payer: c.payerLabel });
    return (
        <AppDialog
            isOpen
            onOpenChange={(o) => !o && !run.pending && onClose()}
            isDismissable={!run.pending}
            size="sm"
            title={t("chargesSection.cancelTitle", { name: c.chargeTypeName, amount: formatMoney(c.amount, c.currency) })}
            description={t("chargesSection.cancelDesc", { who }) + (replace ? t("chargesSection.cancelDescReplace") : "")}
            footer={
                <>
                    <Button size="lg" color="secondary" onClick={onClose} isDisabled={run.pending}>
                        {t("chargesSection.back")}
                    </Button>
                    <Button
                        size="lg"
                        color="primary-destructive"
                        isLoading={run.pending}
                        showTextWhileLoading
                        onClick={() => run.run({ chargeId: c.id, reason })}
                    >
                        {replace ? t("chargesSection.cancelAndFix") : t("chargesSection.cancelCharge")}
                    </Button>
                </>
            }
        >
            <TextArea
                label={t("chargesSection.reasonLabel")}
                isRequired
                rows={2}
                value={reason}
                onChange={setReason}
                isInvalid={!!run.fieldErrors.reason}
                hint={run.fieldErrors.reason}
                placeholder={t("chargesSection.reasonPlaceholder")}
            />
        </AppDialog>
    );
}

function Line({ label, children, strong }: { label: string; children: React.ReactNode; strong?: boolean }) {
    return (
        <div className={cx("flex items-baseline justify-between gap-4 py-2.5", strong && "font-semibold text-primary")}>
            <dt className={cx("text-sm", strong ? "text-primary" : "text-tertiary")}>{label}</dt>
            <dd className={cx("text-md", strong ? "text-primary" : "text-secondary")}>{children}</dd>
        </div>
    );
}

/** PRD §5.4a: what this container costs, our fee, what we owe each party, and each trader's part and overall balance. */
function MoneySummary({ money, isShared }: { money: ContainerMoney; isShared: boolean }) {
    return (
        <aside aria-labelledby="money-title" className="flex flex-col gap-5 rounded-2xl bg-secondary p-4 lg:p-5">
            <div className="flex flex-col">
                <h3 id="money-title" className="text-md font-semibold text-secondary">
                    {t("chargesSection.summaryTitle")}
                </h3>
                <dl className="flex flex-col divide-y divide-secondary">
                    <Line label={t("chargesSection.costs")}>
                        <Amounts x={money.costs} />
                    </Line>
                    <Line label={t("chargesSection.fees")}>
                        <Amounts x={money.fees} />
                    </Line>
                    <Line label={isShared ? t("chargesSection.totalShared") : t("chargesSection.totalSingle")} strong>
                        <Amounts x={money.total} />
                    </Line>
                </dl>
            </div>

            {money.owedToParties.length > 0 && (
                <div className="flex flex-col">
                    <h3 className="text-sm text-tertiary">{t("chargesSection.owedTitle")}</h3>
                    <dl className="flex flex-col divide-y divide-secondary">
                        {money.owedToParties.map((p) => (
                            <Line key={p.partyId} label={p.name}>
                                <Amounts x={p.amounts} />
                            </Line>
                        ))}
                    </dl>
                </div>
            )}

            <div className="flex flex-col gap-1">
                <h3 className="text-sm text-tertiary">{isShared ? t("chargesSection.traders") : t("chargesSection.traderBalance")}</h3>
                <ul className="flex flex-col divide-y divide-secondary">
                    {money.traders.map((tr) => (
                        <li key={tr.traderId} className="flex flex-col gap-1 py-2.5">
                            <div className="flex items-baseline justify-between gap-3">
                                <a
                                    href={`/accounts/traders/${tr.traderId}`}
                                    className="rounded-md text-md text-primary underline-offset-2 outline-focus-ring hover:underline focus-visible:outline-2"
                                >
                                    {tr.name}
                                </a>
                                {isShared && <Amounts x={tr.part} className="text-sm text-secondary" />}
                            </div>
                            <p className="flex items-baseline justify-between gap-3 text-sm">
                                <span className="text-tertiary">{t("chargesSection.overallBalance")}</span>
                                <BalanceText amounts={tr.balance} />
                            </p>
                        </li>
                    ))}
                </ul>
                <p className="text-xs text-quaternary">{t("chargesSection.note")}</p>
            </div>
        </aside>
    );
}

/** Shares changed after charges were saved (PRD §5.3): list old → new parts, then cancel and re-post them. */
export function ResplitAlert({ containerId, items }: { containerId: string; items: ResplitItem[] }) {
    const [open, setOpen] = useState(false);
    const run = useAction(resplitChargesAction, { success: t("chargesSection.resplitSuccess"), onSuccess: () => setOpen(false) });
    if (!items.length) return null;
    return (
        <>
            <div
                className="ring-warning-200 flex flex-col gap-3 rounded-xl bg-warning-primary p-4 ring-1 ring-inset sm:flex-row sm:items-center sm:justify-between"
                role="status"
            >
                <div className="flex gap-3 text-warning-primary">
                    <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
                    <div className="flex flex-col gap-0.5">
                        <p className="text-md font-semibold">{t("chargesSection.resplitTitle")}</p>
                        <p className="text-sm">{t("chargesSection.resplitHint")}</p>
                    </div>
                </div>
                <Button size="md" color="secondary" onClick={() => setOpen(true)} className="shrink-0">
                    {t("chargesSection.resplitButton")}
                </Button>
            </div>
            <AppDialog
                isOpen={open}
                onOpenChange={(o) => !run.pending && setOpen(o)}
                isDismissable={!run.pending}
                size="md"
                title={t("chargesSection.resplitDialogTitle")}
                description={t("chargesSection.resplitDesc")}
                footer={
                    <>
                        <Button size="lg" color="secondary" onClick={() => setOpen(false)} isDisabled={run.pending}>
                            {t("chargesSection.back")}
                        </Button>
                        <Button size="lg" isLoading={run.pending} showTextWhileLoading onClick={() => run.run(containerId)}>
                            {t("chargesSection.resplitConfirm")}
                        </Button>
                    </>
                }
            >
                <ul className="flex flex-col divide-y divide-secondary border-y border-secondary">
                    {items.map((it) => (
                        <li key={it.chargeId} className="flex flex-col gap-1 py-3 text-sm">
                            <p className="flex items-baseline justify-between gap-3 text-md text-primary">
                                {it.chargeTypeName}
                                <bdi className="num">{formatMoney(it.amount, it.currency)}</bdi>
                            </p>
                            <p className="text-tertiary">
                                {t("chargesSection.before")}{" "}
                                <span className="line-through">
                                    {partsText(
                                        it.before.filter((a) => Number(a.amount) > 0),
                                        it.currency,
                                    )}
                                </span>
                            </p>
                            <p className="text-secondary">{t("chargesSection.after", { parts: partsText(it.after, it.currency) })}</p>
                        </li>
                    ))}
                </ul>
            </AppDialog>
        </>
    );
}
