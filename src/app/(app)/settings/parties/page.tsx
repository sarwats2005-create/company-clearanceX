import { PartiesEditor } from "@/components/app/settings/parties-editor";
import { SectionShell } from "@/components/app/settings/section-shell";
import { getCompanySettings, listParties } from "@/features/settings/queries";
import { requireSession } from "@/lib/auth";
import { t } from "@/lib/i18n";

export const metadata = { title: t("settings.sections.parties.title") };

export default async function Page() {
    await requireSession();
    const [parties, s] = await Promise.all([listParties(), getCompanySettings()]);
    return (
        <SectionShell slug="parties">
            <PartiesEditor parties={parties} defaultCompanyId={s.defaultClearancePartyId} />
        </SectionShell>
    );
}
