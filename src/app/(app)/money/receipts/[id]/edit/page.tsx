import { Edit05 } from "@untitledui/icons";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FormPageHeader } from "@/components/app/form-page-header";
import { MoneyForm } from "@/components/app/money/money-form";
import { db } from "@/db";
import { getEditPrefill, getMoneyFormOptions, topReasons } from "@/features/money/queries";
import { requireSession } from "@/lib/auth";
import { todayISO } from "@/lib/format";
import { isUuid } from "@/lib/ids";

export const metadata: Metadata = { title: "تعديل الوصل" };

/**
 * «تعديل الوصل» (owner, 2026-12-05): the receipt's own form, filled in. Saving keeps the receipt number, updates the vault
 * and the trader's or company's balance, and adds the change to the receipt's edit history.
 */
export default async function EditReceiptPage({ params }: { params: Promise<{ id: string }> }) {
    await requireSession();
    const { id } = await params;
    const p = isUuid(id) ? await getEditPrefill(db, id) : null;
    if (!p) notFound();
    const [options, reasons] = await Promise.all([getMoneyFormOptions(db), topReasons(db, p.kind)]);
    return (
        <>
            <FormPageHeader
                parent={{ href: `/money/receipts/${p.entryId}`, label: `الوصل ${p.receiptNo}` }}
                title={`تعديل الوصل ${p.receiptNo}`}
                description="غيّر ما تريد. يبقى رقم الوصل نفسه، وتتحدث القاصة والحسابات تلقائياً، ويُحفظ الأصل في سجل التعديلات."
                icon={Edit05}
                iconColor="blue"
            />
            <MoneyForm kind={p.kind} options={options} reasons={reasons} today={todayISO()} prefill={{}} initial={p.state} edit={{ entryId: p.entryId, receiptNo: p.receiptNo }} />
        </>
    );
}
