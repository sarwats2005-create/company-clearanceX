import { SectionShell } from "@/components/app/settings/section-shell";
import { SizesEditor } from "@/components/app/settings/sizes-editor";
import { listSizes } from "@/features/settings/queries";
import { requireSession } from "@/lib/auth";
import { t } from "@/lib/i18n";

export const metadata = { title: t("settings.sections.sizes.title") };

export default async function Page() {
    await requireSession();
    const sizes = await listSizes();
    return (
        <SectionShell slug="sizes">
            <SizesEditor sizes={sizes} />
        </SectionShell>
    );
}
