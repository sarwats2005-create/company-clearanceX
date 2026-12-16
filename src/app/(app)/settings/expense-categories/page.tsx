import { SectionShell } from "@/components/app/settings/section-shell";
import { SimpleListEditor } from "@/components/app/settings/simple-list-editor";
import { listExpenseCategories } from "@/features/settings/queries";
import { requireSession } from "@/lib/auth";
import { t } from "@/lib/i18n";

export const metadata = { title: t("settings.sections.expenseCategories.title") };

export default async function Page() {
    await requireSession();
    const items = await listExpenseCategories();
    return (
        <SectionShell slug="expense-categories" description={t("settings.pages.expenseCategories.description")}>
            <SimpleListEditor
                kind="expense_categories"
                items={items}
                addLabel={t("settings.pages.expenseCategories.addLabel")}
                placeholder={t("settings.pages.expenseCategories.placeholder")}
            />
        </SectionShell>
    );
}
