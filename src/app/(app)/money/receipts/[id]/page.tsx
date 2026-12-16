import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { FormPageHeader } from "@/components/app/form-page-header";
import { ReceiptActions } from "@/components/app/money/receipt-actions";
import { ReceiptDocument } from "@/components/app/money/receipt-document";
import { Button } from "@/components/base/buttons/button";
import { db } from "@/db";
import { currentVersionOf, getEditPrefill, getReceipt, getReceiptEdits } from "@/features/money/queries";
import { requireSession } from "@/lib/auth";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import { t } from "@/lib/i18n";
import { isUuid } from "@/lib/ids";
import { receiptShareText } from "@/lib/whatsapp";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
    const { id } = await params;
    const r = isUuid(id) ? await getReceipt(db, id) : null;
    return { title: r ? `${r.title} ${r.receiptNo}` : t("receiptsPage.whatReceipt") };
}

export default async function ReceiptPage({ params }: { params: Params }) {
    await requireSession();
    const { id } = await params;
    const r = isUuid(id) ? await getReceipt(db, id) : null;
    if (!r) {
        // An edited receipt's old version: open the current one (it kept the number).
        const current = isUuid(id) ? await currentVersionOf(db, id) : null;
        if (current) redirect(`/money/receipts/${current}`);
        notFound();
    }
    const [editable, edits] = await Promise.all([getEditPrefill(db, r.id), getReceiptEdits(db, r.receiptNo)]);

    const share = receiptShareText({
        company: r.company.name,
        title: r.title,
        receiptNo: r.receiptNo,
        date: r.date,
        lines: r.lines,
        amount: r.amount,
        currency: r.currency,
        words: r.words,
        cancelled: !!r.cancelledAt,
    });

    return (
        <div className="flex flex-col gap-6">
            <FormPageHeader
                parent={{ href: "/money/journal", label: t("journalPage.navTitle") }}
                title={`${r.title} ${r.receiptNo}`}
                crumb={r.receiptNo}
                description={r.description}
            />

            <ReceiptActions
                entryId={r.id}
                receiptNo={r.receiptNo}
                shareText={share}
                phone={r.phone}
                canCancel={!r.cancelledAt && !r.isCancellation}
                editHref={editable ? `/money/receipts/${r.id}/edit` : null}
            />

            {(r.cancelledAt || r.isCancellation || r.containerId) && (
                <div className="flex max-w-[40rem] flex-col gap-1 surface px-5 py-4 text-md">
                    {r.cancelledAt && (
                        <p className="text-error-primary">
                            {t("moneyUi.receiptDoc.cancelledLine", { date: formatDateTime(r.cancelledAt) })}
                            {r.cancelReason ? t("moneyUi.receiptDoc.reasonPrefix", { reason: r.cancelReason }) : ""}
                        </p>
                    )}
                    {r.cancelledBy && (
                        <Button size="md" color="link-color" className="self-start" href={`/money/receipts/${r.cancelledBy.id}`}>
                            {t("receiptsPage.cancelReceiptLink", { no: r.cancelledBy.receiptNo ?? "" })}
                        </Button>
                    )}
                    {r.reverses && (
                        <Button size="md" color="link-color" className="self-start" href={`/money/receipts/${r.reverses.id}`}>
                            {t("receiptsPage.cancelledReceiptLink", { no: r.reverses.receiptNo ?? "" })}
                        </Button>
                    )}
                    {r.containerId && (
                        <Button size="md" color="link-color" className="self-start" href={`/containers/${r.containerId}`}>
                            {t("receiptsPage.openContainer", { no: r.containerNumber ?? "" })}
                        </Button>
                    )}
                </div>
            )}

            {edits.length > 0 && (
                <section aria-labelledby="edits-title" className="flex max-w-[40rem] flex-col gap-3 surface px-5 py-4">
                    <h2 id="edits-title" className="text-md font-semibold text-primary">
                        {t("receiptsPage.receiptEditsTitle")}
                    </h2>
                    <ol className="flex flex-col divide-y divide-secondary">
                        {edits.map((e, i) => (
                            <li key={i} className="flex flex-col gap-1 py-2.5 text-sm">
                                <span className="text-tertiary">
                                    <bdi className="num">{formatDateTime(e.at)}</bdi>
                                    {e.by ? ` · ${e.by}` : ""}
                                </span>
                                <EditDiff label={t("receiptsPage.field.amount")} before={money(e.before)} after={money(e.after)} />
                                <EditDiff
                                    label={t("receiptsPage.field.date")}
                                    before={e.before.date ? formatDate(e.before.date) : ""}
                                    after={e.after.date ? formatDate(e.after.date) : ""}
                                />
                                <EditDiff label={t("receiptsPage.field.counterparty")} before={e.before.counterparty ?? ""} after={e.after.counterparty ?? ""} />
                                <EditDiff label={t("receiptsPage.field.note")} before={e.before.note ?? ""} after={e.after.note ?? ""} />
                            </li>
                        ))}
                    </ol>
                </section>
            )}

            <ReceiptDocument id="receipt-doc" r={r} className="w-full max-w-[40rem] rounded-2xl shadow-card ring-1 ring-secondary" />
        </div>
    );
}

const money = (x: { amount?: string; currency?: "IQD" | "USD" }) => (x.amount && x.currency ? formatMoney(x.amount, x.currency) : "");

/** One changed value: "المبلغ: 2,050,000 د.ع ← 2,750,000 د.ع" (unchanged values are left out). */
function EditDiff({ label, before, after }: { label: string; before: string; after: string }) {
    if (before === after) return null;
    return (
        <span className="text-secondary">
            {label}: <bdi className="text-tertiary line-through">{before || "—"}</bdi> ← <bdi className="font-semibold text-primary">{after || "—"}</bdi>
        </span>
    );
}
