import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { getCompanySettings } from "@/features/settings/queries";

export const dynamic = "force-dynamic";

/** Serves the company logo uploaded in Settings as the app favicon, falling back to public/default-icon.png. */
export async function GET() {
    try {
        const company = await getCompanySettings();
        const match = company.logo ? /^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/.exec(company.logo) : null;
        if (match) {
            const bytes = Buffer.from(match[2], "base64");
            return new Response(bytes, {
                headers: {
                    "Content-Type": match[1],
                    "Cache-Control": "no-store, must-revalidate",
                },
            });
        }
    } catch {
        // Fall back to the default icon if settings cannot be read.
    }

    const fallback = await readFile(join(process.cwd(), "public", "default-icon.png"));
    return new Response(fallback, {
        headers: {
            "Content-Type": "image/png",
            "Cache-Control": "no-store, must-revalidate",
        },
    });
}
