import { User01 } from "@untitledui/icons";
import { CardTitle, IconTile } from "@/components/app/icon-tile";
import type { Currency } from "@/db/schema";
import { SLUG_BY_KIND } from "@/features/money/form-model";
import { t } from "@/lib/i18n";
import { cx } from "@/utils/cx";
import { MONEY_KIND_META } from "./money-kinds";

const KINDS = ["deposit", "withdraw"] as const;

/**
 * "أموالي الشخصية": the owner's own money in (إيداع) and out (سحب) of this vault. Lives on the vault page only
 * (owner, 2026-11-30), with the vault and currency already picked.
 */
export function PersonalMoneyCard({ vaultId, currency }: { vaultId: string; currency: Currency }) {
    return (
        <section aria-labelledby="personal-title" className="flex flex-col gap-4 surface p-4 md:p-6">
            <CardTitle id="personal-title" icon={User01} color="sky" title={t("moneyUi.personal.title")} hint={t("moneyUi.personal.hint")} />
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {KINDS.map((k) => (
                    <li key={k}>
                        <a
                            href={`/money/new/${SLUG_BY_KIND[k]}?vault=${vaultId}&currency=${currency}`}
                            className={cx(
                                "flex min-h-20 items-center gap-4 rounded-2xl p-4 ring-1 outline-focus-ring transition-[box-shadow,transform] duration-150 ease-smooth ring-inset focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.98]",
                                k === "deposit" ? "bg-success-primary ring-utility-green-200" : "bg-error-primary ring-utility-red-200",
                            )}
                        >
                            <IconTile icon={MONEY_KIND_META[k].icon} color={k === "deposit" ? "green" : "red"} size="lg" />
                            <span className="flex min-w-0 flex-col gap-0.5">
                                <span className="text-lg font-semibold text-primary">{MONEY_KIND_META[k].title}</span>
                                <span className="text-md text-tertiary">{MONEY_KIND_META[k].hint}</span>
                            </span>
                        </a>
                    </li>
                ))}
            </ul>
        </section>
    );
}
