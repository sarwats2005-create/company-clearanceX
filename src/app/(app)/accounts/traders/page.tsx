import { User01 } from "@untitledui/icons";
import type { Metadata } from "next";
import { BalanceCards, sideOf } from "@/components/app/accounts/balance-cards";
import { NewTraderButton } from "@/components/app/accounts/new-trader-button";
import { type TraderShow, TradersFilters } from "@/components/app/accounts/traders-filters";
import { type TraderCounts, TradersSummary } from "@/components/app/accounts/traders-summary";
import { PageHeader } from "@/components/app/page-header";
import { db } from "@/db";
import { type TraderAccountRow, listTraderAccounts } from "@/features/accounts/queries";
import { getKindTotals } from "@/features/ledger/balances";
import { requireSession } from "@/lib/auth";
import { daysBetween, daysText, formatDate, todayISO, tradersText } from "@/lib/format";

export const metadata: Metadata = { title: "التجار" };

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
const SHOWS: TraderShow[] = ["all", "owes", "credit", "settled"];
const SIDE_OF_SHOW = { owes: "owesUs", credit: "weOwe", settled: "settled" } as const;

function countsOf(rows: TraderAccountRow[]): TraderCounts {
    const c = { all: rows.length, owes: 0, credit: 0, settled: 0 };
    for (const r of rows) {
        const s = sideOf(r.balance);
        if (s === "owesUs") c.owes++;
        else if (s === "weOwe") c.credit++;
        else c.settled++;
    }
    return c;
}

function lastPaid(on: string | null, today: string) {
    if (!on) return "لم يدفع أي دفعة بعد";
    const d = daysBetween(on, today);
    return (
        <>
            آخر دفعة <bdi className="num">{formatDate(on)}</bdi>
            <span aria-hidden="true">·</span>
            {d <= 0 ? "اليوم" : `قبل ${daysText(d)}`}
        </>
    );
}

/**
 * التجار (owner, 2026-11-30 redesign): a loud summary card on top (what they owe us, what we hold for them, and how many
 * owe / have credit / are settled), status chips with counts, then one card per trader with his colour initial, his
 * balance in big figures and when he last paid. Those who owe come first.
 */
export default async function TradersAccountsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    await requireSession();
    const sp = await searchParams;
    const q = one(sp.q)?.trim().slice(0, 100) || undefined;
    // ?debts=1 is the old link (home page card): the same as "عليهم دين".
    const show: TraderShow = one(sp.debts) === "1" ? "owes" : (SHOWS.find((s) => s === one(sp.show)) ?? "all");
    const [everyone, found, totals] = await Promise.all([listTraderAccounts(db, {}), q ? listTraderAccounts(db, { q }) : null, getKindTotals(db, "trader")]);
    const searched = found ?? everyone;
    const rows = show === "all" ? searched : searched.filter((r) => sideOf(r.balance) === SIDE_OF_SHOW[show]);
    const today = todayISO();

    return (
        <div className="flex flex-col gap-6 md:gap-8">
            <PageHeader
                icon={User01}
                iconColor="green"
                title="التجار"
                description="رصيد كل تاجر بالدولار والدينار. من عليه دين أولاً. اضغط على التاجر لفتح حسابه."
                actions={<NewTraderButton />}
            />
            <TradersSummary owed={totals.positive} held={totals.negative} counts={countsOf(everyone)} />
            <section aria-labelledby="traders-title" className="flex flex-col gap-4">
                <h2 id="traders-title" className="sr-only">
                    التجار
                </h2>
                <TradersFilters q={q} show={show} counts={countsOf(searched)} />
                {rows.length ? (
                    <>
                        <BalanceCards
                            kind="trader"
                            label="أرصدة التجار"
                            items={rows.map((r) => ({
                                id: r.id,
                                href: `/accounts/traders/${r.id}`,
                                name: r.name,
                                detail: r.city ?? undefined,
                                activeContainers: r.activeContainers,
                                balance: r.balance,
                                footer: lastPaid(r.lastPaidOn, today),
                            }))}
                        />
                        <p className="text-sm text-tertiary">{tradersText(rows.length)}</p>
                    </>
                ) : (
                    <div className="flex flex-col items-center gap-2 surface py-16 text-center">
                        <p className="text-lg font-semibold text-primary">{q || show !== "all" ? "لا يوجد تاجر هنا" : "لا يوجد تجار بعد"}</p>
                        <p className="text-md text-tertiary">
                            {q || show !== "all" ? "جرّب اسماً آخر، أو اختر «الكل»." : "أضف التاجر من هنا، أو من نموذج الحاوية عند تسجيل أول حاوية له."}
                        </p>
                    </div>
                )}
            </section>
        </div>
    );
}
