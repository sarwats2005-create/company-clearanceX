"use client";

import { useState } from "react";
import { AlertTriangle } from "@untitledui/icons";
import { AppDialog } from "@/components/app/app-dialog";
import { optionalLabel } from "@/components/app/field-label";
import { SegmentedControl } from "@/components/app/segmented-control";
import { SelectField } from "@/components/app/select-field";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import type { Currency } from "@/db/schema";
import { editChargeAction } from "@/features/charges/actions";
import type { ChargeSheetData, ContainerChargeRow } from "@/features/charges/queries";
import { useAction } from "@/hooks/use-action";
import { formatMoney } from "@/lib/format";
import { t } from "@/lib/i18n";

const CURRENCIES = [
    { value: "IQD" as const, label: t("containersUi.editCharge.currency.IQD") },
    { value: "USD" as const, label: t("containersUi.editCharge.currency.USD") },
];

/**
 * «تعديل» on a container expense (owner, 2026-12-05): type, amount, currency, who paid, vault and note can all change.
 * Types already on the container are shown but can't be picked (each type once). Saving takes the old amounts back and
 * posts the new ones, so every balance follows; the old version stays in the container's history.
 */
export function EditChargeDialog({ charge, sheet, onClose }: { charge: ContainerChargeRow; sheet: ChargeSheetData; onClose: () => void }) {
    const self = sheet.parties.find((p) => p.isSelf);
    const [typeId, setTypeId] = useState(charge.chargeTypeId);
    const [amount, setAmount] = useState(formatMoney(charge.amount, charge.currency, { symbol: false }));
    const [currency, setCurrency] = useState<Currency>(charge.currency);
    const [payer, setPayer] = useState<string | null>(charge.paidByPartyId);
    const [vault, setVault] = useState<string | null>(charge.paidFromVaultId ?? sheet.defaultVaults[charge.currency] ?? null);
    const [note, setNote] = useState(charge.note ?? "");
    const [reason, setReason] = useState("");
    const type = sheet.chargeTypes.find((x) => x.id === typeId);
    const usedByOthers = new Set(sheet.usedTypeIds.filter((id) => id !== charge.chargeTypeId));
    const save = useAction(editChargeAction, { success: t("containersUi.editCharge.saved"), onSuccess: onClose });
    const err = save.fieldErrors;
    const vaultItems = sheet.vaults.filter((v) => v.allowedCurrencies.includes(currency)).map((v) => ({ id: v.id, label: v.name }));

    const run = (allowNegative: boolean) =>
        save.run({
            chargeId: charge.id,
            reason,
            allowNegative,
            row: {
                chargeTypeId: typeId,
                amount,
                currency,
                paidByPartyId: type?.isFee ? null : payer,
                vaultId: !type?.isFee && payer === self?.id ? vault : null,
                splitMode: charge.splitMode === "manual" ? "by_share" : charge.splitMode,
                splitTraderId: charge.splitMode === "single_trader" ? (charge.allocations[0]?.traderId ?? null) : null,
                note,
            },
        });
    const needsConfirm = !!err.allowNegative;

    return (
        <AppDialog
            isOpen
            onOpenChange={(o) => !o && onClose()}
            title={t("containersUi.editCharge.title", { name: charge.chargeTypeName })}
            description={t("containersUi.editCharge.desc")}
            footer={
                <>
                    <Button size="lg" color="secondary" onClick={onClose} isDisabled={save.pending}>
                        {t("action.cancel")}
                    </Button>
                    <Button size="lg" isLoading={save.pending} showTextWhileLoading onClick={() => run(needsConfirm)}>
                        {needsConfirm ? t("containersUi.editCharge.saveConfirm") : t("containersUi.editCharge.save")}
                    </Button>
                </>
            }
        >
            <SelectField
                label={t("containersUi.editCharge.typeLabel")}
                items={sheet.chargeTypes.map((x) => ({
                    id: x.id,
                    label: x.name,
                    supportingText: usedByOthers.has(x.id) ? t("containersUi.editCharge.used") : undefined,
                    isDisabled: usedByOthers.has(x.id),
                }))}
                value={typeId}
                onChange={setTypeId}
                isInvalid={!!err["rows.0.chargeTypeId"]}
                hint={err["rows.0.chargeTypeId"] ?? t("containersUi.editCharge.typeHint")}
            />
            <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
                <Input
                    label={t("containersUi.editCharge.amount")}
                    size="lg"
                    isRequired
                    inputMode="decimal"
                    inputClassName="num [direction:ltr] text-end"
                    value={amount}
                    onChange={setAmount}
                    isInvalid={!!err["rows.0.amount"]}
                    hint={err["rows.0.amount"]}
                />
                <SegmentedControl label={t("containersUi.editCharge.currencyLabel")} value={currency} onChange={setCurrency} options={CURRENCIES} />
            </div>
            {!type?.isFee && (
                <SelectField
                    label={t("containersUi.editCharge.payer")}
                    items={sheet.parties.map((p) => ({ id: p.id, label: p.name }))}
                    value={payer}
                    onChange={setPayer}
                    isInvalid={!!err["rows.0.paidByPartyId"]}
                    hint={err["rows.0.paidByPartyId"]}
                />
            )}
            {!type?.isFee && payer === self?.id && (
                <SelectField
                    label={t("containersUi.editCharge.vault")}
                    items={vaultItems}
                    value={vault}
                    onChange={setVault}
                    isInvalid={!!err["rows.0.vaultId"]}
                    hint={err["rows.0.vaultId"]}
                />
            )}
            <Input label={optionalLabel(t("containersUi.editCharge.note"))} size="lg" value={note} onChange={setNote} />
            <Input
                label={optionalLabel(t("containersUi.editCharge.reason"))}
                size="lg"
                value={reason}
                onChange={setReason}
                placeholder={t("containersUi.editCharge.reasonPlaceholder")}
                hint={t("containersUi.editCharge.reasonHint")}
            />
            {needsConfirm && (
                <div className="ring-warning-200 flex gap-3 rounded-lg bg-warning-primary p-3 text-sm text-warning-primary ring-1 ring-inset">
                    <AlertTriangle className="size-5 shrink-0" aria-hidden="true" />
                    <p>{err.allowNegative}</p>
                </div>
            )}
        </AppDialog>
    );
}
