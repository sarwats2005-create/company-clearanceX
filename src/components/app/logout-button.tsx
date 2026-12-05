"use client";

import { AnimatedLogout } from "@/components/app/animated-icons";
import { IconButton } from "@/components/app/icon-button";
import { Button } from "@/components/base/buttons/button";
import { logoutAction } from "@/features/auth/actions";

export function LogoutIconButton({ onDark = false }: { onDark?: boolean }) {
    return (
        <form action={logoutAction}>
            <IconButton type="submit" icon={AnimatedLogout} label="تسجيل الخروج" tone={onDark ? "onDark" : "default"} />
        </form>
    );
}

export function LogoutButton() {
    return (
        <form action={logoutAction}>
            <Button type="submit" color="secondary" size="lg" iconLeading={AnimatedLogout} className="w-full">
                تسجيل الخروج
            </Button>
        </form>
    );
}
