import { SectionShell } from "@/components/app/settings/section-shell";
import { SimpleListEditor } from "@/components/app/settings/simple-list-editor";
import { listPorts } from "@/features/settings/queries";
import { requireSession } from "@/lib/auth";
import { t } from "@/lib/i18n";

export const metadata = { title: t("settings.sections.ports.title") };

export default async function Page() {
    await requireSession();
    const items = await listPorts();
    return (
        <SectionShell slug="ports" description={t("settings.pages.ports.description")}>
            <SimpleListEditor
                kind="ports_of_loading"
                items={items.map((p) => ({ ...p, secondary: p.country }))}
                addLabel={t("settings.pages.ports.addLabel")}
                placeholder={t("settings.pages.ports.placeholder")}
            />
        </SectionShell>
    );
}
