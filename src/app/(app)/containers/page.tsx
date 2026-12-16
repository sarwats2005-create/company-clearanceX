import type { Metadata } from "next";
import { Container } from "@untitledui/icons";
import { ContainersFilters } from "@/components/app/containers/containers-filters";
import { ContainersList } from "@/components/app/containers/containers-list";
import { DownloadLink } from "@/components/app/download-link";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/base/buttons/button";
import { db } from "@/db";
import { type ListSearchParams, listQuery, parseListParams } from "@/features/containers/list-params";
import { getContainerFormOptions, listContainers } from "@/features/containers/queries";
import { requireSession } from "@/lib/auth";
import { containersText } from "@/lib/format";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("nav.containers") };

export default async function ContainersPage({ searchParams }: { searchParams: Promise<ListSearchParams> }) {
    await requireSession();
    const filters = parseListParams(await searchParams);
    const [{ rows, total, page, pageSize }, options] = await Promise.all([listContainers(db, filters), getContainerFormOptions(db)]);
    const pages = Math.max(Math.ceil(total / pageSize), 1);
    const filtered = !!(filters.q || filters.statuses || filters.traderId || filters.shippingLineId || filters.from || filters.to || filters.lateOnly);

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                icon={Container}
                iconColor="orange"
                title={t("nav.containers")}
                description={filtered ? t("containersPage.results", { text: containersText(total) }) : containersText(total)}
                actions={
                    <>
                        {total > 0 && <DownloadLink href={`/export/containers${listQuery({ ...filters, page: 1 })}`}>{t("action.exportExcel")}</DownloadLink>}
                        <Button size="lg" color="secondary" iconLeading={<Container data-icon aria-hidden="true" />} href="/containers/new">
                            {t("action.newContainer")}
                        </Button>
                    </>
                }
            />

            {(total > 0 || filtered) && (
                <ContainersFilters
                    filters={filters}
                    traders={options.traders.map((x) => ({ id: x.id, label: x.name }))}
                    lines={options.shippingLines.map((l) => ({ id: l.id, label: l.name }))}
                />
            )}

            {rows.length > 0 ? (
                <div className="md:surface md:px-3 md:py-1">
                    <ContainersList rows={rows} filters={filters} />
                </div>
            ) : filtered ? (
                <div className="surface flex flex-col items-center gap-2 py-16 text-center">
                    <p className="text-lg font-semibold text-primary">{t("containersPage.emptyFilteredTitle")}</p>
                    <p className="text-md text-tertiary">{t("containersPage.emptyFilteredHint")}</p>
                    <Button size="md" color="link-color" href="/containers">
                        {t("containersPage.showAll")}
                    </Button>
                </div>
            ) : (
                <div className="surface flex flex-col items-center gap-3 py-16 text-center">
                    <p className="text-lg font-semibold text-primary">{t("containersPage.emptyTitle")}</p>
                    <p className="text-md text-tertiary">{t("containersPage.emptyHint")}</p>
                </div>
            )}

            {pages > 1 && (
                <nav aria-label={t("containersPage.pages")} className="flex items-center justify-between gap-3 text-md">
                    {page > 1 ? (
                        <Button size="md" color="secondary" href={listQuery(filters, { page: page - 1 }) || "?"}>
                            {t("containersPage.previous")}
                        </Button>
                    ) : (
                        <span />
                    )}
                    <span className="text-tertiary">
                        {t("containersPage.pagePrefix")} <bdi className="num">{page}</bdi> {t("containersPage.pageOf")} <bdi className="num">{pages}</bdi>
                    </span>
                    {page < pages ? (
                        <Button size="md" color="secondary" href={listQuery(filters, { page: page + 1 })}>
                            {t("containersPage.next")}
                        </Button>
                    ) : (
                        <span />
                    )}
                </nav>
            )}
        </div>
    );
}
