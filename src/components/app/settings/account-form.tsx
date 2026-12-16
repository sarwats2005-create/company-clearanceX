"use client";

import { useState } from "react";
import { AnimatedLogout } from "@/components/app/animated-icons";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { logoutAction } from "@/features/auth/actions";
import { changePasswordAction } from "@/features/settings/actions";
import { useAction } from "@/hooks/use-action";
import { t } from "@/lib/i18n";

export function AccountForm({ name, username }: { name: string; username: string }) {
    const [current, setCurrent] = useState("");
    const [next, setNext] = useState("");
    const save = useAction(changePasswordAction, {
        success: t("editor.account.passwordChanged"),
        onSuccess: () => {
            setCurrent("");
            setNext("");
        },
    });
    const err = save.fieldErrors;

    return (
        <div className="surface flex max-w-2xl flex-col gap-8 p-5 md:p-6">
            <dl className="grid grid-cols-[auto_1fr] gap-x-8 gap-y-3 text-md">
                <dt className="text-tertiary">{t("editor.account.name")}</dt>
                <dd className="text-primary">{name}</dd>
                <dt className="text-tertiary">{t("editor.account.username")}</dt>
                <dd className="text-primary">
                    <bdi>{username}</bdi>
                </dd>
            </dl>
            <form
                className="flex flex-col gap-5 border-t border-secondary pt-6"
                onSubmit={(e) => {
                    e.preventDefault();
                    save.run({ current, next });
                }}
            >
                <h3 className="text-md font-semibold text-primary">{t("editor.account.heading")}</h3>
                <Input type="password" label={t("editor.account.current")} size="lg" autoComplete="current-password" value={current} onChange={setCurrent} isInvalid={!!err.current} hint={err.current} />
                <Input
                    type="password"
                    label={t("editor.account.next")}
                    size="lg"
                    autoComplete="new-password"
                    value={next}
                    onChange={setNext}
                    isInvalid={!!err.next}
                    hint={err.next ?? t("editor.account.nextHint")}
                />
                <div>
                    <Button type="submit" size="lg" isLoading={save.pending} isDisabled={!current || !next}>
                        {t("editor.account.changeButton")}
                    </Button>
                </div>
            </form>
            <form action={logoutAction} className="border-t border-secondary pt-6">
                <Button type="submit" color="secondary-destructive" size="lg" iconLeading={AnimatedLogout}>
                    {t("nav.logout")}
                </Button>
            </form>
        </div>
    );
}
