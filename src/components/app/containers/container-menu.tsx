"use client";

import { useState } from "react";
import { SlashCircle01 } from "@untitledui/icons";
import { AnimatedPrinter } from "@/components/app/animated-icons";
import { useRouter } from "next/navigation";
import { AppDialog } from "@/components/app/app-dialog";
import { Button } from "@/components/base/buttons/button";
import { Dropdown } from "@/components/base/dropdown/dropdown";
import { archiveContainerAction } from "@/features/containers/actions";
import { useAction } from "@/hooks/use-action";
import { t } from "@/lib/i18n";

/** "⋯" on the container page: print sheet and cancel container. WhatsApp has its own button. */
export function ContainerMenu({
    containerId,
    containerNumber,
    canArchive,
}: {
    containerId: string;
    containerNumber: string;
    canArchive: boolean;
}) {
    const router = useRouter();
    const [confirm, setConfirm] = useState(false);
    const archive = useAction(archiveContainerAction, {
        success: t("containersUi.menu.archiveSuccess", { no: containerNumber }),
        onSuccess: () => router.push("/containers"),
    });

    return (
        <>
            <Dropdown.Root>
                <Dropdown.DotsButton aria-label={t("containersUi.menu.moreOptions")} className="size-11 rounded-xl bg-primary ring-1 ring-primary ring-inset" />
                <Dropdown.Popover className="w-64">
                    <Dropdown.Menu
                        onAction={(key) => {
                            if (key === "print") window.open(`/print/container/${containerId}?autoprint=1`, "_blank", "noopener");
                            if (key === "archive") setConfirm(true);
                        }}
                    >
                        <Dropdown.Item id="print" label={t("containersUi.menu.printSheet")} icon={AnimatedPrinter} />
                        <Dropdown.Item id="archive" label={t("containersUi.menu.archive")} icon={SlashCircle01} isDisabled={!canArchive} />
                    </Dropdown.Menu>
                </Dropdown.Popover>
            </Dropdown.Root>
            <AppDialog
                isOpen={confirm}
                onOpenChange={setConfirm}
                size="sm"
                title={t("containersUi.menu.archiveTitle", { no: containerNumber })}
                description={t("containersUi.menu.archiveDesc")}
                footer={
                    <>
                        <Button size="lg" color="secondary" onClick={() => setConfirm(false)}>
                            {t("containersUi.menu.back")}
                        </Button>
                        <Button size="lg" color="primary-destructive" isLoading={archive.pending} showTextWhileLoading onClick={() => archive.run(containerId)}>
                            {t("containersUi.menu.archive")}
                        </Button>
                    </>
                }
            />
        </>
    );
}
