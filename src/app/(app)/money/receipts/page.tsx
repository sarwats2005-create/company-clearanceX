import type { FC, SVGProps } from "react";
import { ArrowCircleDown, ArrowCircleUp, Building07, ClockRewind, CoinsSwap01, Edit05, Palette, Receipt, SlashCircle01 } from "@untitledui/icons";
import type { Metadata } from "next";
import Link from "next/link";
import { CardTitle, IconTile, type TileColor } from "@/components/app/icon-tile";
import { ActivityList } from "@/components/app/money/activity-list";
import { PageHeader } from "@/components/app/page-header";
import { ReceiptsEditor } from "@/components/app/settings/receipts-editor";
import { Button } from "@/components/base/buttons/button";
import { db } from "@/db";
import type { Currency } from "@/db/schema";
import { listEdits, listJournal, receiptTabTotals } from "@/features/money/queries";
import { listReceiptSequences } from "@/features/settings/queries";
import { requireSession } from "@/lib/auth";
import { formatDate, formatDateTime, formatMoney, formatNumber, todayISO } from "@/lib/format";
import { cx } from "@/utils/cx";

export const metadata: Metadata = { title: "الوصلات" };

const TABS = ["in", "out", "exchange", "cancelled", "edited", "history", "design"] as const;
type Tab = (typeof TABS)[number];

const TAB_META: Record<Tab, { label: string; hint: string; icon: FC<SVGProps<SVGSVGElement>>; color: TileColor }> = {
    in: { label: "سندات القبض", hint: "مال دخل القاصة", icon: ArrowCircleDown, color: "green" },
    out: { label: "سندات الصرف", hint: "مال خرج من القاصة", icon: ArrowCircleUp, color: "red" },
    exchange: { label: "التصريف", hint: "دينار ⇄ دولار", icon: CoinsSwap01, color: "indigo" },
    cancelled: { label: "الملغاة", hint: "مع وصولات الإلغاء", icon: SlashCircle01, color: "gray" },
    edited: { label: "المعدّلة", hint: "وصولات عُدّلت بعد حفظها", icon: Edit05, color: "blue" },
    history: { label: "سجل التعديلات", hint: "القيمة القديمة والجديدة", icon: ClockRewind, color: "orange" },
    design: { label: "تخصيص الوصل", hint: "الأرقام والشعار والنص", icon: Palette, color: "pink" },
};

function Totals({ total }: { total: Record<Currency, string> }) {
    const parts = (["IQD", "USD"] as Currency[]).filter((c) => Number(total[c]) !== 0);
    if (!parts.length) return null;
    return (
        <span className="flex flex-col">
            {parts.map((c) => (
                <bdi key={c} className="num self-start text-sm font-semibold text-secondary">
                    {formatMoney(total[c], c)}
                </bdi>
            ))}
        </span>
    );
}

const LABEL: Record<string, string> = { type: "النوع", amount: "المبلغ", date: "التاريخ", counterparty: "الطرف", payer: "من دفع", note: "البيان" };

/**
 * الوصلات (owner, 2026-12-05): one page for every receipt, by kind, each tab with its count and total; an «تعديل» button on
 * every receipt that can be edited (the vault updates by itself); the history of every edit; and the receipt's look
 * (numbers, logo, text) under «تخصيص الوصل».
 */
export default async function ReceiptsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    await requireSession();
    const sp = await searchParams;
    const tab: Tab = TABS.find((t) => t === sp.tab) ?? "in";
    const today = todayISO();
    const totals = await receiptTabTotals(db);
    const count: Record<Tab, number | null> = {
        in: totals.in.n,
        out: totals.out.n,
        exchange: totals.exchange.n,
        cancelled: totals.cancelled,
        edited: totals.edited,
        history: totals.history,
        design: null,
    };
    const list =
        tab === "in" || tab === "out" || tab === "exchange"
            ? await listJournal(db, { kind: tab, state: "live", page: 1 })
            : tab === "cancelled"
              ? await listJournal(db, { state: "cancelled", page: 1 })
              : tab === "edited"
                ? await listJournal(db, { state: "edited", page: 1 })
                : null;
    const edits = tab === "history" ? await listEdits(db) : [];
    const sequences = tab === "design" ? await listReceiptSequences() : [];

    return (
        <div className="flex flex-col gap-6">
            <PageHeader
                icon={Receipt}
                iconColor="teal"
                title="الوصلات"
                description="كل سندات القبض والصرف حسب النوع. عدّل أي وصل في أي وقت، وتتحدث القاصة تلقائياً."
                actions={
                    <Button size="lg" color="secondary" href="/money/journal" iconLeading={<ClockRewind data-icon aria-hidden="true" />}>
                        سجل المعاملات
                    </Button>
                }
            />

            <nav aria-label="أنواع الوصلات">
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
                    {TABS.map((t) => {
                        const m = TAB_META[t];
                        const active = t === tab;
                        const money = t === "in" || t === "out" || t === "exchange" ? totals[t].total : null;
                        return (
                            <li key={t} className="flex">
                                <Link
                                    href={`/money/receipts?tab=${t}`}
                                    aria-current={active ? "page" : undefined}
                                    className={cx(
                                        "flex w-full flex-col gap-2 surface p-3 outline-focus-ring transition-[box-shadow,transform] duration-150 ease-smooth hover:shadow-card-hover focus-visible:outline-2 active:scale-[0.98] md:p-4",
                                        active && "ring-2 ring-brand",
                                    )}
                                >
                                    <span className="flex items-center justify-between gap-2">
                                        <IconTile icon={m.icon} color={m.color} size="md" />
                                        {count[t] !== null && <span className="num text-xl font-bold text-primary">{formatNumber(count[t]!)}</span>}
                                    </span>
                                    <span className="text-md font-semibold text-primary">{m.label}</span>
                                    {money ? <Totals total={money} /> : <span className="text-sm text-tertiary">{m.hint}</span>}
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </nav>

            {list && (
                <section aria-labelledby="list-title" className="flex flex-col gap-4 surface p-4 md:p-6">
                    <CardTitle
                        id="list-title"
                        icon={TAB_META[tab].icon}
                        color={TAB_META[tab].color}
                        title={TAB_META[tab].label}
                        hint={
                            list.total > list.rows.length
                                ? `آخر ${formatNumber(list.rows.length)} من ${formatNumber(list.total)}. الباقي في سجل المعاملات`
                                : undefined
                        }
                    />
                    {list.rows.length ? (
                        <ActivityList rows={list.rows} today={today} editable />
                    ) : (
                        <p className="rounded-2xl bg-secondary py-10 text-center text-md text-tertiary">لا توجد وصولات هنا بعد.</p>
                    )}
                </section>
            )}

            {tab === "history" && (
                <section aria-labelledby="history-title" className="flex flex-col gap-4 surface p-4 md:p-6">
                    <CardTitle
                        id="history-title"
                        icon={ClockRewind}
                        color="orange"
                        title="سجل التعديلات"
                        hint="كل تعديل على وصل أو مصروف حاوية: القديم والجديد، من عدّله ومتى"
                    />
                    {edits.length ? (
                        <ol className="flex flex-col divide-y divide-secondary">
                            {edits.map((e, i) => (
                                <li key={i} className="flex flex-col gap-1.5 py-3">
                                    <span className="flex flex-wrap items-center gap-2 text-sm text-tertiary">
                                        <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-secondary">
                                            {e.what === "receipt" ? "وصل" : "مصروف حاوية"}
                                        </span>
                                        {typeof e.after.receiptNo === "string" && <bdi className="num font-semibold text-primary">{e.after.receiptNo}</bdi>}
                                        {typeof e.after.container === "string" && <bdi className="cn font-semibold text-primary">{e.after.container}</bdi>}
                                        <bdi className="num">{formatDateTime(e.at)}</bdi>
                                        {e.by && <span>· {e.by}</span>}
                                    </span>
                                    <span className="flex flex-col gap-0.5 text-sm">
                                        {Object.keys(LABEL).map((k) => {
                                            const b = show(k, e.before);
                                            const a = show(k, e.after);
                                            if (b === a) return null;
                                            return (
                                                <span key={k} className="text-secondary">
                                                    {LABEL[k]}: <bdi className="text-tertiary line-through">{b || "—"}</bdi> ←{" "}
                                                    <bdi className="font-semibold text-primary">{a || "—"}</bdi>
                                                </span>
                                            );
                                        })}
                                        {typeof e.after.reason === "string" && <span className="text-tertiary">السبب: {e.after.reason}</span>}
                                    </span>
                                    {e.what === "receipt" && e.recordId && (
                                        <Link
                                            href={`/money/receipts/${e.recordId}`}
                                            className="self-start text-sm font-semibold text-brand-secondary hover:underline"
                                        >
                                            فتح الوصل
                                        </Link>
                                    )}
                                </li>
                            ))}
                        </ol>
                    ) : (
                        <p className="rounded-2xl bg-secondary py-10 text-center text-md text-tertiary">لم يُعدَّل أي وصل بعد.</p>
                    )}
                </section>
            )}

            {tab === "design" && (
                <div className="flex flex-col gap-6">
                    <section className="flex flex-col gap-4 surface p-4 sm:flex-row sm:items-center md:p-6">
                        <IconTile icon={Building07} color="brand" size="lg" />
                        <div className="flex flex-1 flex-col gap-1">
                            <p className="text-md font-semibold text-primary">الشعار واسم الشركة والعنوان</p>
                            <p className="text-sm text-tertiary">تظهر في أعلى كل وصل. ارفع الشعار وشاهد الوصل مباشرة قبل الحفظ.</p>
                        </div>
                        <Button size="lg" color="secondary" href="/settings/company">
                            تعديل معلومات الشركة
                        </Button>
                    </section>
                    <section aria-labelledby="numbers-title" className="flex flex-col gap-3">
                        <h2 id="numbers-title" className="text-lg font-semibold text-primary">
                            أرقام الوصولات
                        </h2>
                        <ReceiptsEditor rows={sequences} />
                    </section>
                </div>
            )}
        </div>
    );
}

function show(k: string, x: Record<string, unknown>): string {
    const v = x[k];
    if (v === null || v === undefined) return "";
    if (k === "amount" && typeof x.currency === "string") return formatMoney(String(v), x.currency as Currency);
    if (k === "date") return formatDate(String(v));
    return String(v);
}
