import { t } from "@/lib/i18n";

/** Lightweight loading state while a page's data loads (Next.js loading.js convention). */
export default function AppLoading() {
    return (
        <div role="status" aria-live="polite" aria-busy="true" className="flex flex-col gap-6">
            <span className="sr-only">{t("boundary.loading")}</span>
            <div className="h-9 w-52 animate-pulse rounded-xl bg-secondary" />
            <div className="grid gap-4 md:grid-cols-2">
                <div className="surface h-36 animate-pulse" />
                <div className="surface h-36 animate-pulse" />
            </div>
            <div className="surface h-64 animate-pulse" />
        </div>
    );
}
