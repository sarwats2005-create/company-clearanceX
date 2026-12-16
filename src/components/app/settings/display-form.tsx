"use client";

import { useState } from "react";
import { SegmentedControl } from "@/components/app/segmented-control";
import { setTextSizeAction } from "@/features/settings/actions";
import { useAction } from "@/hooks/use-action";
import { t } from "@/lib/i18n";
import type { TextSize } from "@/lib/text-size";

/** Text size per device (PRD US-27). Applies immediately. */
export function DisplayForm({ initial }: { initial: TextSize }) {
    const [size, setSize] = useState<TextSize>(initial);
    const save = useAction(setTextSizeAction, { success: t("editor.display.changed") });

    return (
        <div className="surface flex max-w-2xl flex-col gap-6 p-5 md:p-6">
            <SegmentedControl
                label={t("editor.display.label")}
                value={size}
                onChange={(v) => {
                    setSize(v);
                    document.documentElement.dataset.textSize = v;
                    save.run(v);
                }}
                options={[
                    { value: "sm", label: t("editor.display.normal") },
                    { value: "md", label: t("editor.display.large") },
                    { value: "lg", label: t("editor.display.xlarge") },
                ]}
            />
            <p className="text-md text-tertiary">{t("editor.display.note")}</p>
        </div>
    );
}
