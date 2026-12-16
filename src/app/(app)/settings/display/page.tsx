import { cookies } from "next/headers";
import { DisplayForm } from "@/components/app/settings/display-form";
import { SectionShell } from "@/components/app/settings/section-shell";
import { requireSession } from "@/lib/auth";
import { t } from "@/lib/i18n";
import { TEXT_SIZE_COOKIE, parseTextSize } from "@/lib/text-size";

export const metadata = { title: t("settings.sections.display.title") };

export default async function Page() {
    await requireSession();
    const size = parseTextSize((await cookies()).get(TEXT_SIZE_COOKIE)?.value);
    return (
        <SectionShell slug="display" description={t("settings.pages.display.description")}>
            <DisplayForm initial={size} />
        </SectionShell>
    );
}
