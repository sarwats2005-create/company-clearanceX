import { Container } from "@untitledui/icons";
import type { Metadata } from "next";
import { ContainerForm } from "@/components/app/container-form/container-form";
import { emptyShare, emptyValues } from "@/components/app/container-form/values";
import { FormPageHeader } from "@/components/app/form-page-header";
import { db } from "@/db";
import { getContainerFormOptions } from "@/features/containers/queries";
import { requireSession } from "@/lib/auth";
import { todayISO } from "@/lib/format";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("action.newContainer") };

/** ?trader=<id> (from a trader's page) starts the form with that trader picked. */
export default async function NewContainerPage({ searchParams }: { searchParams: Promise<{ trader?: string | string[] }> }) {
    await requireSession();
    const options = await getContainerFormOptions(db);
    const today = todayISO();
    const { trader } = await searchParams;
    const initial = emptyValues({ ...options.defaults, registeredOn: today });
    if (typeof trader === "string" && options.traders.some((t) => t.id === trader)) initial.shares = [emptyShare(trader)];
    return (
        <>
            <FormPageHeader
                parent={{ href: "/containers", label: t("nav.containers") }}
                title={t("action.newContainer")}
                icon={Container}
                iconColor="orange"
                description={t("containersPage.newDescription")}
            />
            <ContainerForm mode="create" initial={initial} options={options} today={today} />
        </>
    );
}
