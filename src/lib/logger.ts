/**
 * One place for error logs: a single structured line with a scope, so a server log or a browser console
 * can be searched by feature. Safe to import in both server and client code.
 */
export function logError(scope: string, error: unknown, extra?: Record<string, unknown>) {
    const e = error instanceof Error ? error : null;
    const digest = e && "digest" in e ? (e as Error & { digest?: unknown }).digest : undefined;
    const line = {
        at: new Date().toISOString(),
        scope,
        message: e?.message ?? String(error),
        ...(digest ? { digest: String(digest) } : {}),
        ...(extra ?? {}),
        ...(process.env.NODE_ENV === "development" && e?.stack ? { stack: e.stack } : {}),
    };
    console.error(JSON.stringify(line));
}
