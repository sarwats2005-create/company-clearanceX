import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";

/** الحسابات opens on the companies; traders have their own page since 2026-11-30. */
export default async function AccountsPage() {
    await requireSession();
    redirect("/accounts/parties");
}
