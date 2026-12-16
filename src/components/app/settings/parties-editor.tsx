"use client";

import { useState } from "react";
import { AnimatedEdit, AnimatedPlus } from "@/components/app/animated-icons";
import { AppDialog } from "@/components/app/app-dialog";
import { IconButton } from "@/components/app/icon-button";
import { SelectField } from "@/components/app/select-field";
import { Badge } from "@/components/base/badges/badges";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { TextArea } from "@/components/base/textarea/textarea";
import { Toggle } from "@/components/base/toggle/toggle";
import type { PartyKind } from "@/db/schema";
import { PARTY_KIND_LABEL } from "@/features/accounts/model";
import { savePartyAction } from "@/features/settings/actions";
import { useAction } from "@/hooks/use-action";
import { t } from "@/lib/i18n";
import { cx } from "@/utils/cx";

interface Party {
    id: string;
    name: string;
    kind: PartyKind;
    phone: string | null;
    notes: string | null;
    isActive: boolean;
    isSystem: boolean;
}

type Draft = { id?: string; name: string; kind: PartyKind; phone: string; notes: string; isActive: boolean; isDefaultCompany: boolean; isSelf: boolean };

export function PartiesEditor({ parties, defaultCompanyId }: { parties: Party[]; defaultCompanyId: string | null }) {
    const [draft, setDraft] = useState<Draft | null>(null);
    const save = useAction(savePartyAction, { success: t("toast.saved"), onSuccess: () => setDraft(null) });
    const err = save.fieldErrors;

    const open = (p?: Party) =>
        setDraft(
            p
                ? { id: p.id, name: p.name, kind: p.kind, phone: p.phone ?? "", notes: p.notes ?? "", isActive: p.isActive, isDefaultCompany: p.id === defaultCompanyId, isSelf: p.kind === "self" }
                : { name: "", kind: "clearance_company", phone: "", notes: "", isActive: true, isDefaultCompany: false, isSelf: false },
        );

    return (
        <div className="flex flex-col gap-6">
            <div className="surface flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between md:p-5">
                <p className="text-md text-tertiary">{t("editor.parties.intro")}</p>
                <Button size="lg" iconLeading={AnimatedPlus} onClick={() => open()} className="shrink-0">
                    {t("editor.parties.newParty")}
                </Button>
            </div>
            <ul className="surface flex flex-col divide-y divide-secondary px-4 md:px-5">
                {parties.map((p) => (
                    <li key={p.id} className="flex min-h-16 items-center gap-3 py-3">
                        <div className={cx("flex min-w-0 flex-1 flex-col gap-0.5", !p.isActive && "opacity-60")}>
                            <span className="flex flex-wrap items-center gap-2 text-md text-primary">
                                {p.name}
                                {p.id === defaultCompanyId && (
                                    <Badge size="sm" color="brand">
                                        {t("editor.parties.defaultCompany")}
                                    </Badge>
                                )}
                                {!p.isActive && (
                                    <Badge size="sm" color="gray">
                                        {t("editor.common.inactive")}
                                    </Badge>
                                )}
                            </span>
                            <span className="text-sm text-tertiary">
                                {PARTY_KIND_LABEL[p.kind]}
                                {p.phone && (
                                    <>
                                        {" · "}
                                        <bdi className="num">{p.phone}</bdi>
                                    </>
                                )}
                            </span>
                        </div>
                        <IconButton icon={AnimatedEdit} label={t("editor.common.edit")} onPress={() => open(p)} />
                    </li>
                ))}
            </ul>

            <AppDialog
                isOpen={!!draft}
                onOpenChange={(o) => !o && setDraft(null)}
                title={draft?.id ? t("editor.parties.editTitle") : t("editor.parties.newTitle")}
                footer={
                    <>
                        <Button color="secondary" size="lg" onClick={() => setDraft(null)}>
                            {t("action.cancel")}
                        </Button>
                        <Button size="lg" isLoading={save.pending} onClick={() => draft && save.run(draft)}>
                            {t("action.save")}
                        </Button>
                    </>
                }
            >
                {draft && (
                    <>
                        <Input label={t("editor.common.name")} size="lg" isRequired autoFocus value={draft.name} onChange={(v) => setDraft({ ...draft, name: v })} isInvalid={!!err.name} hint={err.name} />
                        {!draft.isSelf && (
                            <SelectField
                                label={t("editor.parties.kind")}
                                items={(["clearance_company", "partner", "other"] as const).map((k) => ({ id: k, label: PARTY_KIND_LABEL[k] }))}
                                value={draft.kind}
                                onChange={(v) => setDraft({ ...draft, kind: v as PartyKind })}
                            />
                        )}
                        <Input label={t("editor.common.phone")} size="lg" value={draft.phone} onChange={(v) => setDraft({ ...draft, phone: v })} inputClassName="[direction:ltr] text-end" />
                        <TextArea label={t("editor.common.notes")} rows={2} value={draft.notes} onChange={(v) => setDraft({ ...draft, notes: v })} />
                        {!draft.isSelf && (
                            <>
                                <Toggle
                                    size="md"
                                    label={t("editor.parties.defaultCompanyToggle")}
                                    hint={t("editor.parties.defaultCompanyHint")}
                                    isSelected={draft.isDefaultCompany}
                                    onChange={(v) => setDraft({ ...draft, isDefaultCompany: v })}
                                />
                                <Toggle size="md" label={t("editor.parties.activeToggle")} isSelected={draft.isActive} onChange={(v) => setDraft({ ...draft, isActive: v })} />
                            </>
                        )}
                    </>
                )}
            </AppDialog>
        </div>
    );
}
