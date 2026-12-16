"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Receipt, Star01 } from "@untitledui/icons";
import { AnimatedEdit, AnimatedPlus } from "@/components/app/animated-icons";
import { Button as AriaButton } from "react-aria-components";
import { AppDialog } from "@/components/app/app-dialog";
import { IconButton } from "@/components/app/icon-button";
import { IconTile } from "@/components/app/icon-tile";
import { SegmentedControl } from "@/components/app/segmented-control";
import { SelectField } from "@/components/app/select-field";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Toggle } from "@/components/base/toggle/toggle";
import type { Currency } from "@/db/schema";
import { moveItemAction, saveChargeTypeAction, setChargeTypeDefaultLineAction, setItemActiveAction } from "@/features/settings/actions";
import { useAction } from "@/hooks/use-action";
import { formatMoney } from "@/lib/format";
import { t } from "@/lib/i18n";
import { cx } from "@/utils/cx";

interface ChargeType {
    id: string;
    name: string;
    defaultCurrency: Currency;
    defaultPartyId: string | null;
    isFee: boolean;
    isActive: boolean;
    /** Already on the expenses page when it opens. */
    isDefaultLine: boolean;
    /** Can be entered while the container is on the way (sea freight). */
    beforeArrival: boolean;
    defaults: Record<string, string>;
}

type Draft = Omit<ChargeType, "id"> & { id?: string };

export function ChargeTypesEditor({
    types,
    parties,
    sizes,
}: {
    types: ChargeType[];
    parties: { id: string; name: string }[];
    sizes: { id: string; label: string }[];
}) {
    const [draft, setDraft] = useState<Draft | null>(null);
    const save = useAction(saveChargeTypeAction, { success: t("toast.saved"), onSuccess: () => setDraft(null) });
    const move = useAction(moveItemAction);
    const activate = useAction(setItemActiveAction, { success: t("toast.saved") });
    const pin = useAction(setChargeTypeDefaultLineAction, { success: t("toast.saved") });
    const partyName = (id: string | null) => parties.find((p) => p.id === id)?.name;
    const err = save.fieldErrors;

    const open = (t?: ChargeType) =>
        setDraft(
            t
                ? {
                      ...t,
                      defaults: Object.fromEntries(
                          sizes.map((s) => [s.id, t.defaults[s.id] ? formatMoney(t.defaults[s.id], t.defaultCurrency, { symbol: false }) : ""]),
                      ),
                  }
                : {
                      name: "",
                      defaultCurrency: "USD",
                      defaultPartyId: parties[0]?.id ?? null,
                      isFee: false,
                      isActive: true,
                      isDefaultLine: false,
                      beforeArrival: false,
                      defaults: {},
                  },
        );

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-4 surface p-4 sm:flex-row sm:items-center sm:justify-between md:p-5">
                <p className="flex items-start gap-2 text-md text-secondary">
                    <Star01 className="mt-1 size-5 shrink-0 fill-current text-utility-yellow-500" aria-hidden="true" />
                    {t("editor.chargeTypes.intro")}
                </p>
                <Button size="lg" iconLeading={AnimatedPlus} onClick={() => open()} className="shrink-0">
                    {t("editor.chargeTypes.newType")}
                </Button>
            </div>
            <ul className="flex flex-col divide-y divide-secondary surface px-3 md:px-4">
                {types.map((type, i) => (
                    <li key={type.id} className="flex min-h-18 flex-wrap items-center gap-2 py-3">
                        <IconTile icon={Receipt} color={type.isFee ? "green" : "pink"} size="md" className={cx(!type.isActive && "opacity-60")} />
                        <div className={cx("flex min-w-0 flex-1 flex-col gap-0.5 ps-1", !type.isActive && "opacity-60")}>
                            <span className="flex flex-wrap items-center gap-2 text-md text-primary">
                                {type.name}
                                {type.isFee && (
                                    <Badge size="sm" color="success">
                                        {t("editor.chargeTypes.feeBadge")}
                                    </Badge>
                                )}
                                {!type.isActive && (
                                    <Badge size="sm" color="gray">
                                        {t("editor.common.inactive")}
                                    </Badge>
                                )}
                            </span>
                            <span className="text-sm text-tertiary">
                                {type.defaultCurrency === "USD" ? t("editor.chargeTypes.usd") : t("editor.chargeTypes.iqd")} ·{" "}
                                {type.isFee ? t("editor.chargeTypes.companyProfit") : (partyName(type.defaultPartyId) ?? t("editor.chargeTypes.noDefaultParty"))}
                            </span>
                        </div>
                        <AriaButton
                            onPress={() => pin.run({ id: type.id, isDefaultLine: !type.isDefaultLine })}
                            isDisabled={pin.pending}
                            aria-pressed={type.isDefaultLine}
                            aria-label={type.isDefaultLine ? t("editor.chargeTypes.pinnedOff", { name: type.name }) : t("editor.chargeTypes.pinOn", { name: type.name })}
                            className={({ isFocusVisible }) =>
                                cx(
                                    "inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm font-semibold ring-1 transition-colors duration-150 ring-inset disabled:opacity-60",
                                    type.isDefaultLine
                                        ? "bg-utility-yellow-50 text-utility-yellow-700 ring-utility-yellow-200"
                                        : "text-tertiary ring-secondary hover:bg-primary_hover",
                                    isFocusVisible && "outline-2 outline-offset-2 outline-focus-ring",
                                )
                            }
                        >
                            <Star01 className={cx("size-5", type.isDefaultLine && "fill-current")} aria-hidden="true" />
                            {type.isDefaultLine ? t("editor.chargeTypes.default") : t("editor.chargeTypes.normal")}
                        </AriaButton>
                        <IconButton
                            icon={ArrowUp}
                            label={t("editor.common.moveUp")}
                            isDisabled={i === 0 || move.pending}
                            onPress={() => move.run("charge_types", type.id, "up")}
                        />
                        <IconButton
                            icon={ArrowDown}
                            label={t("editor.common.moveDown")}
                            isDisabled={i === types.length - 1 || move.pending}
                            onPress={() => move.run("charge_types", type.id, "down")}
                        />
                        <IconButton icon={AnimatedEdit} label={t("editor.common.edit")} onPress={() => open(type)} />
                        <Toggle
                            size="md"
                            aria-label={type.isActive ? t("editor.common.stop") : t("editor.common.activate")}
                            isSelected={type.isActive}
                            onChange={(v) => activate.run("charge_types", type.id, v)}
                            className="ms-2"
                        />
                    </li>
                ))}
            </ul>

            <AppDialog
                isOpen={!!draft}
                onOpenChange={(o) => !o && setDraft(null)}
                title={draft?.id ? t("editor.chargeTypes.editTitle") : t("editor.chargeTypes.newTitle")}
                footer={
                    <>
                        <Button color="secondary" size="lg" onClick={() => setDraft(null)}>
                            {t("action.cancel")}
                        </Button>
                        <Button size="lg" isLoading={save.pending} onClick={() => draft && save.run(draft)}>
                            {t("action.save")}
                        </Button>
                    </>
                }
            >
                {draft && (
                    <>
                        <Input
                            label={t("editor.common.name")}
                            size="lg"
                            isRequired
                            autoFocus
                            value={draft.name}
                            onChange={(v) => setDraft({ ...draft, name: v })}
                            isInvalid={!!err.name}
                            hint={err.name}
                        />
                        <SegmentedControl
                            label={t("editor.chargeTypes.currencyLabel")}
                            value={draft.defaultCurrency}
                            onChange={(v) => setDraft({ ...draft, defaultCurrency: v })}
                            options={[
                                { value: "USD", label: t("editor.chargeTypes.usdOption") },
                                { value: "IQD", label: t("editor.chargeTypes.iqdOption") },
                            ]}
                        />
                        <Toggle
                            size="md"
                            label={t("editor.chargeTypes.feeToggle")}
                            hint={t("editor.chargeTypes.feeToggleHint")}
                            isSelected={draft.isFee}
                            onChange={(v) => setDraft({ ...draft, isFee: v })}
                        />
                        <Toggle
                            size="md"
                            label={t("editor.chargeTypes.defaultToggle")}
                            hint={t("editor.chargeTypes.defaultToggleHint")}
                            isSelected={draft.isDefaultLine}
                            onChange={(v) => setDraft({ ...draft, isDefaultLine: v })}
                        />
                        {!draft.isFee && (
                            <SelectField
                                label={t("editor.chargeTypes.payerLabel")}
                                items={parties.map((p) => ({ id: p.id, label: p.name }))}
                                value={draft.defaultPartyId}
                                onChange={(v) => setDraft({ ...draft, defaultPartyId: v })}
                            />
                        )}
                        <fieldset className="flex flex-col gap-3">
                            <legend className="mb-1 text-sm font-medium text-secondary">{t("editor.chargeTypes.amountsLegend")}</legend>
                            <div className="grid grid-cols-2 gap-3">
                                {sizes.map((s) => (
                                    <Input
                                        key={s.id}
                                        label={s.label}
                                        size="lg"
                                        inputMode="decimal"
                                        value={draft.defaults[s.id] ?? ""}
                                        onChange={(v) => setDraft({ ...draft, defaults: { ...draft.defaults, [s.id]: v } })}
                                        inputClassName="num [direction:ltr] text-end"
                                        isInvalid={!!err[`defaults.${s.id}`]}
                                        hint={err[`defaults.${s.id}`]}
                                    />
                                ))}
                            </div>
                        </fieldset>
                    </>
                )}
            </AppDialog>
        </div>
    );
}
