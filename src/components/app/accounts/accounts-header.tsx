import type { ReactNode } from "react";
import { Building07, Safe } from "@untitledui/icons";
import { IconTile } from "@/components/app/icon-tile";
import type { AccountSegment } from "@/features/accounts/model";

const HEAD = {
    parties: { title: "جهات خارجية", icon: Building07, color: "purple" },
    vaults: { title: "القاصات", icon: Safe, color: "gold" },
} as const;

/**
 * Page title for the external parties (جهات خارجية) and the vaults list. Owner, 2026-12-05: "الحسابات" is renamed
 * "جهات خارجية" and the vaults are no longer a tab there; they live under «القاصة» (the vault page links to them).
 */
export function AccountsHeader({
    current,
    description,
    actions,
}: {
    current: Exclude<AccountSegment, "traders">;
    description: ReactNode;
    actions?: ReactNode;
}) {
    const h = HEAD[current];
    return (
        <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="flex min-w-0 items-center gap-3.5">
                <IconTile icon={h.icon} color={h.color} size="lg" />
                <div className="flex min-w-0 flex-col gap-0.5">
                    <h1 className="text-display-xs font-semibold text-primary">{h.title}</h1>
                    <p className="text-md text-tertiary">{description}</p>
                </div>
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2 md:shrink-0">{actions}</div>}
        </header>
    );
}
