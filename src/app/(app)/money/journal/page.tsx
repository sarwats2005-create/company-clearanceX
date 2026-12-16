import type { Metadata } from "next";
import { DownloadLink } from "@/components/app/download-link";
import { JournalFilters } from "@/components/app/money/journal-filters";
import { JournalList } from "@/components/app/money/journal-list";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/base/buttons/button";
import { db } from "@/db";
import { journalQuery, parseJournalParams } from "@/features/money/journal-params";
import { listJournal } from "@/features/money/queries";
import { requireSession } from "@/lib/auth";
import { countAr } from "@/lib/format";
import { t } from "@/lib/i18n";
import { ClockRewind } from "@untitledui/icons";

export const metadata: Metadata = { title: t("journalPage.navTitle") };

const entriesText = (n: number) =>
    countAr(n, {
        one: t("journalPage.entries.one"),
        two: t("journalPage.entries.two"),
        few: t("journalPage.entries.few"),
        many: t("journalPage.entries.many"),
        other: t("journalPage.entries.other"),
    });

export default async function JournalPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    await requireSession();
    const params = parseJournalParams(await searchParams);
    const { rows, total, pageSize } = await listJournal(db, params);
    const page = params.page ?? 1;
    const pages = Math.max(Math.ceil(total / pageSize), 1);
    const filtered = !!(params.q || params.kind || params.from || params.to);

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                icon={ClockRewind}
                iconColor="gray"
                eyebrow={
                    <a href="/money" className="rounded-md outline-focus-ring hover:text-secondary focus-visible:outline-2">
                        {t("nav.money")}
                    </a>
                }
                title={t("journalPage.navTitle")}
                description={filtered ? t("journalPage.results", { text: entriesText(total) }) : t("journalPage.all", { text: entriesText(total) })}
                actions={
                    total > 0 && <DownloadLink href={`/export/journal${journalQuery(params, { page: undefined })}`}>{t("action.exportExcel")}</DownloadLink>
                }
            />
            {(total > 0 || filtered) && <JournalFilters params={params} />}
            <JournalList
                rows={rows}
                empty={
                    <div className="surface flex flex-col items-center gap-2 py-16 text-center">
                        <p className="text-lg font-semibold text-primary">{filtered ? t("journalPage.emptyFilteredTitle") : t("journalPage.emptyTitle")}</p>
                        <p className="text-md text-tertiary">
                            {filtered ? t("journalPage.emptyFilteredHint") : t("journalPage.emptyHint")}
                        </p>
                        {!filtered && (
                            <Button size="md" color="link-color" href="/money">
                                {t("journalPage.goMoney")}
                            </Button>
                        )}
                    </div>
                }
            />
            {pages > 1 && (
                <nav aria-label={t("journalPage.pages")} className="flex items-center justify-between gap-3 text-md">
                    {page > 1 ? (
                        <Button size="md" color="secondary" href={journalQuery(params, { page: page - 1 }) || "?"}>
                            {t("journalPage.previous")}
                        </Button>
                    ) : (
                        <span />
                    )}
                    <span className="text-tertiary">
                        {t("journalPage.pagePrefix")} <bdi className="num">{page}</bdi> {t("journalPage.pageOf")} <bdi className="num">{pages}</bdi>
                    </span>
                    {page < pages ? (
                        <Button size="md" color="secondary" href={journalQuery(params, { page: page + 1 })}>
                            {t("journalPage.next")}
                        </Button>
                    ) : (
                        <span />
                    )}
                </nav>
            )}
        </div>
    );
}
