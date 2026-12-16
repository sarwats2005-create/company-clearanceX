import { RestorePointsPanel } from "@/components/app/settings/restore-points-panel";
import { SectionShell } from "@/components/app/settings/section-shell";
import { db } from "@/db";
import { hasManualPointToday, isEmpty, listRestorePoints } from "@/features/restore/service";
import { requireSession } from "@/lib/auth";
import { todayISO } from "@/lib/format";
import { t } from "@/lib/i18n";

export const metadata = { title: t("settings.sections.restore.title") };

export default async function Page() {
    await requireSession();
    const [points, savedToday, empty] = await Promise.all([listRestorePoints(db), hasManualPointToday(db), isEmpty(db)]);
    return (
        <SectionShell slug="restore" description={t("settings.pages.restore.description")}>
            <RestorePointsPanel
                today={todayISO()}
                savedToday={savedToday}
                canLoadDemo={empty}
                points={points.map((p) => ({ id: p.id, label: p.label, kind: p.kind, counts: p.counts, createdOn: p.createdOn, createdAt: p.createdAt.toISOString() }))}
            />
        </SectionShell>
    );
}
