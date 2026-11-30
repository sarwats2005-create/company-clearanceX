import { Container } from "@untitledui/icons";
import type { Metadata } from "next";
import { ContainerForm } from "@/components/app/container-form/container-form";
import { emptyShare, emptyValues } from "@/components/app/container-form/values";
import { FormPageHeader } from "@/components/app/form-page-header";
import { db } from "@/db";
import { getContainerFormOptions } from "@/features/containers/queries";
import { requireSession } from "@/lib/auth";
import { todayISO } from "@/lib/format";

export const metadata: Metadata = { title: "حاوية جديدة" };

/** ?trader=<id> (from a trader's page) starts the form with that trader picked. */
export default async function NewContainerPage({ searchParams }: { searchParams: Promise<{ trader?: string | string[] }> }) {
    await requireSession();
    const options = await getContainerFormOptions(db);
    const today = todayISO();
    const { trader } = await searchParams;
    const initial = emptyValues({ ...options.defaults, registeredOn: today });
    if (options.seaFreight) {
        initial.seaFreightCurrency = options.seaFreight.currency;
        initial.seaFreightPartyId = options.seaFreight.partyId;
    }
    if (typeof trader === "string" && options.traders.some((t) => t.id === trader)) initial.shares = [emptyShare(trader)];
    return (
        <>
            <FormPageHeader
                parent={{ href: "/containers", label: "الحاويات" }}
                title="حاوية جديدة"
                icon={Container}
                iconColor="orange"
                description="رقم الحاوية، خط الشحن، والتاجر. بعد الحفظ تكون الحاوية «في الطريق» مباشرة."
            />
            <ContainerForm mode="create" initial={initial} options={options} today={today} />
        </>
    );
}
