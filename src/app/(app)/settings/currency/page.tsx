import { CurrencyForm } from "@/components/app/settings/currency-form";
import { SectionShell } from "@/components/app/settings/section-shell";
import { getCompanySettings } from "@/features/settings/queries";
import { requireSession } from "@/lib/auth";
import { formatDate, formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";

export const metadata = { title: t("settings.sections.currency.title") };

export default async function Page() {
    await requireSession();
    const s = await getCompanySettings();
    return (
        <SectionShell slug="currency" description={t("settings.pages.currency.description")}>
            <CurrencyForm
                initial={{ defaultUsdIqdRate: formatNumber(s.defaultUsdIqdRate).replace(/,/g, ""), arrivedWarningDays: String(s.arrivedWarningDays) }}
                rateUpdated={s.rateUpdatedAt ? formatDate(s.rateUpdatedAt) : null}
            />
        </SectionShell>
    );
}
