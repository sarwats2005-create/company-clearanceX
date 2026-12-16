"use client";

import { useEffect } from "react";
import { t } from "@/lib/i18n";
import { logError } from "@/lib/logger";

/** Catches errors in the root layout itself. It must render its own html/body, so styles are inline. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
    useEffect(() => {
        logError("root", error);
    }, [error]);

    return (
        <html lang="ar" dir="rtl">
            <body
                style={{
                    margin: 0,
                    minHeight: "100vh",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: "#f3f6fc",
                    color: "#181d27",
                    fontFamily: "system-ui, sans-serif",
                    padding: 24,
                }}
            >
                <main
                    role="alert"
                    style={{
                        maxWidth: 420,
                        width: "100%",
                        textAlign: "center",
                        background: "#fff",
                        borderRadius: 20,
                        padding: 28,
                        boxShadow: "0 8px 24px rgba(16, 24, 40, 0.08)",
                    }}
                >
                    <h1 style={{ fontSize: 20, fontWeight: 600, margin: "0 0 8px" }}>{t("boundary.title")}</h1>
                    <p style={{ fontSize: 15, lineHeight: 1.6, color: "#535862", margin: "0 0 18px" }}>{t("boundary.message")}</p>
                    <button
                        type="button"
                        onClick={() => retry()}
                        style={{
                            minHeight: 48,
                            padding: "0 24px",
                            borderRadius: 12,
                            border: 0,
                            background: "#163e7c",
                            color: "#fff",
                            fontSize: 16,
                            fontWeight: 600,
                            cursor: "pointer",
                        }}
                    >
                        {t("boundary.retry")}
                    </button>
                </main>
            </body>
        </html>
    );
}
