import type { ReactNode } from "react";
import { BottomNav } from "@/components/app/bottom-nav";
import { GlobalSearch } from "@/components/app/global-search";
import { LogoutButton, LogoutIconButton } from "@/components/app/logout-button";
import { MobileHeader } from "@/components/app/mobile-header";
import { NewMenu } from "@/components/app/new-menu";
import { Sidebar } from "@/components/app/sidebar";
import { getCompanySettings } from "@/features/settings/queries";
import { requireSession } from "@/lib/auth";

export default async function AppLayout({ children }: { children: ReactNode }) {
    const [session, company] = await Promise.all([requireSession(), getCompanySettings()]);

    return (
        <div className="relative isolate min-h-dvh bg-app">
            <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 bg-grid" />
            <Sidebar companyName={company.name} companyLogo={company.logo} userName={session.name} footer={<LogoutIconButton onDark />} />
            <MobileHeader companyName={company.name} companyLogo={company.logo} search={<GlobalSearch variant="icon" />} />
            <div className="lg:ps-[17.5rem] print:ps-0">
                <div className="no-print hidden items-center justify-between gap-3 px-8 pt-6 lg:flex">
                    <GlobalSearch variant="bar" />
                    <NewMenu />
                </div>
                <main className="mx-auto w-full max-w-[1280px] px-4 pt-5 pb-32 md:px-6 lg:px-8 lg:pt-6 lg:pb-12 print:max-w-none print:p-0">{children}</main>
            </div>
            <BottomNav moreFooter={<LogoutButton />} />
        </div>
    );
}
