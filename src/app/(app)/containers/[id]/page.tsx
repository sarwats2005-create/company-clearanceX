import { ArrowLeft, ArrowRight, BellRinging01, ClockRewind, InfoCircle, Receipt, Route, Users01 } from "@untitledui/icons";
import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AnimatedEdit } from "@/components/app/animated-icons";
import { AddChargesButton, ChargesSheetProvider } from "@/components/app/charges-sheet";
import { ChargesSection, ResplitAlert } from "@/components/app/containers/charges-section";
import { ContainerMenu } from "@/components/app/containers/container-menu";
import { SharesCard } from "@/components/app/containers/shares-card";
import { StatusSteps } from "@/components/app/containers/status-steps";
import { CardTitle, IconTile } from "@/components/app/icon-tile";
import { LinkTabs } from "@/components/app/link-tabs";
import { ShippingLineLogo } from "@/components/app/shipping-line-logo";
import { StatusDot } from "@/components/app/status-dot";
import { WhatsAppShareButton } from "@/components/app/whatsapp-share";
import { Button } from "@/components/base/buttons/button";
import { db } from "@/db";
import { type ContainerStatus, containers } from "@/db/schema";
import { type ContainerChargeRow, getChargeSheetData, getContainerCharges, getContainerMoney } from "@/features/charges/queries";
import { planResplit } from "@/features/charges/service";
import { getDeliveryCheck, owedText } from "@/features/containers/delivery";
import { type ContainerDetail, getContainer } from "@/features/containers/queries";
import { capacityFor } from "@/features/containers/shares";
import { requireSession } from "@/lib/auth";
import { formatDate, formatDateTime, formatMoney, formatNumber, todayISO, tradersText } from "@/lib/format";
import { t } from "@/lib/i18n";
import { isUuid } from "@/lib/ids";
import { cx } from "@/utils/cx";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
    const { id } = await params;
    if (!isUuid(id)) return { title: t("containerPage.title") };
    const [row] = await db.select({ n: containers.containerNumber }).from(containers).where(eq(containers.id, id));
    return { title: row ? t("containerPage.titleWithNo", { no: row.n }) : t("containerPage.title") };
}

function reachedDates(c: ContainerDetail): Partial<Record<ContainerStatus, string>> {
    const out: Partial<Record<ContainerStatus, string>> = {};
    for (const h of c.history) out[h.toStatus] = h.changedOn;
    if (c.exitedOn) out.exited = c.exitedOn;
    if (c.deliveredOn) out.delivered = c.deliveredOn;
    return out;
}

const moneyText = (x: Record<"IQD" | "USD", string>) =>
    (["USD", "IQD"] as const)
        .filter((cur) => Number(x[cur]) !== 0)
        .map((cur) => formatMoney(x[cur], cur))
        .join(" و ");

function shareText(c: ContainerDetail, total?: Record<"IQD" | "USD", string>) {
    const sum = total ? moneyText(total) : "";
    return [
        t("containerPage.share.container", { no: c.containerNumber }),
        t("containerPage.share.status", { status: t(`status.${c.status}`) }),
        t("containerPage.share.trader", { traders: c.shares.map((s) => s.traderName).join("، ") }),
        t("containerPage.share.line", { line: c.shippingLineName }),
        c.billOfLadingNumber ? t("containerPage.share.bl", { bl: c.billOfLadingNumber }) : null,
        c.exitedOn ? t("containerPage.share.exited", { date: formatDate(c.exitedOn) }) : null,
        sum ? t("containerPage.share.total", { total: sum }) : null,
    ]
        .filter(Boolean)
        .join("\n");
}

const TABS = ["charges", "stages", "shares", "info", "history"] as const;
type Tab = (typeof TABS)[number];

export default async function ContainerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
    await requireSession();
    const { id } = await params;
    const asked = (await searchParams).tab;
    if (!isUuid(id)) notFound();
    const c = await getContainer(db, id);
    if (!c) notFound();
    const today = todayISO();
    const archived = !!c.archivedAt;
    const charges = await getContainerCharges(db, id);
    const [money, sheetData, resplit, delivery] = await Promise.all([
        getContainerMoney(db, id, charges),
        archived ? null : getChargeSheetData(db, id),
        archived || !c.isShared ? [] : planResplit(db, id),
        getDeliveryCheck(db, id),
    ]);
    // Tabs (owner, 2026-12-12): one part of the container at a time. Before arrival the next step is the arrival date, so
    // the stages open first; after it, the expenses.
    const tabs: Tab[] = TABS.filter((t) => t !== "shares" || c.isShared);
    const tab: Tab = tabs.find((t) => t === asked) ?? (c.expensesOpen ? "charges" : "stages");
    const tabHref = (t: Tab) => `/containers/${c.id}?tab=${t}#tabs`;
    const goods = c.shares.map((s) => s.goods).filter(Boolean);
    const meta = [c.shares.map((s) => s.traderName).join("، "), goods.join("، "), c.sizeLabel, c.shippingLineName, c.portName].filter(Boolean) as string[];

    return (
        <ChargesSheetProvider data={sheetData} today={today}>
            <div className="flex flex-col gap-8 max-lg:pb-20">
                <a
                    href="/containers"
                    className="inline-flex min-h-9 items-center gap-1.5 self-start rounded-md text-sm text-tertiary outline-focus-ring hover:text-secondary focus-visible:outline-2"
                >
                    <ArrowRight className="size-4" aria-hidden="true" />
                    {t("containerPage.back")}
                </a>

                {/* This card is also the picture sent on WhatsApp. */}
                <header id="container-card" className="rise-in relative flex flex-col gap-5 overflow-hidden surface p-5 md:p-6">
                    <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5 bg-brand-gradient" />
                    <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                        <div className="flex min-w-0 items-start gap-4">
                            <ShippingLineLogo line={{ name: c.shippingLineName, logo: c.shippingLineLogo, website: c.shippingLineWebsite }} size="xl" />
                            <div className="flex min-w-0 flex-col gap-1.5">
                                <h1 className="text-display-xs font-semibold text-primary md:text-display-sm">
                                    <bdi className="cn tracking-wide">{c.containerNumber}</bdi>
                                </h1>
                                <div className="flex flex-wrap items-center gap-2">
                                    <StatusDot status={c.status} />
                                    {c.isShared && (
                                        <span className="inline-flex items-center gap-1.5 rounded-full bg-utility-purple-50 px-2.5 py-1 text-sm font-medium text-utility-purple-700 ring-1 ring-utility-purple-200 ring-inset">
                                            <Users01 className="size-4" aria-hidden="true" />
                                            {t("containerPage.shared", { traders: tradersText(c.shares.length) })}
                                        </span>
                                    )}
                                    {archived && <span className="rounded-full bg-error-primary px-2.5 py-1 text-sm text-error-primary">{t("containerPage.archived")}</span>}
                                </div>
                                <p className="text-md text-tertiary">
                                    {meta.join(" · ")}
                                    {c.billOfLadingNumber && (
                                        <>
                                            {" · "}B/L <bdi className="cn">{c.billOfLadingNumber}</bdi>
                                        </>
                                    )}
                                </p>
                            </div>
                        </div>
                        {!archived && (
                            <div className="no-print flex flex-wrap items-center gap-2">
                                <WhatsAppShareButton text={shareText(c, money.total)} targetId="container-card" fileName={t("containerPage.fileName", { no: c.containerNumber })} />
                                <Button size="lg" color="secondary" iconLeading={AnimatedEdit} href={`/containers/${c.id}/edit`}>
                                    {t("action.edit")}
                                </Button>
                                <ContainerMenu containerId={c.id} containerNumber={c.containerNumber} canArchive={c.activeCharges === 0} />
                            </div>
                        )}
                    </div>
                    {moneyText(money.total) && (
                        <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-secondary px-4 py-3">
                            <IconTile icon={Receipt} color="pink" size="sm" />
                            <span className="text-md text-secondary">{t("containerPage.totalCharges")}</span>
                            <bdi className="num ms-auto text-lg font-semibold text-primary">{moneyText(money.total)}</bdi>
                        </div>
                    )}
                </header>

                {c.needsCharges && !archived && (
                    <div className="flex flex-col gap-4 rounded-[1.25rem] bg-warning-primary p-5 ring-1 ring-utility-orange-200 ring-inset lg:flex-row lg:items-center lg:justify-between">
                        <div className="flex items-center gap-4">
                            <IconTile icon={BellRinging01} color="orange" size="lg" />
                            <div className="flex flex-col gap-1">
                                <p className="text-md font-semibold text-warning-primary">{t("containerPage.needsTitle")}</p>
                                <p className="text-md text-secondary">{t("containerPage.needsHint")}</p>
                            </div>
                        </div>
                        <AddChargesButton size="lg" className="shrink-0 max-lg:hidden" />
                    </div>
                )}

                <ResplitAlert containerId={c.id} items={resplit} />

                <LinkTabs
                    label={t("containerPage.tabsLabel")}
                    id="tabs"
                    className="scroll-mt-24"
                    items={[
                        {
                            href: tabHref("charges"),
                            label: c.activeCharges ? t("containerPage.tabChargesCount", { count: c.activeCharges }) : t("containerPage.tabCharges"),
                            icon: Receipt,
                            isActive: tab === "charges",
                        },
                        { href: tabHref("stages"), label: t("containerPage.tabStages"), icon: Route, isActive: tab === "stages" },
                        ...(c.isShared ? [{ href: tabHref("shares"), label: t("containerPage.tabShares", { count: c.shares.length }), icon: Users01, isActive: tab === "shares" }] : []),
                        { href: tabHref("info"), label: t("containerPage.tabInfo"), icon: InfoCircle, isActive: tab === "info" },
                        { href: tabHref("history"), label: t("containerPage.tabHistory"), icon: ClockRewind, isActive: tab === "history" },
                    ]}
                />

                {tab === "stages" && (
                    <section aria-labelledby="steps-title" className="flex flex-col gap-5 surface p-5 md:p-6">
                        <CardTitle id="steps-title" icon={Route} color="orange" title={t("containerPage.stagesTitle")} hint={t("containerPage.stagesHint")} />
                        <StatusSteps
                            delivery={{ hasCharges: delivery.hasCharges, owing: delivery.owing.map((o) => ({ name: o.name, text: owedText(o.balance) })) }}
                            containerId={c.id}
                            status={c.status}
                            reachedOn={reachedDates(c)}
                            today={today}
                            registeredOn={c.registeredOn}
                            isArchived={archived}
                        />
                    </section>
                )}

                {tab === "shares" && c.isShared && (
                    <SharesCard
                        containerId={c.id}
                        unit={c.splitUnit}
                        shares={c.shares}
                        capacity={capacityFor(c.size ? { lengthM: c.size.lengthM, volumeM3: c.size.volumeM3 } : null, c.splitUnit)}
                        sizeLabel={c.sizeLabel}
                        today={today}
                    />
                )}

                {tab === "charges" && (
                    <ChargesSection charges={charges} money={money} isShared={c.isShared} canEdit={!archived} expensesOpen={c.expensesOpen} sheet={sheetData} />
                )}
                {tab === "info" && <ContainerInfo c={c} />}
                {tab === "history" && <ContainerHistory c={c} charges={charges} />}

                {!archived && c.expensesOpen && (
                    <div className="no-print fixed inset-x-3 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+5rem)] z-20 lg:hidden">
                        <AddChargesButton size="lg" className="w-full shadow-hero" />
                    </div>
                )}
            </div>
        </ChargesSheetProvider>
    );
}

function InfoRow({ label, children, ltr }: { label: string; children: React.ReactNode; ltr?: boolean }) {
    return (
        <div className="flex items-baseline justify-between gap-4 py-3">
            <dt className="shrink-0 text-sm text-tertiary">{label}</dt>
            <dd className={cx("min-w-0 text-end text-md text-primary", !children && "text-quaternary")}>
                {children ? ltr ? <bdi className="cn">{children}</bdi> : children : "—"}
            </dd>
        </div>
    );
}

function ContainerInfo({ c }: { c: ContainerDetail }) {
    const single = !c.isShared ? c.shares[0] : null;
    return (
        <section aria-labelledby="info-title" className="flex flex-col gap-3 surface p-5 md:p-6">
            <CardTitle id="info-title" icon={InfoCircle} color="blue" title={t("containerPage.infoTitle")} />
            <dl className="grid divide-y divide-secondary md:grid-cols-2 md:gap-x-10 md:divide-y-0 md:[&>div]:border-b md:[&>div]:border-secondary">
                <InfoRow label={t("containerPage.info.containerNumber")} ltr>
                    {c.containerNumber}
                </InfoRow>
                <InfoRow label={t("containerPage.info.shippingLine")}>
                    <span className="inline-flex items-center gap-2">
                        <ShippingLineLogo line={{ name: c.shippingLineName, logo: c.shippingLineLogo, website: c.shippingLineWebsite }} size="sm" />
                        {c.shippingLineName}
                    </span>
                </InfoRow>
                <InfoRow label={t("containerPage.info.port")}>{c.portName}</InfoRow>
                <InfoRow label={t("containerPage.info.bl")} ltr>
                    {c.billOfLadingNumber}
                </InfoRow>
                <InfoRow label={t("containerPage.info.size")}>{c.sizeLabel}</InfoRow>
                <InfoRow label={t("containerPage.info.quantity")}>
                    <bdi className="num">{c.quantity}</bdi>
                </InfoRow>
                <InfoRow label={t("containerPage.info.fax")} ltr>
                    {c.faxNumber}
                </InfoRow>
                <InfoRow label={t("containerPage.info.company")}>{c.companyPartyName}</InfoRow>
                {single && <InfoRow label={t("containerPage.info.goods")}>{single.goods}</InfoRow>}
                {single && <InfoRow label={t("containerPage.info.cartons")}>{single.cartons !== null ? <bdi className="num">{formatNumber(single.cartons)}</bdi> : null}</InfoRow>}
                {single && <InfoRow label={t("containerPage.info.weight")}>{single.weightKg ? <bdi className="num">{formatNumber(single.weightKg)}</bdi> : null}</InfoRow>}
                <InfoRow label={t("containerPage.info.destination")}>{c.destination}</InfoRow>
                <InfoRow label={t("containerPage.info.registeredOn")}>
                    <bdi className="num">{formatDate(c.registeredOn)}</bdi>
                </InfoRow>
                <InfoRow label={t("containerPage.info.expectedArrival")}>{c.expectedArrivalOn ? <bdi className="num">{formatDate(c.expectedArrivalOn)}</bdi> : null}</InfoRow>
                <InfoRow label={t("containerPage.info.exitedOn")}>{c.exitedOn ? <bdi className="num">{formatDate(c.exitedOn)}</bdi> : null}</InfoRow>
                <InfoRow label={t("containerPage.info.deliveredOn")}>{c.deliveredOn ? <bdi className="num">{formatDate(c.deliveredOn)}</bdi> : null}</InfoRow>
            </dl>
            {c.notes && <p className="rounded-lg bg-secondary p-4 text-md whitespace-pre-line text-secondary">{c.notes}</p>}
        </section>
    );
}

type HistoryItem =
    | { kind: "status"; at: Date; key: string; h: ContainerDetail["history"][number] }
    | { kind: "charge" | "cancel" | "edit"; at: Date; key: string; ch: ContainerChargeRow };

/** Status changes and charges (added / cancelled), newest first (PRD §8.6 السجل). */
function ContainerHistory({ c, charges }: { c: ContainerDetail; charges: ContainerChargeRow[] }) {
    const items: HistoryItem[] = [
        ...c.history.map((h) => ({ kind: "status" as const, at: new Date(h.createdAt), key: `s-${h.id}`, h })),
        ...charges.map((ch) => ({ kind: "charge" as const, at: new Date(ch.createdAt), key: `c-${ch.id}`, ch })),
        ...charges.filter((ch) => ch.cancelledAt).map((ch) => ({ kind: "cancel" as const, at: new Date(ch.cancelledAt!), key: `x-${ch.id}`, ch })),
        ...charges.filter((ch) => ch.supersededAt).map((ch) => ({ kind: "edit" as const, at: new Date(ch.supersededAt!), key: `e-${ch.id}`, ch })),
    ];
    // Stable sort keeps same-moment status steps in the order they were recorded.
    items.sort((a, b) => a.at.getTime() - b.at.getTime()).reverse();
    return (
        <section aria-labelledby="history-title" className="flex flex-col gap-4 surface p-5 md:p-6">
            <CardTitle id="history-title" icon={ClockRewind} color="gray" title={t("containerPage.history.title")} />
            <ol className="ms-2 flex flex-col border-s-2 border-secondary ps-5">
                {items.map((it) => {
                    const warn = it.kind === "cancel" || it.kind === "edit" || (it.kind === "status" && it.h.isBackward);
                    return (
                        <li key={it.key} className="relative flex flex-col gap-0.5 pb-5 last:pb-0">
                            <span
                                aria-hidden="true"
                                className={cx(
                                    "absolute -start-[27px] top-1.5 size-3 rounded-full ring-4 ring-bg-primary",
                                    warn ? "bg-warning-solid" : "bg-brand-solid",
                                )}
                            />
                            {it.kind === "status" ? (
                                <>
                                    <p className={cx("flex flex-wrap items-center gap-1.5 text-md", warn ? "text-warning-primary" : "text-primary")}>
                                        {it.h.fromStatus ? (
                                            <>
                                                {t(`statusShort.${it.h.fromStatus}`)}
                                                <ArrowLeft className="size-4 text-fg-quaternary" aria-hidden="true" />
                                                {t(`statusShort.${it.h.toStatus}`)}
                                                {it.h.isBackward && <span className="text-sm">({t("containerPage.history.back")})</span>}
                                            </>
                                        ) : (
                                            t("containerPage.history.registered")
                                        )}
                                    </p>
                                    <p className="text-sm text-tertiary">
                                        <bdi className="num">{formatDate(it.h.changedOn)}</bdi>
                                        {it.h.userName ? ` · ${it.h.userName}` : ""}
                                        <span className="sr-only"> · {formatDateTime(it.h.createdAt)}</span>
                                    </p>
                                    {it.h.note && <p className="text-sm text-secondary">{it.h.note}</p>}
                                </>
                            ) : (
                                <>
                                    <p className={cx("text-md", warn ? "text-warning-primary" : "text-primary")}>
                                        {it.kind === "cancel" ? t("containerPage.history.cancelled") : it.kind === "edit" ? t("containerPage.history.edited") : t("containerPage.history.added")}:{" "}
                                        {it.ch.chargeTypeName} <bdi className="num">{formatMoney(it.ch.amount, it.ch.currency)}</bdi>
                                    </p>
                                    <p className="text-sm text-tertiary">
                                        <bdi className="num">{formatDate(it.kind !== "charge" ? it.at : it.ch.entryDate)}</bdi>
                                        {it.kind === "charge" ? ` · ${it.ch.payerLabel}` : ""}
                                    </p>
                                    {it.kind === "cancel" && it.ch.cancelReason && <p className="text-sm text-secondary">{it.ch.cancelReason}</p>}
                                </>
                            )}
                        </li>
                    );
                })}
            </ol>
        </section>
    );
}
