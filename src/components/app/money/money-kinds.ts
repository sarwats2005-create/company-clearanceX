import type { FC, SVGProps } from "react";
import { ArrowCircleDown, ArrowCircleUp, Building07, CoinsSwap01, Receipt, SwitchHorizontal01, User01 } from "@untitledui/icons";
import type { TileColor } from "@/components/app/icon-tile";
import type { EntryType, ReceiptKind } from "@/db/schema";
import type { MoneyKind } from "@/features/money/schemas";
import { t } from "@/lib/i18n";

export type MoneyGroup = "in" | "out" | "internal";

export const MONEY_KIND_META: Record<MoneyKind, { title: string; hint: string; icon: FC<SVGProps<SVGSVGElement>>; group: MoneyGroup; color: TileColor }> = {
    receive_trader: { title: t("moneyKind.meta.receive_trader.title"), hint: t("moneyKind.meta.receive_trader.hint"), icon: User01, group: "in", color: "green" },
    receive_party: { title: t("moneyKind.meta.receive_party.title"), hint: t("moneyKind.meta.receive_party.hint"), icon: Building07, group: "in", color: "teal" },
    deposit: { title: t("moneyKind.meta.deposit.title"), hint: t("moneyKind.meta.deposit.hint"), icon: ArrowCircleDown, group: "in", color: "sky" },
    pay_party: { title: t("moneyKind.meta.pay_party.title"), hint: t("moneyKind.meta.pay_party.hint"), icon: Building07, group: "out", color: "red" },
    pay_trader: { title: t("moneyKind.meta.pay_trader.title"), hint: t("moneyKind.meta.pay_trader.hint"), icon: User01, group: "out", color: "orange" },
    withdraw: { title: t("moneyKind.meta.withdraw.title"), hint: t("moneyKind.meta.withdraw.hint"), icon: ArrowCircleUp, group: "out", color: "pink" },
    expense: { title: t("moneyKind.meta.expense.title"), hint: t("moneyKind.meta.expense.hint"), icon: Receipt, group: "out", color: "purple" },
    transfer: { title: t("moneyKind.meta.transfer.title"), hint: t("moneyKind.meta.transfer.hint"), icon: SwitchHorizontal01, group: "internal", color: "blue" },
    exchange: { title: t("moneyKind.meta.exchange.title"), hint: t("moneyKind.meta.exchange.hint"), icon: CoinsSwap01, group: "internal", color: "indigo" },
};

export const MONEY_GROUPS: { group: MoneyGroup; title: string; kinds: MoneyKind[] }[] = [
    { group: "in", title: t("moneyKind.group.in"), kinds: ["receive_trader"] },
    { group: "out", title: t("moneyKind.group.out"), kinds: ["pay_party", "expense"] },
    { group: "internal", title: t("moneyKind.group.internal"), kinds: ["exchange"] },
];

/** Money direction: green in, red out, blue between vaults (PRD §8.7), as a strip or a dot. */
export const GROUP_TILE: Record<MoneyGroup, TileColor> = { in: "green", out: "red", internal: "blue" };
export const GROUP_COLOR: Record<MoneyGroup, string> = { in: "bg-success-solid", out: "bg-error-solid", internal: "bg-utility-blue-500" };

export const RECEIPT_KIND_GROUP: Record<ReceiptKind, MoneyGroup> = { in: "in", out: "out", transfer: "internal", exchange: "internal" };
export const RECEIPT_KIND_LABEL: Record<ReceiptKind, string> = { in: t("moneyKind.receipt.in"), out: t("moneyKind.receipt.out"), transfer: t("moneyKind.receipt.transfer"), exchange: t("moneyKind.receipt.exchange") };

export const ENTRY_TYPE_LABEL: Record<EntryType, string> = {
    container_charge: t("moneyKind.entry.container_charge"),
    receive_from_trader: t("moneyKind.entry.receive_from_trader"),
    receive_from_party: t("moneyKind.entry.receive_from_party"),
    pay_party: t("moneyKind.entry.pay_party"),
    pay_trader: t("moneyKind.entry.pay_trader"),
    deposit: t("moneyKind.entry.deposit"),
    withdraw: t("moneyKind.entry.withdraw"),
    transfer: t("moneyKind.entry.transfer"),
    exchange: t("moneyKind.entry.exchange"),
    general_expense: t("moneyKind.entry.general_expense"),
    opening_balance: t("moneyKind.entry.opening_balance"),
    trader_party_offset: t("moneyKind.entry.trader_party_offset"),
    reversal: t("moneyKind.entry.reversal"),
    revision: t("moneyKind.entry.revision"),
};

/** A balance as plain words for a picker's second line (shared with statements). */
export { balanceWords } from "@/features/accounts/model";
