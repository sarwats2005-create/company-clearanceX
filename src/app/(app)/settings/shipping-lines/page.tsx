import { SectionShell } from "@/components/app/settings/section-shell";
import { ShippingLinesEditor } from "@/components/app/settings/shipping-lines-editor";
import { listShippingLines } from "@/features/settings/queries";
import { requireSession } from "@/lib/auth";
import { t } from "@/lib/i18n";

export const metadata = { title: t("settings.sections.shippingLines.title") };

export default async function Page() {
    await requireSession();
    const items = await listShippingLines();
    return (
        <SectionShell slug="shipping-lines" description={t("settings.pages.shippingLines.description")}>
            <ShippingLinesEditor items={items.map((l) => ({ id: l.id, name: l.name, isActive: l.isActive, logo: l.logo, website: l.website }))} />
        </SectionShell>
    );
}
