import { Settings01 } from "@untitledui/icons";
import type { Metadata } from "next";
import { AccountsHeader } from "@/components/app/accounts/accounts-header";
import { AmountsLine, BalanceBand } from "@/components/app/accounts/balance-band";
import { BalanceCards } from "@/components/app/accounts/balance-cards";
import { Button } from "@/components/base/buttons/button";
import { db } from "@/db";
import { PARTY_KIND_LABEL } from "@/features/accounts/model";
import { listPartyAccounts } from "@/features/accounts/queries";
import { getKindTotals } from "@/features/ledger/balances";
import { requireSession } from "@/lib/auth";

export const metadata: Metadata = { title: "حسابات الجهات" };

export default async function PartiesAccountsPage() {
    await requireSession();
    const [rows, totals] = await Promise.all([listPartyAccounts(db), getKindTotals(db, "party")]);

    return (
        <div className="flex flex-col gap-8">
            <AccountsHeader
                current="parties"
                description="رصيد كل شركة في بطاقة كبيرة: «لهم علينا» ما ندفعه لهم، «لنا عليهم» ما يرجعونه لنا."
                actions={
                    <Button size="lg" color="secondary" href="/settings/parties" iconLeading={<Settings01 data-icon aria-hidden="true" />}>
                        إدارة الجهات
                    </Button>
                }
            />
            <BalanceBand
                title="المجموع"
                items={[
                    { label: "المستحق للجهات علينا", value: <AmountsLine amounts={totals.negative} tone="text-success-primary" /> },
                    { label: "المستحق لنا على الجهات", value: <AmountsLine amounts={totals.positive} tone="text-error-primary" /> },
                ]}
            />
            {rows.length ? (
                <BalanceCards
                    kind="party"
                    label="أرصدة الجهات"
                    items={rows.map((r) => ({
                        id: r.id,
                        href: `/accounts/parties/${r.id}`,
                        name: r.name,
                        detail: `${PARTY_KIND_LABEL[r.kind]}${r.isActive ? "" : " · موقوفة"}`,
                        balance: r.balance,
                        isInactive: !r.isActive,
                    }))}
                />
            ) : (
                <div className="flex flex-col items-center gap-2 surface py-16 text-center">
                    <p className="text-lg font-semibold text-primary">لا توجد جهات بعد</p>
                    <p className="text-md text-tertiary">أضف شركة التخليص أو الشريك من الإعدادات.</p>
                </div>
            )}
        </div>
    );
}
