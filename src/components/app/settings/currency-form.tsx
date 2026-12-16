"use client";

import { useState } from "react";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { updateCurrencyAlertsAction } from "@/features/settings/actions";
import { useAction } from "@/hooks/use-action";
import { t } from "@/lib/i18n";

export function CurrencyForm({ initial, rateUpdated }: { initial: { defaultUsdIqdRate: string; arrivedWarningDays: string }; rateUpdated: string | null }) {
    const [v, setV] = useState(initial);
    const save = useAction(updateCurrencyAlertsAction, { success: t("toast.saved") });
    const err = save.fieldErrors;

    return (
        <form
            className="surface flex max-w-2xl flex-col gap-8 p-5 md:p-6"
            onSubmit={(e) => {
                e.preventDefault();
                save.run(v);
            }}
        >
            <div className="flex flex-col gap-5">
                <h3 className="text-md font-semibold text-primary">{t("editor.currency.rateHeading")}</h3>
                <Input
                    label={t("editor.currency.rateLabel")}
                    size="lg"
                    inputMode="decimal"
                    value={v.defaultUsdIqdRate}
                    onChange={(x) => setV((s) => ({ ...s, defaultUsdIqdRate: x }))}
                    isInvalid={!!err.defaultUsdIqdRate}
                    hint={err.defaultUsdIqdRate ?? `${t("editor.currency.rateHint")}${rateUpdated ? ` ${t("editor.currency.lastChange", { date: rateUpdated })}` : ""}`}
                    inputClassName="num [direction:ltr] text-end"
                />
            </div>
            <div className="flex flex-col gap-5 border-t border-secondary pt-6">
                <h3 className="text-md font-semibold text-primary">{t("editor.currency.alertsHeading")}</h3>
                <Input
                    label={t("editor.currency.warningLabel")}
                    size="lg"
                    inputMode="numeric"
                    value={v.arrivedWarningDays}
                    onChange={(x) => setV((s) => ({ ...s, arrivedWarningDays: x }))}
                    isInvalid={!!err.arrivedWarningDays}
                    hint={err.arrivedWarningDays}
                    inputClassName="num [direction:ltr] text-end"
                    className="max-w-xs"
                />
            </div>
            <div>
                <Button type="submit" size="lg" isLoading={save.pending}>
                    {t("action.save")}
                </Button>
            </div>
        </form>
    );
}
