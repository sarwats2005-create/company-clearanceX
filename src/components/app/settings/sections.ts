import type { FC, SVGProps } from "react";
import { Anchor, Building07, ClockCheck, ClockRewind, Container, CurrencyDollarCircle, Lock01, MarkerPin01, Receipt, ReceiptCheck, Safe, Tag01, Type01, Users01 } from "@untitledui/icons";
import type { TileColor } from "@/components/app/icon-tile";
import { t } from "@/lib/i18n";

export interface SettingsSection {
    slug: string;
    title: string;
    description: string;
    icon: FC<SVGProps<SVGSVGElement>>;
    color: TileColor;
}

export interface SettingsGroup {
    title: string;
    sections: SettingsSection[];
}

/**
 * Settings in small groups, each item with its own colored icon (like a phone's Settings app, which this
 * owner already knows how to use). Titles and descriptions live in src/messages/ar.json.
 */
export const SETTINGS_GROUPS: SettingsGroup[] = [
    {
        title: t("settings.groups.companyMoney"),
        sections: [
            { slug: "company", title: t("settings.sections.company.title"), description: t("settings.sections.company.description"), icon: Building07, color: "brand" },
            { slug: "vaults", title: t("settings.sections.vaults.title"), description: t("settings.sections.vaults.description"), icon: Safe, color: "gold" },
            { slug: "currency", title: t("settings.sections.currency.title"), description: t("settings.sections.currency.description"), icon: CurrencyDollarCircle, color: "green" },
            { slug: "receipts", title: t("settings.sections.receipts.title"), description: t("settings.sections.receipts.description"), icon: ReceiptCheck, color: "teal" },
        ],
    },
    {
        title: t("settings.groups.expenses"),
        sections: [
            { slug: "charge-types", title: t("settings.sections.chargeTypes.title"), description: t("settings.sections.chargeTypes.description"), icon: Receipt, color: "pink" },
            { slug: "parties", title: t("settings.sections.parties.title"), description: t("settings.sections.parties.description"), icon: Users01, color: "purple" },
            { slug: "expense-categories", title: t("settings.sections.expenseCategories.title"), description: t("settings.sections.expenseCategories.description"), icon: Tag01, color: "red" },
        ],
    },
    {
        title: t("settings.groups.containers"),
        sections: [
            { slug: "shipping-lines", title: t("settings.sections.shippingLines.title"), description: t("settings.sections.shippingLines.description"), icon: Anchor, color: "blue" },
            { slug: "ports", title: t("settings.sections.ports.title"), description: t("settings.sections.ports.description"), icon: MarkerPin01, color: "sky" },
            { slug: "sizes", title: t("settings.sections.sizes.title"), description: t("settings.sections.sizes.description"), icon: Container, color: "orange" },
        ],
    },
    {
        title: t("settings.groups.protection"),
        sections: [
            { slug: "restore", title: t("settings.sections.restore.title"), description: t("settings.sections.restore.description"), icon: ClockRewind, color: "teal" },
            { slug: "audit", title: t("audit.title"), description: t("audit.description"), icon: ClockCheck, color: "gray" },
        ],
    },
    {
        title: t("settings.groups.deviceAccount"),
        sections: [
            { slug: "display", title: t("settings.sections.display.title"), description: t("settings.sections.display.description"), icon: Type01, color: "indigo" },
            { slug: "account", title: t("settings.sections.account.title"), description: t("settings.sections.account.description"), icon: Lock01, color: "gray" },
        ],
    },
];

/** Every settings page, in display order. */
export const SETTINGS_SECTIONS: SettingsSection[] = SETTINGS_GROUPS.flatMap((g) => g.sections);
