import { createHash } from "node:crypto";
import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans_Arabic } from "next/font/google";
import { cookies, headers } from "next/headers";
import { getCompanySettings } from "@/features/settings/queries";
import { AppProviders } from "@/providers/app-providers";
import "@/styles/globals.css";
import { cx } from "@/utils/cx";
import { t } from "@/lib/i18n";
import { TEXT_SIZE_COOKIE, parseTextSize } from "@/lib/text-size";

const plexArabic = IBM_Plex_Sans_Arabic({
    subsets: ["arabic", "latin"],
    weight: ["400", "500", "600"],
    display: "swap",
    variable: "--font-plex-arabic",
});

const plexMono = IBM_Plex_Mono({
    subsets: ["latin"],
    weight: ["400", "500", "600"],
    display: "swap",
    variable: "--font-plex-mono",
});

export async function generateMetadata(): Promise<Metadata> {
    let iconVersion = "default";
    let companyName = t("app.name");
    try {
        const company = await getCompanySettings();
        companyName = company.name || companyName;
        if (company.logo) {
            iconVersion = createHash("sha1").update(company.logo).digest("hex").slice(0, 10);
        }
    } catch {
        // Keep default metadata if DB is unavailable.
    }
    const iconUrl = `/api/company-icon?v=${iconVersion}`;
    return {
        title: { default: companyName, template: `%s · ${companyName}` },
        description: t("app.tagline"),
        icons: {
            icon: iconUrl,
            shortcut: iconUrl,
            apple: iconUrl,
        },
    };
}

export const viewport: Viewport = {
    themeColor: "#1E3A8A",
    colorScheme: "light",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
    const textSize = parseTextSize((await cookies()).get(TEXT_SIZE_COOKIE)?.value);
    // Set by src/proxy.ts with the Content-Security-Policy; inline scripts must carry it to run.
    const nonce = (await headers()).get("x-nonce") ?? undefined;

    return (
        <html lang="ar" dir="rtl" data-text-size={textSize} className="light-mode" suppressHydrationWarning>
            <body className={cx(plexArabic.variable, plexMono.variable, "bg-primary text-primary antialiased")}>
                <AppProviders nonce={nonce}>{children}</AppProviders>
            </body>
        </html>
    );
}
