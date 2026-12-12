import { File06, InfoCircle, Safe } from "@untitledui/icons";
import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ParentLink } from "@/components/app/accounts/balance-band";
import { StatementSection } from "@/components/app/accounts/statement-section";
import { EditVaultButton } from "@/components/app/accounts/vault-dialog";
import { VAULT_KIND_ICON } from "@/components/app/accounts/vault-kinds";
import { LinkTabs } from "@/components/app/link-tabs";
import { MONEY_KIND_META } from "@/components/app/money/money-kinds";
import { PersonalMoneyCard } from "@/components/app/money/personal-money-card";
import { PageHeader } from "@/components/app/page-header";
import { VaultHero } from "@/components/app/vault-hero";
import { Button } from "@/components/base/buttons/button";
import { db } from "@/db";
import { type Currency, vaults } from "@/db/schema";
import { defaultCurrency, parseStatementParams, vaultSubtitle } from "@/features/accounts/model";
import { getStatementTarget, getVaultAccount } from "@/features/accounts/queries";
import { SLUG_BY_KIND } from "@/features/money/form-model";
import { type MoneyKind, OWNER_VAULT_KINDS } from "@/features/money/schemas";
import { requireSession } from "@/lib/auth";
import { todayISO } from "@/lib/format";
import { isUuid } from "@/lib/ids";
import { cx } from "@/utils/cx";

type Params = Promise<{ id: string }>;
type Search = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
    const { id } = await params;
    if (!isUuid(id)) return { title: "القاصة" };
    const [row] = await db.select({ name: vaults.name }).from(vaults).where(eq(vaults.id, id));
    return { title: row ? row.name : "القاصة" };
}

/** Deposit and withdraw live in the "أموالي الشخصية" card below the header (owner, 2026-11-30). */
const QUICK: MoneyKind[] = ["exchange"];
const SHORT: Partial<Record<MoneyKind, string>> = { transfer: "تحويل", exchange: "تصريف" };
const IN_WORDS: Record<Currency, string> = { USD: "بالدولار", IQD: "بالدينار" };
const TONE = { in: "in", out: "out", internal: "between" } as const;

/** Vault page: the balance big and loud, a round تصريف action, then its movements. */
export default async function VaultAccountPage({ params, searchParams }: { params: Params; searchParams: Search }) {
    await requireSession();
    const { id } = await params;
    if (!isUuid(id)) notFound();
    const [account, target] = await Promise.all([getVaultAccount(db, id), getStatementTarget(db, "vaults", id)]);
    if (!account || !target) notFound();
    const { vault, balance } = account;
    const raw = await searchParams;
    const sp = parseStatementParams(raw, todayISO());
    const currency = defaultCurrency(vault.allowedCurrencies, balance, sp.currency);
    const hasPersonal = vault.isActive && OWNER_VAULT_KINDS.includes(vault.kind);
    const tabs = [
        { key: "statement", label: "حركة القاصة", icon: File06 },
        { key: "info", label: "ملاحظات", icon: InfoCircle },
    ];
    const tab = tabs.find((t) => t.key === raw.tab)?.key ?? "statement";
    const base = `/accounts/vaults/${id}`;

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                icon={VAULT_KIND_ICON[vault.kind]}
                iconColor="gold"
                eyebrow={<ParentLink href="/accounts/vaults">القاصات</ParentLink>}
                title={vault.name}
                description={
                    <span className="inline-flex flex-wrap items-center gap-x-4 gap-y-1">
                        <span>{vaultSubtitle(vault)}</span>
                        {!vault.isActive && <span className="text-error-primary">موقوفة</span>}
                    </span>
                }
                actions={
                    <>
                        <Button size="lg" color="secondary" href="/accounts/vaults" iconLeading={<Safe data-icon aria-hidden="true" />}>
                            كل القاصات
                        </Button>
                        <EditVaultButton vault={vault} />
                    </>
                }
            />

            <VaultHero
                title={vault.name}
                subtitle={vault.isActive ? "الرصيد الحالي" : "موقوفة"}
                amounts={vault.allowedCurrencies.map((c) => ({ label: IN_WORDS[c], amount: balance[c], currency: c }))}
                actions={
                    vault.isActive
                        ? QUICK.map((k) => ({
                              href: `/money/new/${SLUG_BY_KIND[k]}?vault=${id}&currency=${currency}`,
                              label: SHORT[k] ?? MONEY_KIND_META[k].title,
                              icon: MONEY_KIND_META[k].icon,
                              tone: TONE[MONEY_KIND_META[k].group],
                          }))
                        : []
                }
            />

            {hasPersonal && <PersonalMoneyCard vaultId={vault.id} currency={currency} />}

            <LinkTabs
                id="tabs"
                label="أقسام القاصة"
                items={tabs.map((t) => ({
                    href: t.key === "statement" ? `${base}#tabs` : `${base}?tab=${t.key}#tabs`,
                    label: t.label,
                    icon: t.icon,
                    isActive: tab === t.key,
                }))}
            />

            {tab === "statement" && <StatementSection target={target} params={sp} />}
            {tab === "info" && (
                <p className={cx("surface px-5 py-4 text-md whitespace-pre-line", vault.notes ? "text-secondary" : "text-quaternary")}>
                    {vault.notes || "لا توجد ملاحظات."}
                </p>
            )}
        </div>
    );
}
