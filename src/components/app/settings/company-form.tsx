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
        receiptNo: "ق-000001",
        receiptKind: "in",
        type: "receive_from_trader",
        title: "وصل قبض",
        date: todayISO(),
        description: "",
        amount: "1500000",
        currency: "IQD",
        words: "مليون وخمسمائة ألف دينار عراقي",
        lines: [
            ["استلمنا من", "التاجر أحمد كاظم"],
            ["إلى", "القاصة الرئيسية"],
            ["البيان", "دفعة عن الحاوية MSCU4829175"],
        ],
        company: {
            name: v.name || "اسم الشركة",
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
    const save = useAction(updateCompanyAction, { success: "تم الحفظ. الوصولات الجديدة والقديمة تظهر بهذه المعلومات" });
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
                <CardTitle icon={Building07} color="brand" title="بيانات الشركة" hint="تظهر في أعلى كل وصل وكشف حساب" />

                <div className="flex flex-col gap-3 rounded-2xl bg-secondary p-4 sm:flex-row sm:items-center">
                    <div className="flex size-24 shrink-0 items-center justify-center self-center rounded-full border-2 border-dashed border-primary bg-primary p-2">
                        {v.logo ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={v.logo} alt="شعار الشركة" className="size-full rounded-full object-contain" />
                        ) : (
                            <span className="text-center text-sm text-tertiary">بدون شعار</span>
                        )}
                    </div>
                    <div className="flex flex-1 flex-col gap-2">
                        <p className="text-md font-semibold text-primary">شعار الشركة</p>
                        <p className="text-sm text-tertiary">يظهر في وسط أعلى الوصل. يفضّل صورة مربعة بخلفية بيضاء أو شفافة.</p>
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
                                {v.logo ? "تغيير الشعار" : "رفع الشعار"}
                            </Button>
                            {v.logo && (
                                <Button size="md" color="tertiary-destructive" iconLeading={AnimatedDelete} onClick={() => setV((s) => ({ ...s, logo: null }))}>
                                    إزالة الشعار
                                </Button>
                            )}
                        </div>
                        {err.logo && <p className="text-sm text-error-primary">{err.logo}</p>}
                    </div>
                </div>

                <Input
                    label="اسم الشركة"
                    size="lg"
                    isRequired
                    value={v.name}
                    onChange={set("name")}
                    isInvalid={!!err.name}
                    hint={err.name ?? "بالعربي، يظهر على يمين الوصل"}
                />
                <Input
                    label="اسم الشركة بالإنجليزي (اختياري)"
                    size="lg"
                    value={v.nameEn}
                    onChange={set("nameEn")}
                    inputClassName="[direction:ltr] text-start"
                    placeholder="Al-Basra Clearance Co."
                    isInvalid={!!err.nameEn}
                    hint={err.nameEn ?? "يظهر على يسار الوصل، مثل أوراق الشركات العراقية"}
                />
                <Input label="الهاتف" size="lg" value={v.phone} onChange={set("phone")} inputClassName="[direction:ltr] text-end" placeholder="0770 000 0000" />
                <Input label="العنوان" size="lg" value={v.address} onChange={set("address")} placeholder="البصرة - العشار" />
                <TextArea label="نص أسفل الوصل" rows={3} value={v.receiptFooter} onChange={set("receiptFooter")} placeholder="مثال: شكراً لتعاملكم معنا" />
                <div>
                    <Button type="submit" size="lg" isLoading={save.pending}>
                        حفظ
                    </Button>
                </div>
            </form>

            <section aria-labelledby="preview-title" className="flex flex-col gap-4 surface p-4 md:p-6">
                <CardTitle id="preview-title" icon={Eye} color="gray" title="هكذا يظهر الوصل" hint="معاينة مباشرة. اضغط «حفظ» لتطبيقها على كل الوصولات" />
                <div className="overflow-hidden rounded-xl ring-1 ring-secondary">
                    <ReceiptDocument r={sample(v)} />
                </div>
            </section>
        </div>
    );
}
