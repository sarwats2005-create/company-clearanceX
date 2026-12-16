import "server-only";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import type { DbOrTx } from "@/db";
import { auditLog, users } from "@/db/schema";
import type { AuditAction } from "./model";

export const AUDIT_PAGE_SIZE = 30;

export interface AuditFilters {
    action?: AuditAction;
    table?: string;
    page?: number;
}

export interface AuditRow {
    id: string;
    tableName: string;
    recordId: string | null;
    action: (typeof auditLog.$inferSelect)["action"];
    before: unknown;
    after: unknown;
    at: Date;
    userName: string | null;
}

/** The audit log, newest first. Read-only: the database refuses updates and deletes on this table. */
export async function listAuditLog(db: DbOrTx, f: AuditFilters): Promise<{ rows: AuditRow[]; total: number; page: number; pageSize: number }> {
    const page = Math.max(f.page ?? 1, 1);
    const where = and(
        f.action ? eq(auditLog.action, f.action) : undefined,
        f.table ? eq(auditLog.tableName, f.table) : undefined,
    );
    const [rows, [{ n }]] = await Promise.all([
        db
            .select({
                id: auditLog.id,
                tableName: auditLog.tableName,
                recordId: auditLog.recordId,
                action: auditLog.action,
                before: auditLog.before,
                after: auditLog.after,
                at: auditLog.at,
                userName: users.name,
            })
            .from(auditLog)
            .leftJoin(users, eq(users.id, auditLog.userId))
            .where(where)
            .orderBy(desc(auditLog.at), desc(auditLog.id))
            .limit(AUDIT_PAGE_SIZE)
            .offset((page - 1) * AUDIT_PAGE_SIZE),
        db.select({ n: sql<number>`count(*)::int` }).from(auditLog).where(where),
    ]);
    return { rows, total: Number(n), page, pageSize: AUDIT_PAGE_SIZE };
}

/** Table names that actually appear in the log (for the filter picker). */
export async function listAuditTables(db: DbOrTx): Promise<string[]> {
    const rows = await db
        .select({ tableName: auditLog.tableName })
        .from(auditLog)
        .groupBy(auditLog.tableName)
        .orderBy(asc(auditLog.tableName));
    return rows.map((r) => r.tableName);
}
