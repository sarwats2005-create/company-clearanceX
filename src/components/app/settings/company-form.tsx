"use client";

import { useRef, useState } from "react";
import { Building07, Eye, Upload01 } from "@untitledui/icons";
import { AnimatedDelete } from "@/components/app/animated-icons";
import { CardTitle } from "@/components/app/icon-tile";
import { ReceiptDocument } from "@/components/app/money/receipt-document";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { TextArea } from "@/components/base/textarea/textarea";
import type { ReceiptView } from "@/features/money/queries";
import { updateCompanyAction } from "@/features/settings/actions";
import { useAction } from "@/hooks/use-action";
import { todayISO } from "@/lib/format";
import { t } from "@/lib/i18n";
import { imageToDataUrl } from "@/lib/image-to-data-url";

interface Values {
    name: string;
    nameEn: string;
    phone: string;
    address: string;
    receiptFooter: string;
    logo: string | null;
}

/** A sample receipt with the owner's own company details, so every change shows at once (owner, 2026-12-05). */
function sample(v: Values): ReceiptView {
    return {
        id: "preview",
        receiptNo: t("editor.company.sample.receiptNo"),
        receiptKind: "in",
        type: "receive_from_trader",
        title: t("editor.company.sample.title"),
        date: todayISO(),
        description: "",
        amount: "1500000",
        currency: "IQD",
        words: t("editor.company.sample.words"),
        lines: [
            [t("editor.company.sample.fromLabel"), t("editor.company.sample.fromValue")],
            [t("editor.company.sample.toLabel"), t("editor.company.sample.toValue")],
            [t("editor.company.sample.noteLabel"), t("editor.company.sample.noteValue")],
        ],
        company: {
            name: v.name || t("editor.company.sample.companyFallback"),
            nameEn: v.nameEn || null,
            logo: v.logo,
            phone: v.phone || null,
            address: v.address || null,
            footer: v.receiptFooter || null,
        },
        phone: null,
        containerId: null,
        containerNumber: null,
        isCancellation: false,
        reverses: null,
        cancelledAt: null,
        cancelReason: null,
        cancelledBy: null,
    } as ReceiptView;
}

/**
 * معلومات الشركة: name (Arabic and English), logo, phone, address and the receipt's footer, with a live receipt beside
 * the form. The logo uploaded here prints on every receipt, statement and container sheet automatically.
 */
export function CompanyForm({ initial }: { initial: Values }) {
    const [v, setV] = useState(initial);
    const [reading, setReading] = useState(false);
    const fileRef = useRef<HTMLInputElement>(null);
    const save = useAction(updateCompanyAction, { success: t("editor.company.saved") });
    const set = (k: Exclude<keyof Values, "logo">) => (value: string) => setV((s) => ({ ...s, [k]: value }));
    const err = save.fieldErrors;

    return (
        <div className="flex max-w-3xl flex-col gap-6">
            <form
                className="flex flex-col gap-5 surface p-5 md:p-6"
                onSubmit={(e) => {
                    e.preventDefault();
                    save.run(v);
                }}
            >
                <CardTitle icon={Building07} color="brand" title={t("editor.company.title")} hint={t("editor.company.hint")} />

                <div className="flex flex-col gap-3 rounded-2xl bg-secondary p-4 sm:flex-row sm:items-center">
                    <div className="flex size-24 shrink-0 items-center justify-center self-center rounded-full border-2 border-dashed border-primary bg-primary p-2">
                        {v.logo ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={v.logo} alt={t("editor.company.logoAlt")} className="size-full rounded-full object-contain" />
                        ) : (
                            <span className="text-center text-sm text-tertiary">{t("editor.company.noLogo")}</span>
                        )}
                    </div>
                    <div className="flex flex-1 flex-col gap-2">
                        <p className="text-md font-semibold text-primary">{t("editor.company.logoTitle")}</p>
                        <p className="text-sm text-tertiary">{t("editor.company.logoHint")}</p>
                        <input
                            ref={fileRef}
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            hidden
                            onChange={async (e) => {
                                const f = e.target.files?.[0];
                                e.target.value = "";
                                if (!f) return;
                                setReading(true);
                                try {
                                    const logo = await imageToDataUrl(f, 400);
                                    setV((s) => ({ ...s, logo }));
                                } finally {
                                    setReading(false);
                                }
                            }}
                        />
                        <div className="flex flex-wrap gap-2">
                            <Button size="md" color="secondary" iconLeading={Upload01} isLoading={reading} onClick={() => fileRef.current?.click()}>
                                {v.logo ? t("editor.company.changeLogo") : t("editor.company.uploadLogo")}
                            </Button>
                            {v.logo && (
                                <Button size="md" color="tertiary-destructive" iconLeading={AnimatedDelete} onClick={() => setV((s) => ({ ...s, logo: null }))}>
                                    {t("editor.company.removeLogo")}
                                </Button>
                            )}
                        </div>
                        {err.logo && <p className="text-sm text-error-primary">{err.logo}</p>}
                    </div>
                </div>

                <Input
                    label={t("editor.company.name")}
                    size="lg"
                    isRequired
                    value={v.name}
                    onChange={set("name")}
                    isInvalid={!!err.name}
                    hint={err.name ?? t("editor.company.nameHint")}
                />
                <Input
                    label={t("editor.company.nameEn")}
                    size="lg"
                    value={v.nameEn}
                    onChange={set("nameEn")}
                    inputClassName="[direction:ltr] text-start"
                    placeholder="Al-Basra Clearance Co."
                    isInvalid={!!err.nameEn}
                    hint={err.nameEn ?? t("editor.company.nameEnHint")}
                />
                <Input label={t("editor.common.phone")} size="lg" value={v.phone} onChange={set("phone")} inputClassName="[direction:ltr] text-end" placeholder="0770 000 0000" />
                <Input label={t("editor.company.address")} size="lg" value={v.address} onChange={set("address")} placeholder={t("editor.company.addressPlaceholder")} />
                <TextArea label={t("editor.company.footer")} rows={3} value={v.receiptFooter} onChange={set("receiptFooter")} placeholder={t("editor.company.footerPlaceholder")} />
                <div>
                    <Button type="submit" size="lg" isLoading={save.pending}>
                        {t("action.save")}
                    </Button>
                </div>
            </form>

            <section aria-labelledby="preview-title" className="flex flex-col gap-4 surface p-4 md:p-6">
                <CardTitle id="preview-title" icon={Eye} color="gray" title={t("editor.company.previewTitle")} hint={t("editor.company.previewHint")} />
                <div className="overflow-hidden rounded-xl ring-1 ring-secondary">
                    <ReceiptDocument r={sample(v)} />
                </div>
            </section>
        </div>
    );
}
