import "server-only";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { and, asc, desc, eq, gte, ilike, lt, notInArray, sql, type SQL } from "drizzle-orm";
import { getDb, schema as s } from "@/db/client";
import { calculateDeposit } from "@/features/deposits/domain/calculate";
import {
  DEMO_POLICY,
  type DepositResult,
  type PaymentPolicyConfig,
} from "@/features/deposits/domain/types";
import { addDays, businessDate } from "@/features/scheduling/domain";
import { getSettings, type BusinessSettings } from "@/features/settings/service";
import { nle } from "@/lib/money";

/* ───────────────────────── Business profile ───────────────────────── */

export interface ShopClosure {
  from: string;
  to: string;
  message: string;
  /** Blackout dates and the announcement created for this closure, removed when it ends. */
  blackoutIds: string[];
  announcementId: string | null;
}

/**
 * The stored `business` setting carries two optional extras beyond the shared
 * `BusinessSettings` shape: owner-written directions and a temporary closure.
 */
export type BusinessProfile = BusinessSettings & {
  directions?: string[];
  closure?: ShopClosure | null;
};

export async function getBusinessProfile(): Promise<BusinessProfile> {
  const { business } = await getSettings();
  return business as BusinessProfile;
}

export async function getBusinessHours() {
  const db = await getDb();
  return db.select().from(s.businessHours).orderBy(asc(s.businessHours.dayOfWeek));
}

/* ───────────────────────── Payment policy ───────────────────────── */

export async function getPolicyHistory() {
  const db = await getDb();
  return db.select().from(s.paymentPolicies).orderBy(desc(s.paymentPolicies.version));
}

export interface WorkedExample {
  title: string;
  merchandise: number;
  deliveryFee: number;
  result: DepositResult;
}

/** Worked examples computed with the real deposit engine (spec §20.3 figures). */
export function workedExamples(policy: PaymentPolicyConfig): WorkedExample[] {
  const config = { ...DEMO_POLICY, ...policy };
  const standard = [
    { key: "bouquet", label: "Bouquet", amount: nle(550) },
    { key: "chocolates", label: "Chocolates", amount: nle(150) },
  ];
  const run = (
    title: string,
    lines: { key: string; label: string; amount: number; isCustom?: boolean }[],
    deliveryFee: number,
    sameDay: boolean,
  ): WorkedExample => ({
    title,
    merchandise: lines.reduce((sum, l) => sum + l.amount, 0),
    deliveryFee,
    result: calculateDeposit({ lines, deliveryFee, sameDay, policy: config }),
  });
  return [
    run("Bouquet with chocolates, collected from the shop", standard, 0, false),
    run("The same order, delivered on a later day", standard, nle(50), false),
    run("The same order, delivered today", standard, nle(50), true),
    run(
      "Custom bouquet, delivered on a later day",
      [{ key: "custom", label: "Custom bouquet", amount: nle(700), isCustom: true }],
      nle(50),
      false,
    ),
  ];
}

/* ───────────────────────── Delivery ───────────────────────── */

export async function getDeliverySetup() {
  const db = await getDb();
  const [zones, slots, blackouts] = await Promise.all([
    db
      .select()
      .from(s.deliveryZones)
      .orderBy(asc(s.deliveryZones.sortOrder), asc(s.deliveryZones.name)),
    db
      .select()
      .from(s.deliverySlots)
      .orderBy(asc(s.deliverySlots.sortOrder), asc(s.deliverySlots.startMinutes)),
    db.select().from(s.blackoutDates).orderBy(asc(s.blackoutDates.date)),
  ]);
  return { zones, slots, blackouts };
}

/* ───────────────────────── Notifications / appearance ───────────────────────── */

export async function getRecentNotifications(limit = 30) {
  const db = await getDb();
  return db
    .select({
      id: s.notifications.id,
      channel: s.notifications.channel,
      template: s.notifications.template,
      recipientMasked: s.notifications.recipientMasked,
      status: s.notifications.status,
      preview: s.notifications.preview,
      lastError: s.notifications.lastError,
      createdAt: s.notifications.createdAt,
      orderReference: s.orders.reference,
    })
    .from(s.notifications)
    .leftJoin(s.orders, eq(s.orders.id, s.notifications.orderId))
    .orderBy(desc(s.notifications.createdAt))
    .limit(limit);
}

export async function getAllAnnouncements() {
  const db = await getDb();
  return db.select().from(s.announcements).orderBy(asc(s.announcements.sortOrder));
}

/* ───────────────────────── Reviews / promotions / journal ───────────────────────── */

export type ReviewStatus = "pending" | "approved" | "rejected";

export async function getReviewsForModeration(status: ReviewStatus) {
  const db = await getDb();
  const [rows, counts] = await Promise.all([
    db
      .select({
        id: s.reviews.id,
        rating: s.reviews.rating,
        body: s.reviews.body,
        displayName: s.reviews.displayName,
        productName: s.reviews.productName,
        status: s.reviews.status,
        ownerResponse: s.reviews.ownerResponse,
        isIllustrative: s.reviews.isIllustrative,
        createdAt: s.reviews.createdAt,
        orderReference: s.orders.reference,
      })
      .from(s.reviews)
      .leftJoin(s.orders, eq(s.orders.id, s.reviews.orderId))
      .where(eq(s.reviews.status, status))
      .orderBy(desc(s.reviews.createdAt))
      .limit(100),
    db
      .select({ status: s.reviews.status, n: sql<number>`count(*)::int` })
      .from(s.reviews)
      .groupBy(s.reviews.status),
  ]);
  const totals: Record<ReviewStatus, number> = { pending: 0, approved: 0, rejected: 0 };
  for (const c of counts) totals[c.status] = c.n;
  return { rows, totals };
}

export async function getPromotions() {
  const db = await getDb();
  return db.select().from(s.promotions).orderBy(desc(s.promotions.createdAt));
}

export async function getAllArticles() {
  const db = await getDb();
  return db.select().from(s.articles).orderBy(desc(s.articles.updatedAt));
}

export async function getArticleById(id: string) {
  const db = await getDb();
  const [row] = await db.select().from(s.articles).where(eq(s.articles.id, id)).limit(1);
  return row ?? null;
}

/** Prepared journal cover images that already exist on disk (no uploads, no remote images). */
export async function getJournalImages(): Promise<{ url: string; label: string }[]> {
  try {
    const files = await readdir(path.join(process.cwd(), "public", "images", "blog"));
    return files
      .filter((f) => f.endsWith(".webp"))
      .sort()
      .map((f) => ({
        url: `/images/blog/${f}`,
        label: f.replace(/\.webp$/, "").replace(/-/g, " "),
      }));
  } catch {
    return [];
  }
}

/* ───────────────────────── Reports ───────────────────────── */

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const validDate = (v: string | undefined): v is string =>
  !!v && DATE_RE.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));

export interface ReportRange {
  from: string;
  to: string;
  /** Inclusive start / exclusive end instants (shop time is UTC+0). */
  start: Date;
  end: Date;
}

/** Defaults to the last 30 days; swaps reversed dates; caps the span at two years. */
export function resolveRange(from?: string, to?: string): ReportRange {
  const today = businessDate(new Date());
  let t = validDate(to) ? to : today;
  let f = validDate(from) ? from : addDays(t, -29);
  if (f > t) [f, t] = [t, f];
  if (f < addDays(t, -730)) f = addDays(t, -730);
  return {
    from: f,
    to: t,
    start: new Date(`${f}T00:00:00Z`),
    end: new Date(`${addDays(t, 1)}T00:00:00Z`),
  };
}

/** Orders that never became, or no longer are, a commitment to the shop. */
const NOT_COUNTED = ["DRAFT", "CANCELLED", "DECLINED", "EXPIRED"];
const int = (expr: SQL) => sql<number>`coalesce(${expr}, 0)::int`;

export async function getReport(range: ReportRange) {
  const db = await getDb();
  const placed = and(gte(s.orders.createdAt, range.start), lt(s.orders.createdAt, range.end));
  const counted = and(placed, notInArray(s.orders.status, NOT_COUNTED));
  const inLedger = and(
    gte(s.paymentTransactions.createdAt, range.start),
    lt(s.paymentTransactions.createdAt, range.end),
  );
  const owed = sql`greatest(${s.orders.total} - (${s.orders.amountPaid} - ${s.orders.amountRefunded}), 0)`;

  const [orderTotals, byStatus, byFulfilment, ledger, byMethod, byPurpose, topProducts, daily] =
    await Promise.all([
      db
        .select({
          orders: sql<number>`count(*)::int`,
          value: int(sql`sum(${s.orders.total})`),
          discounts: int(sql`sum(${s.orders.discount})`),
          deliveryFees: int(sql`sum(${s.orders.deliveryFee})`),
          outstanding: int(sql`sum(${owed})`),
        })
        .from(s.orders)
        .where(counted),
      db
        .select({
          status: s.orders.status,
          orders: sql<number>`count(*)::int`,
          value: int(sql`sum(${s.orders.total})`),
        })
        .from(s.orders)
        .where(placed)
        .groupBy(s.orders.status),
      db
        .select({
          fulfilment: s.orders.fulfilment,
          orders: sql<number>`count(*)::int`,
          value: int(sql`sum(${s.orders.total})`),
        })
        .from(s.orders)
        .where(counted)
        .groupBy(s.orders.fulfilment),
      db
        .select({
          type: s.paymentTransactions.type,
          n: sql<number>`count(*)::int`,
          amount: int(sql`sum(${s.paymentTransactions.amount})`),
        })
        .from(s.paymentTransactions)
        .where(inLedger)
        .groupBy(s.paymentTransactions.type),
      db
        .select({
          method: s.paymentTransactions.method,
          type: s.paymentTransactions.type,
          n: sql<number>`count(*)::int`,
          amount: int(sql`sum(${s.paymentTransactions.amount})`),
        })
        .from(s.paymentTransactions)
        .where(inLedger)
        .groupBy(s.paymentTransactions.method, s.paymentTransactions.type),
      db
        .select({
          purpose: s.paymentAttempts.purpose,
          n: sql<number>`count(*)::int`,
          amount: int(sql`sum(${s.paymentTransactions.amount})`),
        })
        .from(s.paymentTransactions)
        .leftJoin(s.paymentAttempts, eq(s.paymentAttempts.id, s.paymentTransactions.attemptId))
        .where(and(inLedger, eq(s.paymentTransactions.type, "payment")))
        .groupBy(s.paymentAttempts.purpose),
      db
        .select({
          name: s.orderItems.name,
          quantity: int(sql`sum(${s.orderItems.quantity})`),
          value: int(sql`sum(${s.orderItems.lineTotal} - ${s.orderItems.lineDiscount})`),
        })
        .from(s.orderItems)
        .innerJoin(s.orders, eq(s.orders.id, s.orderItems.orderId))
        .where(counted)
        .groupBy(s.orderItems.name)
        .orderBy(desc(sql`sum(${s.orderItems.quantity})`))
        .limit(8),
      db
        .select({
          day: sql<string>`to_char(${s.paymentTransactions.createdAt} at time zone 'UTC', 'YYYY-MM-DD')`,
          type: s.paymentTransactions.type,
          amount: int(sql`sum(${s.paymentTransactions.amount})`),
        })
        .from(s.paymentTransactions)
        .where(inLedger)
        .groupBy(
          sql`to_char(${s.paymentTransactions.createdAt} at time zone 'UTC', 'YYYY-MM-DD')`,
          s.paymentTransactions.type,
        ),
    ]);

  const received = ledger.find((l) => l.type === "payment");
  const refunded = ledger.find((l) => l.type === "refund");

  const providers = { mock: 0, monime: 0, offline: 0 };
  const providerRefunds = { mock: 0, monime: 0, offline: 0 };
  for (const row of byMethod) {
    const bucket = row.method === "mock" || row.method === "monime" ? row.method : "offline";
    if (row.type === "payment") providers[bucket] += row.amount;
    else providerRefunds[bucket] += row.amount;
  }

  const purposes = { initial: 0, balance: 0, additional: 0, offline: 0 };
  for (const row of byPurpose) purposes[row.purpose ?? "offline"] += row.amount;

  const dailyMap = new Map<string, { received: number; refunded: number }>();
  for (const row of daily) {
    const entry = dailyMap.get(row.day) ?? { received: 0, refunded: 0 };
    if (row.type === "payment") entry.received += row.amount;
    else entry.refunded += row.amount;
    dailyMap.set(row.day, entry);
  }
  const days: { day: string; received: number; refunded: number }[] = [];
  for (let d = range.from; d <= range.to; d = addDays(d, 1)) {
    days.push({ day: d, ...(dailyMap.get(d) ?? { received: 0, refunded: 0 }) });
  }

  return {
    orders: orderTotals[0] ?? {
      orders: 0,
      value: 0,
      discounts: 0,
      deliveryFees: 0,
      outstanding: 0,
    },
    byStatus: byStatus.sort((a, b) => b.orders - a.orders),
    byFulfilment,
    received: { count: received?.n ?? 0, amount: received?.amount ?? 0 },
    refunded: { count: refunded?.n ?? 0, amount: refunded?.amount ?? 0 },
    net: (received?.amount ?? 0) - (refunded?.amount ?? 0),
    providers,
    providerRefunds,
    purposes,
    topProducts,
    days,
  };
}
export type Report = Awaited<ReturnType<typeof getReport>>;

/** Order-level rows for the CSV export: references and totals only, no personal details. */
export async function getReportOrderRows(range: ReportRange) {
  const db = await getDb();
  return db
    .select({
      reference: s.orders.reference,
      createdAt: s.orders.createdAt,
      status: s.orders.status,
      paymentStatus: s.orders.paymentStatus,
      fulfilment: s.orders.fulfilment,
      fulfilmentDate: s.orders.fulfilmentDate,
      subtotal: s.orders.subtotal,
      discount: s.orders.discount,
      deliveryFee: s.orders.deliveryFee,
      total: s.orders.total,
      minimumDue: s.orders.minimumDue,
      amountPaid: s.orders.amountPaid,
      amountRefunded: s.orders.amountRefunded,
    })
    .from(s.orders)
    .where(and(gte(s.orders.createdAt, range.start), lt(s.orders.createdAt, range.end)))
    .orderBy(asc(s.orders.createdAt))
    .limit(10_000);
}

/* ───────────────────────── Audit log ───────────────────────── */

export const AUDIT_PAGE_SIZE = 40;

export async function getAuditLog(filter: {
  action?: string;
  actor?: string;
  from?: string;
  to?: string;
  page: number;
}) {
  const db = await getDb();
  const conds: SQL[] = [];
  if (filter.action) conds.push(eq(s.auditLogs.action, filter.action));
  if (filter.actor) {
    const safe = filter.actor.replace(/[\\%_]/g, (c) => `\\${c}`);
    conds.push(ilike(s.auditLogs.actorName, `%${safe}%`));
  }
  if (validDate(filter.from))
    conds.push(gte(s.auditLogs.createdAt, new Date(`${filter.from}T00:00:00Z`)));
  if (validDate(filter.to))
    conds.push(lt(s.auditLogs.createdAt, new Date(`${addDays(filter.to, 1)}T00:00:00Z`)));
  const where = conds.length ? and(...conds) : undefined;

  const [rows, count, actions] = await Promise.all([
    db
      .select()
      .from(s.auditLogs)
      .where(where)
      .orderBy(desc(s.auditLogs.createdAt))
      .limit(AUDIT_PAGE_SIZE)
      .offset((filter.page - 1) * AUDIT_PAGE_SIZE),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(s.auditLogs)
      .where(where),
    db
      .selectDistinct({ action: s.auditLogs.action })
      .from(s.auditLogs)
      .orderBy(asc(s.auditLogs.action)),
  ]);
  const total = count[0]?.n ?? 0;
  return {
    rows,
    total,
    pages: Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE)),
    actions: actions.map((a) => a.action),
  };
}
