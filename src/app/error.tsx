"use client";

import { useEffect } from "react";
import { AlertTriangle } from "@untitledui/icons";
import { Button } from "@/components/base/buttons/button";
import { t } from "@/lib/i18n";
import { logError } from "@/lib/logger";

/** Catches unexpected errors in any page (Next.js 16: error is unknown, retry re-fetches the page). */
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
    useEffect(() => {
        logError("page", error);
    }, [error]);

    const digest = error instanceof Error && "digest" in error ? (error as Error & { digest?: string }).digest : undefined;

    return (
        <main className="flex min-h-[60dvh] items-center justify-center px-4 py-10">
            <section role="alert" className="surface flex w-full max-w-md flex-col items-center gap-4 p-7 text-center">
                <span className="flex size-14 items-center justify-center rounded-2xl bg-error-secondary text-error-primary">
                    <AlertTriangle className="size-7" aria-hidden="true" />
                </span>
                <h1 className="text-xl font-semibold text-primary">{t("boundary.title")}</h1>
                <p className="text-md text-tertiary">{t("boundary.message")}</p>
                {digest && (
                    <p className="text-sm text-quaternary">
                        {t("boundary.code")} <bdi className="num">{digest}</bdi>
                    </p>
                )}
                <Button size="lg" onClick={() => retry()}>
                    {t("boundary.retry")}
                </Button>
            </section>
        </main>
    );
}
