import { ChevronLeft, Container } from "@untitledui/icons";
import { AnimatedPlus } from "@/components/app/animated-icons";
import { ContainersList } from "@/components/app/containers/containers-list";
import { FilterChipLink } from "@/components/app/filter-chip";
import { Section } from "@/components/app/icon-tile";
import { Button } from "@/components/base/buttons/button";
import { db } from "@/db";
import { listQuery } from "@/features/containers/list-params";
import { listContainers } from "@/features/containers/queries";
import { HOME_FILTERS, type HomeFilter, type HomeParams, homeListFilters, homeQuery } from "@/features/home/model";
import { getHomeCounts } from "@/features/home/queries";
import { containersText, formatNumber, todayISO } from "@/lib/format";
import { t } from "@/lib/i18n";
import { HomeEmpty } from "./home-empty";

const CHIP_LABEL: Record<HomeFilter, string> = {
    all: "الكل",
    on_the_way: t("statusShort.on_the_way"),
    exited: t("statusShort.exited"),
    delivered: "تم التسليم هذا الشهر",
};

const EMPTY_TEXT: Record<HomeFilter, string> = {
    all: "لا توجد حاويات حالية. كل الحاويات سُلّمت قبل أكثر من أسبوع.",
    on_the_way: "لا توجد حاويات في الطريق الآن.",
    exited: "لا توجد حاويات خرجت من أم قصر ولم تُسلَّم بعد.",
    delivered: "لم تُسلَّم أي حاوية هذا الشهر بعد.",
};

/** Where «عرض كل الحاويات» goes: the containers page with the same status picked. */
function allHref(filter: HomeFilter) {
    if (filter === "all") return "/containers";
    return `/containers${listQuery({ statuses: [filter] })}`;
}

/**
 * "الحاويات الحالية" (PRD §8.3), as a zone of the home page (owner, 2026-12-12): status chips, the 6 newest, then
 * «عرض كل الحاويات» to the full list on the containers page (nothing is lost, home stays short).
 */
export async function CurrentContainers({ params }: { params: HomeParams }) {
    const [counts, { rows, total }] = await Promise.all([getHomeCounts(), listContainers(db, homeListFilters({ ...params, page: 1 }, todayISO()))]);
    if (counts.all === 0) return <HomeEmpty />;

    return (
        <Section
            id="current-title"
            icon={Container}
            color="orange"
            title="الحاويات الحالية"
            hint={total ? `آخر ${formatNumber(Math.min(total, rows.length))} من ${containersText(total)}` : "لا شيء هنا"}
            actions={
                <Button size="md" color="secondary" iconLeading={AnimatedPlus} href="/containers/new">
                    {t("action.newContainer")}
                </Button>
            }
            className="scroll-mt-24"
        >
            <nav aria-label="تصفية حسب الحالة" className="flex flex-wrap gap-2">
                {HOME_FILTERS.map((f) => (
                    <FilterChipLink key={f} href={`${homeQuery({ filter: f, page: 1 })}#current`} current={params.filter === f}>
                        {CHIP_LABEL[f]}
                    </FilterChipLink>
                ))}
            </nav>

            {rows.length > 0 ? (
                <ContainersList rows={rows} filters={null} />
            ) : (
                <div className="flex flex-col items-center gap-2 surface py-12 text-center">
                    <p className="text-md text-tertiary">{EMPTY_TEXT[params.filter]}</p>
                </div>
            )}

            <Button
                size="lg"
                color="secondary"
                href={allHref(params.filter)}
                iconTrailing={<ChevronLeft data-icon aria-hidden="true" />}
                className="self-center"
            >
                عرض كل الحاويات{total > rows.length ? ` (${formatNumber(total)})` : ""}
            </Button>
        </Section>
    );
}
