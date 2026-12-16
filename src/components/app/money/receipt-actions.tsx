"use client";

import { useState } from "react";
import { FileDownload02, SlashCircle01 } from "@untitledui/icons";
import { AnimatedEdit, AnimatedPrinter } from "@/components/app/animated-icons";
import { toast } from "sonner";
import { AppDialog } from "@/components/app/app-dialog";
import { WhatsAppShareButton } from "@/components/app/whatsapp-share";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { cancelReceiptAction } from "@/features/money/actions";
import { useAction } from "@/hooks/use-action";
import { t } from "@/lib/i18n";

/** Receipt actions: print, PDF, WhatsApp (picture or text), and cancel with a reason. */
export function ReceiptActions({
    entryId,
    receiptNo,
    shareText,
    phone,
    canCancel,
    editHref,
}: {
    entryId: string;
    receiptNo: string;
    /** The plain-text WhatsApp version; the picture is drawn from the receipt on screen (#receipt-doc). */
    shareText: string;
    phone: string | null;
    canCancel: boolean;
    /** «تعديل الوصل» (owner, 2026-12-05); absent when the receipt can't be edited here. */
    editHref?: string | null;
}) {
    const [cancelOpen, setCancelOpen] = useState(false);
    const [reason, setReason] = useState("");
    const printUrl = `/print/receipt/${entryId}?autoprint=1`;
    const cancel = useAction(cancelReceiptAction, {
        success: (d) => t("moneyUi.receiptActions.cancelledToast", { no: receiptNo, rev: d.receiptNo ?? "—" }),
        onSuccess: () => setCancelOpen(false),
    });

    return (
        <>
            <div className="no-print flex flex-wrap items-center gap-2">
                <Button size="lg" iconLeading={AnimatedPrinter} onClick={() => window.open(printUrl, "_blank", "noopener")}>
                    {t("action.print")}
                </Button>
                <Button
                    size="lg"
                    color="secondary"
                    iconLeading={FileDownload02}
                    onClick={() => {
                        toast.info(t("moneyUi.receiptActions.pdfInfo"));
                        window.open(printUrl, "_blank", "noopener");
                    }}
                >
                    {t("action.pdf")}
                </Button>
                <WhatsAppShareButton text={shareText} phone={phone} targetId="receipt-doc" fileName={t("moneyUi.receiptActions.fileName", { no: receiptNo })} />
                {editHref && (
                    <Button size="lg" color="secondary" href={editHref} iconLeading={AnimatedEdit}>
                        {t("moneyUi.receiptActions.editReceipt")}
                    </Button>
                )}
                {canCancel && (
                    <Button size="lg" color="tertiary-destructive" iconLeading={SlashCircle01} onClick={() => (setReason(""), setCancelOpen(true))}>
                        {t("moneyUi.receiptActions.cancelReceipt")}
                    </Button>
                )}
            </div>

            <AppDialog
                isOpen={cancelOpen}
                onOpenChange={(o) => !cancel.pending && setCancelOpen(o)}
                isDismissable={!cancel.pending}
                size="sm"
                title={t("moneyUi.receiptActions.cancelTitle", { no: receiptNo })}
                description={t("moneyUi.receiptActions.cancelDesc")}
                footer={
                    <>
                        <Button size="lg" color="secondary" onClick={() => setCancelOpen(false)} isDisabled={cancel.pending}>
                            {t("moneyUi.receiptActions.back")}
                        </Button>
                        <Button
                            size="lg"
                            color="primary-destructive"
                            isLoading={cancel.pending}
                            showTextWhileLoading
                            onClick={() => cancel.run({ entryId, reason })}
                        >
                            {t("moneyUi.receiptActions.cancelReceipt")}
                        </Button>
                    </>
                }
            >
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        cancel.run({ entryId, reason });
                    }}
                >
                    <Input
                        label={t("moneyUi.receiptActions.reasonLabel")}
                        size="lg"
                        isRequired
                        autoFocus
                        value={reason}
                        onChange={setReason}
                        placeholder={t("moneyUi.receiptActions.reasonPlaceholder")}
                        isInvalid={!!cancel.fieldErrors.reason}
                        hint={cancel.fieldErrors.reason}
                    />
                    <button type="submit" hidden />
                </form>
            </AppDialog>
        </>
    );
}
