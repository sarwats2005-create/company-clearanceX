import { ArrowCircleDownLeft, ArrowCircleUpRight, Settings01 } from "@untitledui/icons";
import Decimal from "decimal.js";
import type { Metadata } from "next";
import { AccountsHeader } from "@/components/app/accounts/accounts-header";
import { BalanceCards, lastPaidText, sideOf } from "@/components/app/accounts/balance-cards";
import { SummaryHero, type SummarySegment } from "@/components/app/accounts/traders-summary";
import { Button } from "@/components/base/buttons/button";
import { db } from "@/db";
import { PARTY_KIND_LABEL } from "@/features/accounts/model";
import { listPartyAccounts } from "@/features/accounts/queries";
import { getKindTotals } from "@/features/ledger/balances";
import { getSettingsRow } from "@/features/settings/service";
import { requireSession } from "@/lib/auth";
import { countAr, todayISO } from "@/lib/format";

export const metadata: Metadata = { title: "جهات خارجية" };

const partiesText = (n: number) => countAr(n, { one: "جهة واحدة", two: "جهتان", few: "جهات", many: "جهة", other: "جهة" });
const DOTS = ["bg-utility-yellow-400", "bg-utility-blue-400", "bg-utility-pink-400", "bg-utility-green-400", "bg-utility-orange-400", "bg-utility-purple-400"];

/**
 * الحسابات → الجهات (owner, 2026-11-30 redesign, same approach as التجار): a loud summary of what we owe the companies and
 * what they owe us, with a bar showing each company's share of what we owe (like a bank app's "where your money goes"),
 * then one card per company with its balance, the containers it paid for that are still open, and our last payment to it.
 */
export default async function PartiesAccountsPage() {
    await requireSession();
    const [rows, totals, settings] = await Promise.all([listPartyAccounts(db), getKindTotals(db, "party"), getSettingsRow(db)]);
    const today = todayISO();
    const rate = new Decimal(settings.defaultUsdIqdRate);
    // What we owe each company, in dinars at the default rate, to split the bar fairly across both currencies.
    const owed = rows
        .map((r) => ({ r, w: Decimal.max(new Decimal(r.balance.IQD).plus(new Decimal(r.balance.USD).mul(rate)).neg(), 0) }))
        .filter((x) => x.w.gt(0));
    const totalW = owed.reduce((s, x) => s.plus(x.w), new Decimal(0));
    const bar: SummarySegment[] = owed.map((x, i) => ({
        value: x.w.toNumber(),
        label: x.r.name,
        text: `${x.w.div(totalW).mul(100).toFixed(0)}%`,
        dot: DOTS[i % DOTS.length],
    }));
    const weOweCount = rows.filter((r) => sideOf(r.balance) === "weOwe").length;
    const owesUsCount = rows.filter((r) => sideOf(r.balance) === "owesUs").length;

    return (
        <div className="flex flex-col gap-8 md:gap-10">
            <AccountsHeader
                current="parties"
                description="الشركات والشركاء الذين يدفعون عنا. «لهم علينا» ما ندفعه لهم، «لنا عليهم» ما يرجعونه لنا."
                actions={
                    <Button size="lg" color="secondary" href="/settings/parties" iconLeading={<Settings01 data-icon aria-hidden="true" />}>
                        إدارة الجهات
                    </Button>
                }
            />
            <SummaryHero
                label="ملخص حسابات الجهات"
                title="حسابات الجهات الخارجية"
                count={partiesText(rows.length)}
                sides={[
                    {
                        icon: ArrowCircleUpRight,
                        label: "علينا للجهات",
                        amounts: totals.negative,
                        sub: weOweCount ? `${partiesText(weOweCount)} ندفع لها` : "لا شيء علينا الآن",
                    },
                    {
                        icon: ArrowCircleDownLeft,
                        label: "لنا على الجهات",
                        amounts: totals.positive,
                        sub: owesUsCount ? `${partiesText(owesUsCount)} ترجع لنا` : "لا شيء لنا الآن",
                    },
                ]}
                bar={bar}
            />
            {rows.length ? (
                <section aria-labelledby="parties-title" className="flex flex-col gap-3">
                    <h2 id="parties-title" className="text-lg font-semibold text-primary">
                        كل جهة وحسابها
                    </h2>
                    <BalanceCards
                        kind="party"
                        label="أرصدة الجهات"
                        items={rows.map((r) => ({
                            id: r.id,
                            href: `/accounts/parties/${r.id}`,
                            name: r.name,
                            detail: `${PARTY_KIND_LABEL[r.kind]}${r.isActive ? "" : " · موقوفة"}`,
                            activeContainers: r.activeContainers,
                            balance: r.balance,
                            isInactive: !r.isActive,
                            footer: lastPaidText(r.lastPaidOn, today, "آخر دفعة لهم"),
                        }))}
                    />
                </section>
            ) : (
                <div className="flex flex-col items-center gap-2 surface py-16 text-center">
                    <p className="text-lg font-semibold text-primary">لا توجد جهات بعد</p>
                    <p className="text-md text-tertiary">أضف شركة التخليص أو الشريك من الإعدادات.</p>
                </div>
            )}
        </div>
    );
}
