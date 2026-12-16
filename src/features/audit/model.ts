import type { Currency } from "@/db/schema";
import { formatDate, formatMoney, formatNumber } from "@/lib/format";
import { type MessageKey, t } from "@/lib/i18n";

export const AUDIT_ACTIONS = ["create", "update", "cancel", "status", "login", "archive", "restore", "reset"] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export function isAuditAction(value: unknown): value is AuditAction {
    return typeof value === "string" && (AUDIT_ACTIONS as readonly string[]).includes(value);
}

const ACTION_KEY: Record<AuditAction, MessageKey> = {
    create: "audit.action.create",
    update: "audit.action.update",
    cancel: "audit.action.cancel",
    status: "audit.action.status",
    login: "audit.action.login",
    archive: "audit.action.archive",
    restore: "audit.action.restore",
    reset: "audit.action.reset",
};

const TABLE_KEY: Record<string, MessageKey> = {
    containers: "audit.table.containers",
    container_shares: "audit.table.containerShares",
    container_charges: "audit.table.containerCharges",
    journal_entries: "audit.table.journalEntries",
    traders: "audit.table.traders",
    parties: "audit.table.parties",
    vaults: "audit.table.vaults",
    shipping_lines: "audit.table.shippingLines",
    ports_of_loading: "audit.table.portsOfLoading",
    container_sizes: "audit.table.containerSizes",
    charge_types: "audit.table.chargeTypes",
    expense_categories: "audit.table.expenseCategories",
    receipt_sequences: "audit.table.receiptSequences",
    company_settings: "audit.table.companySettings",
    restore_points: "audit.table.restorePoints",
    users: "audit.table.users",
    sessions: "audit.table.sessions",
};

const FIELD_KEY: Record<string, MessageKey> = {
    name: "audit.field.name",
    containerNumber: "audit.field.containerNumber",
    status: "audit.field.status",
    registeredOn: "audit.field.registeredOn",
    expectedArrivalOn: "audit.field.expectedArrivalOn",
    exitedOn: "audit.field.exitedOn",
    deliveredOn: "audit.field.deliveredOn",
    date: "audit.field.date",
    amount: "audit.field.amount",
    currency: "audit.field.currency",
    note: "audit.field.note",
    notes: "audit.field.notes",
    receiptNo: "audit.field.receiptNo",
    reason: "audit.field.reason",
    cancelReason: "audit.field.cancelReason",
    payer: "audit.field.payer",
    type: "audit.field.type",
    label: "audit.field.label",
    isActive: "audit.field.isActive",
    phone: "audit.field.phone",
    address: "audit.field.address",
    website: "audit.field.website",
    prefix: "audit.field.prefix",
    nextNumber: "audit.field.nextNumber",
    arrivedWarningDays: "audit.field.arrivedWarningDays",
    defaultUsdIqdRate: "audit.field.defaultUsdIqdRate",
};

const DATE_FIELDS = new Set(["registeredOn", "expectedArrivalOn", "exitedOn", "deliveredOn", "date"]);

const STATUS_KEY: Record<string, MessageKey> = {
    confirmed: "status.confirmed",
    on_the_way: "statusShort.on_the_way",
    arrived: "status.arrived",
    exited: "status.exited",
    delivered: "status.delivered",
};

const STATIC_HREF: Record<string, string> = {
    company_settings: "/settings/company",
    charge_types: "/settings/charge-types",
    shipping_lines: "/settings/shipping-lines",
    ports_of_loading: "/settings/ports",
    container_sizes: "/settings/sizes",
    expense_categories: "/settings/expense-categories",
    receipt_sequences: "/settings/receipts",
    restore_points: "/settings/restore",
    users: "/settings/account",
    sessions: "/settings/account",
};

const DYNAMIC_HREF: Record<string, string> = {
    containers: "/containers",
    traders: "/accounts/traders",
    parties: "/accounts/parties",
    vaults: "/accounts/vaults",
    journal_entries: "/money/receipts",
};

export const auditActionLabel = (action: AuditAction) => t(ACTION_KEY[action]);
export const auditTableLabel = (table: string) => t(TABLE_KEY[table] ?? "audit.table.other");

/** Where the owner can open the thing that changed, or null when there is no page for it. */
export function auditHref(table: string, recordId: string | null): string | null {
    if (STATIC_HREF[table]) return STATIC_HREF[table];
    const base = DYNAMIC_HREF[table];
    return base && recordId ? `${base}/${recordId}` : null;
}

function asRecord(value: unknown): Record<string, unknown> {
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function plainText(value: unknown): string {
    if (value === null || value === undefined) return "";
    if (typeof value === "boolean") return t(value ? "audit.value.yes" : "audit.value.no");
    if (typeof value === "number") return formatNumber(value);
    if (typeof value !== "string") return "";
    const s = value.trim();
    if (/^data:/i.test(s)) return "";
    return s.length > 120 ? `${s.slice(0, 117)}…` : s;
}

function fieldValue(key: string, value: unknown, row: Record<string, unknown>): string {
    if (DATE_FIELDS.has(key) && typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
        return formatDate(value);
    }
    if (key === "status" && typeof value === "string" && STATUS_KEY[value]) return t(STATUS_KEY[value]);
    if (key === "currency" && (value === "IQD" || value === "USD")) {
        return t(value === "IQD" ? "currency.IQD" : "currency.USD");
    }
    if (key === "amount") {
        const currency = row.currency;
        if ((typeof value === "string" || typeof value === "number") && (currency === "IQD" || currency === "USD")) {
            try {
                return formatMoney(String(value), currency as Currency);
            } catch {
                return String(value);
            }
        }
    }
    return plainText(value);
}

export interface AuditChange {
    label: string;
    before?: string;
    after?: string;
}

/** Turns an audit row's before/after JSON into the few lines the owner understands (old → new). */
export function summarizeAudit(before: unknown, after: unknown, limit = 6): AuditChange[] {
    const b = asRecord(before);
    const a = asRecord(after);
    const out: AuditChange[] = [];
    const keys = new Set([...Object.keys(b), ...Object.keys(a)]);
    for (const key of keys) {
        const labelKey = FIELD_KEY[key];
        if (!labelKey) continue;
        const bv = fieldValue(key, b[key], b);
        const av = fieldValue(key, a[key], a);
        if (bv === av) continue;
        out.push({ label: t(labelKey), ...(bv ? { before: bv } : {}), ...(av ? { after: av } : {}) });
        if (out.length >= limit) break;
    }
    return out;
}
