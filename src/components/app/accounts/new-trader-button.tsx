"use client";

import { useEffect, useState } from "react";
import { AnimatedUserAdd } from "@/components/app/animated-icons";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { NewTraderDialog } from "@/components/app/quick-add-dialogs";
import { Button } from "@/components/base/buttons/button";

/**
 * "تاجر جديد" (PRD §8.8): the quick dialog, then straight to the new trader's page. A white button: the blue "+ جديد" in
 * the top bar is the one main button on every screen (owner, 2026-11-30), and its menu opens this dialog with ?new=1.
 */
export function NewTraderButton() {
    const [open, setOpen] = useState(false);
    const router = useRouter();
    const pathname = usePathname();
    const params = useSearchParams();
    useEffect(() => {
        if (params.get("new") !== "1") return;
        setOpen(true);
        router.replace(pathname, { scroll: false });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [params]);
    return (
        <>
            <Button size="lg" color="secondary" iconLeading={AnimatedUserAdd} onClick={() => setOpen(true)}>
                تاجر جديد
            </Button>
            <NewTraderDialog initialName="" isOpen={open} onOpenChange={setOpen} onCreated={(t) => router.push(`/accounts/traders/${t.id}`)} />
        </>
    );
}
