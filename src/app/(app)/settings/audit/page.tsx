import type { FC, SVGProps } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ClockRewind, Edit05, File06, LogIn01, PlusCircle, RefreshCw01, SlashCircle01 } from "@untitledui/icons";
import { IconTile, type TileColor } from "@/components/app/icon-tile";
import { SectionShell } from "@/components/app/settings/section-shell";
import { Button } from "@/components/base/buttons/button";
import { db } from "@/db";
import { AUDIT_ACTIONS, type AuditAction, auditActionLabel, auditHref, auditTableLabel, isAuditAction, summarizeAudit } from "@/features/audit/model";
import { listAuditLog, listAuditTables } from "@/features/audit/queries";
import { requireSession } from "@/lib/auth";
import { formatDateTime, formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { cx } from "@/utils/cx";

export const metadata: Metadata = { title: t("audit.title") };

type Icon = FC<SVGProps<SVGSVGElement>>;

const ACTION_META: Record<AuditAction, { icon: Icon; color: TileColor }> = {
    create: { icon: PlusCircle, color: "green" },
    update: { icon: Edit05, color: "blue" },
    cancel: { icon: SlashCircle01, color: "red" },
    status: { icon: RefreshCw01, color: "orange" },
    login: { icon: LogIn01, color: "purple" },
    archive: { icon: File06, color: "gray" },
    restore: { icon: ClockRewind, color: "teal" },
    reset: { icon: RefreshCw01, color: "red" },
};

const TABLE_RE = /^[a-z0-9_]{1,50}$/;

function first(v: string | string[] | undefined): string | undefined {
    return Array.isArray(v) ? v[0] : v;
}

function queryString(q: { action?: string; table?: string; page?: number }): string {
    const sp = new URLSearchParams();
    if (q.action) sp.set("action", q.action);
    if (q.table) sp.set("table", q.table);
    if (q.page && q.page > 1) sp.set("page", String(q.page));
    const s = sp.toString();
    return s ? `?${s}` : "";
}

const chipClass = (on: boolean) =>
    cx(
        "inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold outline-focus-ring transition-colors duration-150 focus-visible:outline-2",
        on ? "bg-brand-primary_alt text-primary ring-1 ring-brand-200" : "bg-secondary text-secondary hover:bg-secondary_hover",
    );

/** سجل العمليات: a read-only history of every create, edit, status change, cancel and restore. */
export default async function AuditPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    await requireSession();
    const sp = await searchParams;
    const rawAction = first(sp.action);
    const action = isAuditAction(rawAction) ? rawAction : undefined;
    const rawTable = first(sp.table);
    const table = rawTable && TABLE_RE.test(rawTable) ? rawTable : undefined;
    const parsedPage = Number.parseInt(first(sp.page) ?? "1", 10);
    const page = Number.isFinite(parsedPage) && parsedPage > 0 ? Math.min(parsedPage, 10_000) : 1;

    const [{ rows, total, pageSize }, tables] = await Promise.all([listAuditLog(db, { action, table, page }), listAuditTables(db)]);
    const pages = Math.max(Math.ceil(total / pageSize), 1);
    if (total > 0 && page > pages) redirect(`/settings/audit${queryString({ action, table, page: pages })}`);
    const filtered = !!(action || table);
    const count = formatNumber(total);

    return (
        <SectionShell slug="audit" description={t("audit.description")}>
            <div className="flex min-w-0 flex-col gap-5">
                <nav aria-label={t("audit.navLabel")} className="flex flex-wrap gap-2">
                    <Link
                        href={`/settings/audit${queryString({ table })}`}
                        aria-current={!action ? "true" : undefined}
                        className={chipClass(!action)}
                    >
                        {t("audit.action.all")}
                    </Link>
                    {AUDIT_ACTIONS.map((a) => {
                        const on = action === a;
                        return (
                            <Link
                                key={a}
                                href={`/settings/audit${queryString({ action: on ? undefined : a, table })}`}
                                aria-current={on ? "true" : undefined}
                                className={chipClass(on)}
                            >
                                {auditActionLabel(a)}
                            </Link>
                        );
                    })}
                </nav>

                <form method="get" action="/settings/audit" className="surface flex flex-wrap items-end gap-3 p-4">
                    {action && <input type="hidden" name="action" value={action} />}
                    <label className="flex min-w-0 flex-1 flex-col gap-1.5 sm:max-w-xs">
                        <span className="text-sm font-semibold text-secondary">{t("audit.tableLabel")}</span>
                        <select
                            name="table"
                            defaultValue={table ?? ""}
                            className="min-h-11 w-full rounded-xl border border-primary bg-primary px-3 text-md text-primary outline-focus-ring focus-visible:outline-2"
                        >
                            <option value="">{t("audit.allTables")}</option>
                            {tables.map((name) => (
                                <option key={name} value={name}>
                                    {auditTableLabel(name)}
                                </option>
                            ))}
                        </select>
                    </label>
                    <Button type="submit" size="md" color="secondary">
                        {t("audit.filter")}
                    </Button>
                    {filtered && (
                        <Button href="/settings/audit" size="md" color="tertiary">
                            {t("audit.clear")}
                        </Button>
                    )}
                </form>

                <p className="text-sm text-tertiary">{t(filtered ? "audit.filteredCount" : "audit.count", { count })}</p>

                {rows.length ? (
                    <ul className="surface flex flex-col divide-y divide-secondary px-4 md:px-5">
                        {rows.map((row) => {
                            const meta = ACTION_META[row.action];
                            const changes = summarizeAudit(row.before, row.after);
                            const href = auditHref(row.tableName, row.recordId);
                            return (
                                <li key={row.id} className="flex items-start gap-3 py-3.5">
                                    <IconTile icon={meta.icon} color={meta.color} size="sm" soft />
                                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                                            <p className="text-md font-semibold text-primary">
                                                {auditActionLabel(row.action)} · {auditTableLabel(row.tableName)}
                                            </p>
                                            <time dateTime={row.at.toISOString()} className="num text-sm text-tertiary">
                                                {formatDateTime(row.at)}
                                            </time>
                                        </div>
                                        {changes.length > 0 && (
                                            <ul className="flex flex-col gap-0.5 text-sm text-secondary">
                                                {changes.map((c, i) => (
                                                    <li key={i}>
                                                        <span>{c.label}: </span>
                                                        {c.before && <bdi className="text-tertiary line-through">{c.before}</bdi>}
                                                        {c.before && c.after && " ← "}
                                                        {c.after && <bdi className="font-semibold text-primary">{c.after}</bdi>}
                                                    </li>
                                                ))}
                                            </ul>
                                        )}
                                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-tertiary">
                                            <span>{row.userName ?? t("audit.unknownUser")}</span>
                                            {href && (
                                                <Link href={href} className="font-semibold text-brand-secondary hover:underline">
                                                    {t("audit.open")}
                                                </Link>
                                            )}
                                        </div>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                ) : (
                    <div className="surface flex flex-col items-center gap-2 py-14 text-center">
                        <p className="text-md text-tertiary">{t(filtered ? "audit.emptyFiltered" : "audit.empty")}</p>
                        {filtered && (
                            <Button href="/settings/audit" size="md" color="link-color">
                                {t("audit.clear")}
                            </Button>
                        )}
                    </div>
                )}

                {pages > 1 && (
                    <nav aria-label={t("audit.pages")} className="flex items-center justify-between gap-3 text-md">
                        {page > 1 ? (
                            <Button size="md" color="secondary" href={`/settings/audit${queryString({ action, table, page: page - 1 })}`}>
                                {t("audit.previous")}
                            </Button>
                        ) : (
                            <span />
                        )}
                        <span className="num text-tertiary">{t("audit.page", { page, pages })}</span>
                        {page < pages ? (
                            <Button size="md" color="secondary" href={`/settings/audit${queryString({ action, table, page: page + 1 })}`}>
                                {t("audit.next")}
                            </Button>
                        ) : (
                            <span />
                        )}
                    </nav>
                )}
            </div>
        </SectionShell>
    );
}
