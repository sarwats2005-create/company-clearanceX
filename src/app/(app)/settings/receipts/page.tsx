import { ReceiptsEditor } from "@/components/app/settings/receipts-editor";
import { SectionShell } from "@/components/app/settings/section-shell";
import { listReceiptSequences } from "@/features/settings/queries";
import { requireSession } from "@/lib/auth";
import { t } from "@/lib/i18n";

export const metadata = { title: t("settings.sections.receipts.title") };

export default async function Page() {
    await requireSession();
    return (
        <SectionShell slug="receipts">
            <ReceiptsEditor rows={await listReceiptSequences()} />
        </SectionShell>
    );
}
