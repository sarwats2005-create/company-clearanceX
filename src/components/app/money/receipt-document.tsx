import { CompanyLogo } from "@/components/app/company-logo";
import { DocumentStampProvider, StampControls, StampOverlay } from "@/components/app/document-stamp";
import type { ReceiptKind } from "@/db/schema";
import type { ReceiptView } from "@/features/money/queries";
import { formatDate, formatMoney } from "@/lib/format";
import { t } from "@/lib/i18n";
import { cx } from "@/utils/cx";

const TITLE_EN: Record<ReceiptKind, string> = { in: "Receipt Voucher", out: "Payment Voucher", exchange: "Exchange Voucher", transfer: "Transfer Voucher" };

/** A small boxed field of the title row: "رقم الوصل / No." above its value. */
function Box({ ar, en, children, className }: { ar: string; en: string; children: React.ReactNode; className?: string }) {
    return (
        <div className={cx("flex flex-col items-center justify-center gap-1 border-2 border-current bg-secondary/40 px-3 py-2 text-center", className)}>
            <span className="flex w-full items-baseline justify-between gap-2 text-xs font-semibold text-secondary">
                <span>{ar}</span>
                <span dir="ltr" className="font-medium tracking-wider uppercase">
                    {en}
                </span>
            </span>
            {children}
        </div>
    );
}

/**
 * The receipt as printed (PRD §6.5), redesigned 2026-12-05 to look like an Iraqi company's printed voucher book
 * (دفتر وصولات): a double ruled frame; a bilingual letterhead with the Arabic name on the right, the English name on the
 * left and the uploaded logo in the middle; a title band with the number (in red, like a printed book) and the date in
 * boxes; the details on dotted fill-in lines; the amount in a ruled box in figures and in words ("فقط … لا غير"); and
 * signature and stamp places. Used by the on-screen preview, the WhatsApp picture and /print/receipt/[id].
 */
export function ReceiptDocument({
    r,
    className,
    controlsClassName = "max-w-[40rem]",
    id,
}: {
    r: ReceiptView;
    className?: string;
    controlsClassName?: string;
    id?: string;
}) {
    const c = r.company;
    const titleEn = r.isCancellation ? "Cancellation Voucher" : TITLE_EN[r.receiptKind];
    const showContainer = r.containerNumber && !r.lines.some(([, v]) => v.includes(r.containerNumber!));
    return (
        <DocumentStampProvider docKey={`receipt:${r.id}`} defaultPosition={{ x: 50, y: 85 }}>
            <div className="flex w-full flex-col gap-3 print:block">
                <StampControls className={cx("w-full", controlsClassName)} />
                <article
                    id={id}
                    aria-label={`${r.title} ${r.receiptNo}`}
                    className={cx("receipt @container relative isolate overflow-hidden bg-white p-3 text-primary sm:p-4", className)}
                >
            {r.cancelledAt && (
                <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-10 flex [transform:rotate(-24deg)] items-center justify-center text-[7rem] leading-none font-black text-error-primary/20 select-none"
                >
                    {t("moneyUi.receiptDoc.cancelled")}
                </span>
            )}

            {/* The logo faintly behind the details, like the watermark of a printed voucher book. */}
            {c.logo && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                    src={c.logo}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-1/2 -z-10 size-64 -translate-x-1/2 -translate-y-1/3 object-contain opacity-[0.06] select-none"
                />
            )}

            {/* The double ruled frame of a printed voucher. */}
            <div className="flex flex-col border-[5px] border-double border-current">
                <header className="flex flex-col items-center gap-3 bg-secondary/30 px-4 pt-4 pb-3.5 text-center @lg:grid @lg:grid-cols-[1fr_auto_1fr] @lg:gap-5 @lg:px-6 @lg:text-start">
                    <div className="flex min-w-0 flex-col gap-1 @lg:text-start">
                        <p className="text-lg leading-tight font-extrabold tracking-tight @lg:text-xl">{c.name}</p>
                        {c.address && <p className="text-xs leading-snug text-secondary @lg:text-sm">{c.address}</p>}
                        {c.phone && (
                            <p className="text-xs text-secondary @lg:text-sm">
                                {t("moneyUi.receiptDoc.phone")} <bdi className="num">{c.phone}</bdi>
                            </p>
                        )}
                    </div>
                    <div className="order-first flex size-16 shrink-0 items-center justify-center rounded-full border-2 border-brand-solid bg-white p-1.5 shadow-xs @lg:order-none @lg:size-20">
                        <CompanyLogo logo={c.logo} name={c.name} className="size-full rounded-full" />
                    </div>
                    <div dir="ltr" className="flex min-w-0 flex-col gap-0.5 text-center @lg:gap-1 @lg:text-start">
                        {c.nameEn ? (
                            <p className="text-md leading-tight font-extrabold tracking-wide uppercase @lg:text-lg">{c.nameEn}</p>
                        ) : (
                            <p className="text-md leading-tight font-extrabold @lg:text-lg" dir="rtl">
                                {c.name}
                            </p>
                        )}
                        {c.phone && <p className="num text-xs text-secondary @lg:text-sm">Tel: {c.phone}</p>}
                        <p className="text-xs font-medium tracking-widest text-secondary @lg:text-sm">IRAQ</p>
                    </div>
                </header>

                {/* A thick and a thin rule under the letterhead, in the brand colour. */}
                <div aria-hidden="true" className="mx-4 flex flex-col gap-0.5 @lg:mx-6">
                    <span className="h-1 bg-brand-solid" />
                    <span className="h-px bg-brand-solid" />
                </div>

                <div className="grid grid-cols-2 items-stretch gap-2.5 px-4 pt-4 @lg:grid-cols-[1fr_auto_1fr] @lg:gap-4 @lg:px-6">
                    <Box ar={t("moneyUi.receiptDoc.receiptNo")} en="No.">
                        <bdi className="num text-lg font-black tracking-wide text-error-primary @lg:text-xl">{r.receiptNo}</bdi>
                    </Box>
                    <div className="order-first col-span-2 flex flex-col items-center justify-center border-2 border-brand-solid bg-brand-solid px-5 py-2 text-white shadow-xs @lg:order-none @lg:col-span-1 @lg:px-7">
                        <span className="text-lg leading-tight font-extrabold @lg:text-xl">{r.title}</span>
                        <span dir="ltr" className="text-xs font-semibold tracking-widest text-white/85 uppercase">
                            {titleEn}
                        </span>
                    </div>
                    <Box ar={t("moneyUi.receiptDoc.date")} en="Date">
                        <bdi className="num text-md font-bold @lg:text-lg">{formatDate(r.date)}</bdi>
                    </Box>
                </div>

                {/* The details on dotted fill-in lines, like the printed book. */}
                <dl className="flex flex-col gap-1 px-4 pt-4 @lg:px-6">
                    {r.lines.map(([label, value], i) => (
                        <div key={`${label}-${i}`} className="flex items-end gap-2.5 py-1.5">
                            <dt className="shrink-0 text-sm font-bold text-secondary @lg:text-md">{label}:</dt>
                            <dd className="min-w-0 flex-1 border-b-2 border-dotted border-current/45 pb-0.5 text-sm font-medium break-words @lg:text-md">
                                <bdi className="num">{value}</bdi>
                            </dd>
                        </div>
                    ))}
                    {showContainer && (
                        <div className="flex items-end gap-2.5 py-1.5">
                            <dt className="shrink-0 text-sm font-bold text-secondary @lg:text-md">{t("moneyUi.receiptDoc.container")}</dt>
                            <dd className="min-w-0 flex-1 border-b-2 border-dotted border-current/45 pb-0.5">
                                <bdi className="cn">{r.containerNumber}</bdi>
                            </dd>
                        </div>
                    )}
                </dl>

                {/* The amount: a ruled box in figures, then in words. */}
                <div className="mx-4 mt-5 border-2 border-brand-solid @lg:mx-6">
                    <div className="grid grid-cols-[auto_1fr]">
                        <span className="flex items-center border-e-2 border-brand-solid bg-brand-solid px-3.5 py-2.5 text-sm font-bold text-white @lg:px-4">
                            {t("moneyUi.receiptDoc.amount")}
                        </span>
                        <span className="flex flex-wrap items-baseline justify-between gap-x-3 bg-white px-3.5 py-2.5 @lg:px-4">
                            <bdi className="num text-display-xs leading-tight font-black">{formatMoney(r.amount, r.currency)}</bdi>
                            <span className="text-sm font-semibold text-secondary">{t(`currency.${r.currency}`)}</span>
                        </span>
                    </div>
                    <div className="grid grid-cols-[auto_1fr] border-t-2 border-brand-solid bg-secondary/35">
                        <span className="flex items-center border-e-2 border-brand-solid px-3.5 py-2 text-sm font-bold text-secondary @lg:px-4">
                            {t("moneyUi.receiptDoc.only")}
                        </span>
                        <span className="px-3.5 py-2 text-sm font-semibold @lg:px-4 @lg:text-md">
                            {r.words.endsWith(t("moneyUi.receiptDoc.noMore")) ? r.words : `${r.words} ${t("moneyUi.receiptDoc.noMore")}`}
                        </span>
                    </div>
                </div>

                {r.cancelledAt && (
                    <p className="border-error-primary mx-4 mt-3 border-2 px-3 py-2 text-sm font-bold text-error-primary @lg:mx-6">
                        {t("moneyUi.receiptDoc.cancelled")}{r.cancelReason ? t("moneyUi.receiptDoc.reasonPrefix", { reason: r.cancelReason }) : ""}
                        {r.cancelledBy?.receiptNo && (
                            <>
                                {t("moneyUi.receiptDoc.cancellationReceipt")}
                                <bdi className="num">{r.cancelledBy.receiptNo}</bdi>
                            </>
                        )}
                    </p>
                )}

                {/* Signatures and the company stamp (draggable StampOverlay sits in the center by default). */}
                <div className="grid grid-cols-3 items-end gap-3 px-4 pt-8 pb-4 text-center text-sm font-semibold @lg:gap-6 @lg:px-6">
                    <div className="flex flex-col gap-1">
                        <span className="h-10 border-b-2 border-current" />
                        <span>{t("moneyUi.receiptDoc.receivedBy")}</span>
                    </div>
                    <div className="h-16" aria-hidden="true" />
                    <div className="flex flex-col gap-1">
                        <span className="h-10 border-b-2 border-current" />
                        <span>{t("moneyUi.receiptDoc.deliveredBy")}</span>
                    </div>
                </div>

                <footer className="flex flex-col items-center gap-1 border-t-2 border-current bg-secondary px-4 py-2 text-center text-xs font-medium @lg:px-6">
                    {c.footer && <p>{c.footer}</p>}
                    <p className="text-tertiary">
                        {c.name}
                        {c.address ? ` · ${c.address}` : ""}
                    </p>
                </footer>
            </div>
            <StampOverlay />
        </article>
        </div>
        </DocumentStampProvider>
    );
}
