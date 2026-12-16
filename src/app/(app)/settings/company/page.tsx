import { CompanyForm } from "@/components/app/settings/company-form";
import { SectionShell } from "@/components/app/settings/section-shell";
import { getCompanySettings } from "@/features/settings/queries";
import { requireSession } from "@/lib/auth";
import { t } from "@/lib/i18n";

export const metadata = { title: t("settings.sections.company.title") };

export default async function Page() {
    await requireSession();
    const s = await getCompanySettings();
    return (
        <SectionShell slug="company" description={t("settings.pages.company.description")}>
            <CompanyForm
                initial={{ name: s.name, nameEn: s.nameEn ?? "", phone: s.phone ?? "", address: s.address ?? "", receiptFooter: s.receiptFooter ?? "", logo: s.logo }}
            />
        </SectionShell>
    );
}
