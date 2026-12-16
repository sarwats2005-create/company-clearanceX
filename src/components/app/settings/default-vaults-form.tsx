"use client";

import { useState } from "react";
import { type Option, SelectField } from "@/components/app/select-field";
import { Button } from "@/components/base/buttons/button";
import { setDefaultVaultsAction } from "@/features/settings/actions";
import { useAction } from "@/hooks/use-action";
import { t } from "@/lib/i18n";

/** Default vault per currency (PRD §8.10 item 4): what every money form picks first. */
export function DefaultVaultsForm({ initial, iqd, usd }: { initial: { IQD: string; USD: string }; iqd: Option[]; usd: Option[] }) {
    const [v, setV] = useState(initial);
    const save = useAction(setDefaultVaultsAction, { success: t("toast.saved") });
    const err = save.fieldErrors;

    return (
        <form
            className="surface flex max-w-2xl flex-col gap-5 p-5 md:p-6"
            onSubmit={(e) => {
                e.preventDefault();
                save.run(v);
            }}
        >
            <SelectField
                label={t("editor.vaults.iqdLabel")}
                items={iqd}
                value={v.IQD || null}
                onChange={(id) => setV((s) => ({ ...s, IQD: id }))}
                isInvalid={!!err.IQD}
                hint={err.IQD ?? t("editor.vaults.iqdHint")}
            />
            <SelectField
                label={t("editor.vaults.usdLabel")}
                items={usd}
                value={v.USD || null}
                onChange={(id) => setV((s) => ({ ...s, USD: id }))}
                isInvalid={!!err.USD}
                hint={err.USD ?? t("editor.vaults.usdHint")}
            />
            <div>
                <Button type="submit" size="lg" isLoading={save.pending}>
                    {t("action.save")}
                </Button>
            </div>
        </form>
    );
}
