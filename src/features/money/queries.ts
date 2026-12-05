import Decimal from "decimal.js";
import { type SQL, and, asc, count, desc, eq, gte, inArray, isNotNull, isNull, lte, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import "server-only";
import type { DbOrTx } from "@/db";
import { type Currency, type EntryType, type ReceiptKind, containers, expenseCategories, journalEntries, parties, traders, users, vaults } from "@/db/schema";
import { folded, likePattern } from "@/db/search";
import { getBalancesMany } from "@/features/ledger/balances";
import { getSettingsRow } from "@/features/settings/service";
import { formatDateTime } from "@/lib/format";
import { toArabicWords } from "@/lib/tafqeet";
import { ENTRY_TYPE_OF, type MoneyMeta, type ReceiptLine, entryFlow, receiptLines, receiptTitle } from "./describe";
import type { MoneyFormOptions } from "./form-model";
import { type MoneyKind, OWNER_VAULT_KINDS } from "./schemas";

export type { MoneyFormOptions };

export const JOURNAL_PAGE_SIZE = 50;

export interface JournalFilter {
    kind?: ReceiptKind;
    type?: EntryType;
    currency?: Currency;
    q?: string;
    from?: string;
    to?: string;
    page?: number;
}

export interface JournalRow {
    id: string;
    receiptNo: string | null;
    receiptKind: ReceiptKind | null;
    type: EntryType;
    /** For a cancellation: the type of the entry it cancels. */
    reversesType: EntryType | null;
    entryDate: string;
    description: string;
    from: string;
    to: string;
    amount: string | null;
    currency: Currency | null;
    note: string | null;
    containerId: string | null;
    cancelledAt: Date | null;
    cancelReason: string | null;
}

/** Every receipt, newest first, with filters and search (PRD §8.7 سجل المعاملات). */
export async function listJournal(db: DbOrTx, f: JournalFilter): Promise<{ rows: JournalRow[]; total: number; pageSize: number }> {
    // Receipts only: every movement of cash. Debts with no cash (a charge a party paid, a fee) live on the container and statements.
    const where: SQL[] = [isNotNull(journalEntries.receiptNo)];
    if (f.kind) where.push(eq(journalEntries.receiptKind, f.kind));
    if (f.type) where.push(eq(journalEntries.type, f.type));
    if (f.currency) where.push(eq(journalEntries.currency, f.currency));
    if (f.from) where.push(gte(journalEntries.entryDate, f.from));
    if (f.to) where.push(lte(journalEntries.entryDate, f.to));
    const like = likePattern(f.q);
    if (like) {
        where.push(
            sql`(${folded(journalEntries.receiptNo)} LIKE ${like}
                 OR ${folded(journalEntries.description)} LIKE ${like}
                 OR ${folded(journalEntries.counterpartyLabel)} LIKE ${like}
                 OR ${folded(sql`${journalEntries.meta}->>'note'`)} LIKE ${like}
                 OR ${folded(sql`${journalEntries.meta}->>'containerNumber'`)} LIKE ${like})`,
        );
    }
    const cond = and(...where);
    const page = Math.max(1, Math.floor(f.page ?? 1));
    const orig = alias(journalEntries, "orig");
    const [rows, [{ n }]] = await Promise.all([
        db
            .select({ e: journalEntries, reversesType: orig.type })
            .from(journalEntries)
            .leftJoin(orig, eq(orig.id, journalEntries.reversesEntryId))
            .where(cond)
            .orderBy(desc(journalEntries.entryDate), desc(journalEntries.createdAt))
            .limit(JOURNAL_PAGE_SIZE)
            .offset((page - 1) * JOURNAL_PAGE_SIZE),
        db.select({ n: count() }).from(journalEntries).where(cond),
    ]);
    return {
        total: Number(n),
        pageSize: JOURNAL_PAGE_SIZE,
        rows: rows.map(({ e, reversesType }) => {
            const meta = e.meta as MoneyMeta;
            return {
                id: e.id,
                receiptNo: e.receiptNo,
                receiptKind: e.receiptKind,
                type: e.type,
                reversesType: reversesType ?? null,
                entryDate: e.entryDate,
                description: e.description,
                ...entryFlow(e.type, meta, reversesType ?? null),
                amount: e.amount,
                currency: e.currency,
                note: meta.note ?? null,
                containerId: e.containerId,
                cancelledAt: e.cancelledAt,
                cancelReason: e.cancelReason,
            };
        }),
    };
}

/** What every printed paper shows at the top: the owner's company as set in Settings → معلومات الشركة. */
export interface CompanyIdentity {
    name: string;
    nameEn: string | null;
    logo: string | null;
    phone: string | null;
    address: string | null;
    footer: string | null;
}

export interface ReceiptView {
    id: string;
    receiptNo: string;
    receiptKind: ReceiptKind;
    type: EntryType;
    title: string;
    date: string;
    description: string;
    amount: string;
    currency: Currency;
    words: string;
    lines: ReceiptLine[];
    company: CompanyIdentity;
    /** The trader's or party's phone, for WhatsApp. */
    phone: string | null;
    containerId: string | null;
    containerNumber: string | null;
    isCancellation: boolean;
    /** For a cancellation: the receipt it cancels. */
    reverses: { id: string; receiptNo: string | null } | null;
    cancelledAt: Date | null;
    cancelReason: string | null;
    /** For a cancelled receipt: the cancellation's own receipt. */
    cancelledBy: { id: string; receiptNo: string | null } | null;
}

/** A receipt as printed (PRD §6.5). Null for a missing entry or one without a receipt number. */
export async function getReceipt(db: DbOrTx, entryId: string): Promise<ReceiptView | null> {
    const [e] = await db.select().from(journalEntries).where(eq(journalEntries.id, entryId));
    if (!e || !e.receiptNo || !e.receiptKind || !e.amount || !e.currency) return null;
    const meta = e.meta as MoneyMeta;
    const isCancellation = e.type === "reversal";
    const [reverses, cancelledBy, settings, container] = await Promise.all([
        e.reversesEntryId
            ? db
                  .select({ id: journalEntries.id, receiptNo: journalEntries.receiptNo, type: journalEntries.type })
                  .from(journalEntries)
                  .where(eq(journalEntries.id, e.reversesEntryId))
                  .then((r) => r[0] ?? null)
            : null,
        e.cancelledAt
            ? db
                  .select({ id: journalEntries.id, receiptNo: journalEntries.receiptNo })
                  .from(journalEntries)
                  .where(eq(journalEntries.reversesEntryId, e.id))
                  .then((r) => r[0] ?? null)
            : null,
        getSettingsRow(db),
        e.containerId
            ? db
                  .select({ n: containers.containerNumber })
                  .from(containers)
                  .where(eq(containers.id, e.containerId))
                  .then((r) => r[0]?.n ?? null)
            : null,
    ]);
    const origType = isCancellation ? (reverses?.type ?? meta.reversesType ?? e.type) : e.type;
    const lines: ReceiptLine[] = isCancellation
        ? [["يلغي الوصل", reverses?.receiptNo ?? meta.reversesReceiptNo ?? "—"], ...(meta.reason ? [["سبب الإلغاء", meta.reason] as ReceiptLine] : [])]
        : [];
    lines.push(...receiptLines(origType, meta, e.fxRate));
    // Who recorded it and exactly when (owner's rule, 2026-11-28).
    const by = e.userId ? (await db.select({ n: users.name }).from(users).where(eq(users.id, e.userId)))[0]?.n : null;
    lines.push(["وقت التسجيل", formatDateTime(e.createdAt)]);
    if (by) lines.push(["سجّله", by]);

    let phone: string | null = null;
    if (meta.traderId) phone = (await db.select({ p: traders.phone }).from(traders).where(eq(traders.id, meta.traderId)))[0]?.p ?? null;
    else if (meta.partyId) phone = (await db.select({ p: parties.phone }).from(parties).where(eq(parties.id, meta.partyId)))[0]?.p ?? null;

    return {
        id: e.id,
        receiptNo: e.receiptNo,
        receiptKind: e.receiptKind,
        type: origType,
        title: receiptTitle(e.receiptKind, isCancellation),
        date: e.entryDate,
        description: e.description,
        amount: e.amount,
        currency: e.currency,
        words: toArabicWords(e.amount, e.currency),
        lines,
        company: {
            name: settings.name,
            nameEn: settings.nameEn,
            logo: settings.logo,
            phone: settings.phone,
            address: settings.address,
            footer: settings.receiptFooter,
        },
        phone,
        containerId: e.containerId,
        containerNumber: container,
        isCancellation,
        reverses: reverses ? { id: reverses.id, receiptNo: reverses.receiptNo } : null,
        cancelledAt: e.cancelledAt,
        cancelReason: e.cancelReason,
        cancelledBy,
    };
}

export async function getMoneyFormOptions(db: DbOrTx): Promise<MoneyFormOptions> {
    const [ts, ps, vs, cats, settings, [lastFx]] = await Promise.all([
        db.select({ id: traders.id, name: traders.name, phone: traders.phone }).from(traders).where(eq(traders.isActive, true)).orderBy(asc(traders.name)),
        db
            .select({ id: parties.id, name: parties.name })
            .from(parties)
            .where(and(eq(parties.isActive, true), ne(parties.kind, "self")))
            .orderBy(asc(parties.createdAt)),
        db
            .select({ id: vaults.id, name: vaults.name, kind: vaults.kind, allowedCurrencies: vaults.allowedCurrencies })
            .from(vaults)
            .where(and(eq(vaults.isActive, true), inArray(vaults.kind, OWNER_VAULT_KINDS)))
            .orderBy(asc(vaults.createdAt)),
        db
            .select({ id: expenseCategories.id, name: expenseCategories.name })
            .from(expenseCategories)
            .where(eq(expenseCategories.isActive, true))
            .orderBy(asc(expenseCategories.sortOrder), asc(expenseCategories.name)),
        getSettingsRow(db),
        db
            .select({ rate: journalEntries.fxRate, at: journalEntries.createdAt })
            .from(journalEntries)
            .where(and(isNotNull(journalEntries.fxRate), ne(journalEntries.type, "reversal")))
            .orderBy(desc(journalEntries.createdAt))
            .limit(1),
    ]);
    const [tb, pb, vb] = await Promise.all([
        getBalancesMany(
            db,
            "trader",
            ts.map((x) => x.id),
        ),
        getBalancesMany(
            db,
            "party",
            ps.map((x) => x.id),
        ),
        getBalancesMany(
            db,
            "vault",
            vs.map((x) => x.id),
        ),
    ]);
    const useLast = lastFx?.rate && (!settings.rateUpdatedAt || lastFx.at > settings.rateUpdatedAt);
    return {
        traders: ts.map((x) => ({ ...x, balance: tb.get(x.id)! })),
        parties: ps.map((x) => ({ ...x, balance: pb.get(x.id)! })),
        vaults: vs.map((x) => ({ ...x, balance: vb.get(x.id)! })),
        categories: cats,
        defaultVaults: {
            ...(settings.defaultVaultIqdId ? { IQD: settings.defaultVaultIqdId } : {}),
            ...(settings.defaultVaultUsdId ? { USD: settings.defaultVaultUsdId } : {}),
        },
        defaultRate: new Decimal(useLast ? lastFx.rate! : settings.defaultUsdIqdRate).toString(),
    };
}

/**
 * The reasons the owner wrote most for this kind of action, newest first among equals: offered as chips under
 * البيان (owner's request, 2026-11-30). Reasons the app wrote itself and cancelled receipts are left out.
 */
export async function topReasons(db: DbOrTx, kind: MoneyKind, limit = 6): Promise<string[]> {
    const note = sql<string>`trim(${journalEntries.meta} ->> 'note')`;
    const rows = await db
        .select({ note })
        .from(journalEntries)
        .where(
            and(
                eq(journalEntries.type, ENTRY_TYPE_OF[kind]),
                isNull(journalEntries.cancelledAt),
                sql`coalesce(${journalEntries.meta} ->> 'autoNote', 'false') <> 'true'`,
                sql`coalesce(trim(${journalEntries.meta} ->> 'note'), '') <> ''`,
            ),
        )
        .groupBy(note)
        .orderBy(desc(sql`count(*)`), desc(sql`max(${journalEntries.createdAt})`))
        .limit(limit);
    return rows.map((r) => r.note);
}

/**
 * Cash that came into and went out of the owner's vaults since the first of this month, per currency. Moves between the
 * vaults (exchange, transfer), cancelled receipts and their cancellations are left out, so it reads like a bank's
 * "this month: in / out".
 */
export async function getMonthFlow(db: DbOrTx, today: string): Promise<{ in: Record<Currency, string>; out: Record<Currency, string> }> {
    const from = `${today.slice(0, 7)}-01`;
    const rows = await db.execute<{ currency: Currency; inflow: string; outflow: string }>(sql`
        select l.currency, coalesce(sum(l.debit), 0)::text as inflow, coalesce(sum(l.credit), 0)::text as outflow
          from journal_lines l
          join accounts a on a.id = l.account_id and a.kind = 'vault'
          join vaults v on v.id = a.ref_id and v.kind in ('main', 'usd')
          join journal_entries e on e.id = l.entry_id
         where e.entry_date >= ${from}::date and e.cancelled_at is null
           and e.type not in ('exchange', 'transfer', 'reversal')
         group by l.currency`);
    const out = { in: { IQD: "0", USD: "0" }, out: { IQD: "0", USD: "0" } };
    for (const r of rows.rows) {
        out.in[r.currency] = r.inflow;
        out.out[r.currency] = r.outflow;
    }
    return out;
}

/** Vault balances for the money landing page (main vault first, as created). */
export async function listVaultBalances(db: DbOrTx) {
    const vs = await db
        .select({ id: vaults.id, name: vaults.name, kind: vaults.kind, allowedCurrencies: vaults.allowedCurrencies })
        .from(vaults)
        .where(and(eq(vaults.isActive, true), inArray(vaults.kind, OWNER_VAULT_KINDS)))
        .orderBy(asc(vaults.createdAt));
    const b = await getBalancesMany(
        db,
        "vault",
        vs.map((v) => v.id),
    );
    return vs.map((v) => ({ ...v, balance: b.get(v.id)! }));
}
