import "server-only";
import path from "node:path";
import {
  and,
  asc,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lt,
  lte,
  ne,
  notInArray,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { getDb, schema as s } from "@/db/client";
import { ACTIVE_STATUSES } from "@/features/orders/domain/state-machine";
import { loadOrderDetail } from "@/features/orders/services/access";
import { addDays, businessDate } from "@/features/scheduling/domain";

/**
 * Read models for the operations half of the shop manager. Every figure is
 * computed from the database; nothing here changes state.
 */

export const PAGE_SIZE = 20;

/** Private uploads live beside the demo database, outside `public/`, and are served only through an authenticated route. */
export const UPLOAD_ROOT = path.join(process.cwd(), ".data", "uploads");

/** Sums are returned as text so large totals never overflow a 32-bit column cast. */
const sumText = (expr: SQL) => sql<string>`coalesce(sum(${expr}), 0)::text`;
const toMoney = (value: string | null | undefined): number => {
  const n = Number(value ?? 0);
  return Number.isSafeInteger(n) ? n : 0;
};
const count = () => sql<number>`count(*)::int`;
const startOfBusinessDay = (date: string) => new Date(`${date}T00:00:00Z`);
/** Escapes LIKE wildcards so a search for "50%" is literal. */
const likePattern = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
const owedExpr = sql`greatest(${s.orders.total} - (${s.orders.amountPaid} - ${s.orders.amountRefunded}), 0)`;

/** Orders that never became a real sale are left out of "popular" and value figures. */
const NOT_SECURED = ["DRAFT", "AWAITING_PAYMENT", "EXPIRED", "CANCELLED", "DECLINED"];

/* ───────────────────────── Overview ───────────────────────── */

export interface DayCollections {
  date: string;
  received: number;
  refunded: number;
}

export async function getOverview(now = new Date()) {
  const db = await getDb();
  const today = businessDate(now);
  const dayStart = startOfBusinessDay(today);
  const weekStart = startOfBusinessDay(addDays(today, -6));
  const monthStart = startOfBusinessDay(addDays(today, -29));

  const [
    statusRows,
    newTodayRows,
    ledger,
    owedRows,
    weekOrderRows,
    upcoming,
    lowStock,
    recent,
    popular,
  ] = await Promise.all([
    db.select({ status: s.orders.status, n: count() }).from(s.orders).groupBy(s.orders.status),
    db
      .select({ n: count() })
      .from(s.orders)
      .where(and(gte(s.orders.createdAt, dayStart), ne(s.orders.status, "DRAFT"))),
    db
      .select({
        createdAt: s.paymentTransactions.createdAt,
        type: s.paymentTransactions.type,
        amount: s.paymentTransactions.amount,
      })
      .from(s.paymentTransactions)
      .where(gte(s.paymentTransactions.createdAt, weekStart)),
    db
      .select({
        total: sumText(owedExpr),
        n: sql<number>`count(*) filter (where ${owedExpr} > 0)::int`,
      })
      .from(s.orders)
      .where(inArray(s.orders.status, ACTIVE_STATUSES)),
    db
      .select({ total: sumText(sql`${s.orders.total}`), n: count() })
      .from(s.orders)
      .where(and(gte(s.orders.createdAt, weekStart), ne(s.orders.status, "DRAFT"))),
    db
      .select()
      .from(s.orders)
      .where(and(gte(s.orders.fulfilmentDate, today), inArray(s.orders.status, ACTIVE_STATUSES)))
      .orderBy(asc(s.orders.fulfilmentDate), asc(s.orders.slotLabel))
      .limit(6),
    db
      .select()
      .from(s.inventoryItems)
      .where(
        or(
          eq(s.inventoryItems.available, false),
          and(
            eq(s.inventoryItems.tracked, true),
            sql`${s.inventoryItems.onHand} - ${s.inventoryItems.reserved} - ${s.inventoryItems.committed} <= ${s.inventoryItems.lowStockThreshold}`,
          ),
        ),
      )
      .orderBy(asc(s.inventoryItems.name))
      .limit(8),
    db
      .select()
      .from(s.orders)
      .where(ne(s.orders.status, "DRAFT"))
      .orderBy(desc(s.orders.createdAt))
      .limit(8),
    db
      .select({
        name: s.orderItems.name,
        quantity: sql<number>`sum(${s.orderItems.quantity})::int`,
        orders: sql<number>`count(distinct ${s.orderItems.orderId})::int`,
      })
      .from(s.orderItems)
      .innerJoin(s.orders, eq(s.orders.id, s.orderItems.orderId))
      .where(
        and(
          gte(s.orders.createdAt, monthStart),
          notInArray(s.orders.status, NOT_SECURED),
          eq(s.orderItems.kind, "product"),
        ),
      )
      .groupBy(s.orderItems.name)
      .orderBy(desc(sql`sum(${s.orderItems.quantity})`), asc(s.orderItems.name))
      .limit(5),
  ]);

  const byStatus = new Map(statusRows.map((r) => [r.status, r.n]));
  const statusCount = (...statuses: string[]) =>
    statuses.reduce((sum, st) => sum + (byStatus.get(st) ?? 0), 0);

  const days: DayCollections[] = Array.from({ length: 7 }, (_, i) => ({
    date: addDays(today, i - 6),
    received: 0,
    refunded: 0,
  }));
  const dayIndex = new Map(days.map((d, i) => [d.date, i]));
  for (const row of ledger) {
    const day = days[dayIndex.get(businessDate(row.createdAt)) ?? -1];
    if (!day) continue;
    if (row.type === "payment") day.received += row.amount;
    else day.refunded += row.amount;
  }
  const todayRow = days[6];
  const weekReceived = days.reduce((sum, d) => sum + d.received, 0);
  const weekRefunded = days.reduce((sum, d) => sum + d.refunded, 0);

  const recentIds = recent.map((o) => o.id);
  const recentItems = recentIds.length
    ? await db
        .select({
          orderId: s.orderItems.orderId,
          name: s.orderItems.name,
          variantName: s.orderItems.variantName,
        })
        .from(s.orderItems)
        .where(inArray(s.orderItems.orderId, recentIds))
        .orderBy(asc(s.orderItems.sortOrder))
    : [];
  const itemsByOrder = new Map<string, string[]>();
  for (const item of recentItems) {
    const list = itemsByOrder.get(item.orderId) ?? [];
    list.push(item.name);
    itemsByOrder.set(item.orderId, list);
  }

  return {
    today,
    counts: {
      newToday: newTodayRows[0]?.n ?? 0,
      awaitingPayment: statusCount("AWAITING_PAYMENT"),
      awaitingConfirmation: statusCount("AWAITING_CONFIRMATION"),
      preparing: statusCount("PREPARING"),
      ready: statusCount("READY_FOR_PICKUP", "READY_FOR_DISPATCH"),
      readyForPickup: statusCount("READY_FOR_PICKUP"),
      readyForDispatch: statusCount("READY_FOR_DISPATCH"),
    },
    money: {
      receivedToday: todayRow?.received ?? 0,
      refundedToday: todayRow?.refunded ?? 0,
      outstanding: toMoney(owedRows[0]?.total),
      outstandingOrders: owedRows[0]?.n ?? 0,
      weekOrderValue: toMoney(weekOrderRows[0]?.total),
      weekOrderCount: weekOrderRows[0]?.n ?? 0,
      weekReceived,
      weekRefunded,
      weekNet: weekReceived - weekRefunded,
    },
    days,
    upcoming,
    lowStock,
    recent: recent.map((o) => ({ ...o, itemNames: itemsByOrder.get(o.id) ?? [] })),
    popular,
  };
}
export type Overview = Awaited<ReturnType<typeof getOverview>>;

/* ───────────────────────── Orders ───────────────────────── */

export interface OrderFilters {
  q: string;
  status: string;
  payment: string;
  date: string;
  method: string;
  page: number;
}

export async function listOrders(filters: OrderFilters) {
  const db = await getDb();
  const where: SQL[] = [ne(s.orders.status, "DRAFT")];
  if (filters.q) {
    const pattern = likePattern(filters.q);
    const match = or(
      ilike(s.orders.reference, pattern),
      sql`${s.orders.purchaser}->>'name' ilike ${pattern}`,
      sql`${s.orders.purchaser}->>'phone' ilike ${pattern}`,
      sql`${s.orders.recipient}->>'name' ilike ${pattern}`,
    );
    if (match) where.push(match);
  }
  if (filters.status) where.push(eq(s.orders.status, filters.status));
  if (filters.payment) where.push(eq(s.orders.paymentStatus, filters.payment));
  if (filters.date) where.push(eq(s.orders.fulfilmentDate, filters.date));
  if (filters.method === "collection" || filters.method === "delivery")
    where.push(eq(s.orders.fulfilment, filters.method));

  const cond = and(...where);
  const [totalRows, rows] = await Promise.all([
    db.select({ n: count() }).from(s.orders).where(cond),
    db
      .select()
      .from(s.orders)
      .where(cond)
      .orderBy(desc(s.orders.createdAt))
      .limit(PAGE_SIZE)
      .offset((filters.page - 1) * PAGE_SIZE),
  ]);
  return { rows, total: totalRows[0]?.n ?? 0 };
}

export async function getOrderForAdmin(id: string) {
  const db = await getDb();
  const [order] = await db.select().from(s.orders).where(eq(s.orders.id, id)).limit(1);
  if (!order) return null;
  const [detail, notifications, customerRows] = await Promise.all([
    loadOrderDetail(order.id),
    db
      .select()
      .from(s.notifications)
      .where(eq(s.notifications.orderId, order.id))
      .orderBy(desc(s.notifications.createdAt))
      .limit(10),
    db.select().from(s.customers).where(eq(s.customers.id, order.customerId)).limit(1),
  ]);
  return { order, ...detail, notifications, customer: customerRows[0] ?? null };
}

/* ───────────────────────── Custom requests ───────────────────────── */

export async function listCustomRequests(status: string) {
  const db = await getDb();
  const valid = ["new", "quoted", "accepted", "declined", "closed"] as const;
  const wanted = valid.find((v) => v === status);
  return db
    .select()
    .from(s.customRequests)
    .where(wanted ? eq(s.customRequests.status, wanted) : undefined)
    .orderBy(desc(s.customRequests.createdAt))
    .limit(100);
}

export async function getCustomRequest(id: string) {
  const db = await getDb();
  const [request] = await db
    .select()
    .from(s.customRequests)
    .where(eq(s.customRequests.id, id))
    .limit(1);
  if (!request) return null;
  const quotations = await db
    .select()
    .from(s.quotations)
    .where(eq(s.quotations.requestId, request.id))
    .orderBy(desc(s.quotations.createdAt));
  const orderIds = quotations.flatMap((q) => (q.orderId ? [q.orderId] : []));
  const orders = orderIds.length
    ? await db
        .select({ id: s.orders.id, reference: s.orders.reference, status: s.orders.status })
        .from(s.orders)
        .where(inArray(s.orders.id, orderIds))
    : [];
  return { request, quotations, orders };
}

/* ───────────────────────── Fulfilment schedule ───────────────────────── */

export async function getSchedule(now = new Date()) {
  const db = await getDb();
  const today = businessDate(now);
  const last = addDays(today, 6);
  const rows = await db
    .select({ order: s.orders, slotStart: s.deliverySlots.startMinutes })
    .from(s.orders)
    .leftJoin(s.deliverySlots, eq(s.deliverySlots.id, s.orders.slotId))
    .where(
      and(
        gte(s.orders.fulfilmentDate, today),
        lte(s.orders.fulfilmentDate, last),
        notInArray(s.orders.status, NOT_SECURED),
      ),
    )
    .orderBy(
      asc(s.orders.fulfilmentDate),
      sql`${s.deliverySlots.startMinutes} asc nulls last`,
      asc(s.orders.reference),
    );
  const dates = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  return {
    today,
    days: dates.map((date) => {
      const slots: { label: string; start: number; orders: (typeof rows)[number]["order"][] }[] =
        [];
      for (const row of rows) {
        if (row.order.fulfilmentDate !== date) continue;
        const label = row.order.slotLabel || "Time to be agreed";
        const slot = slots.find((x) => x.label === label);
        if (slot) slot.orders.push(row.order);
        else
          slots.push({ label, start: row.slotStart ?? labelMinutes(label), orders: [row.order] });
      }
      slots.sort((x, y) => x.start - y.start || x.label.localeCompare(y.label));
      return { date, slots };
    }),
  };
}

/**
 * Display order for a slot that is no longer linked to a configured slot row:
 * the first clock time in its label ("3:00 PM", "Morning · 9 am – 12 pm").
 * Labels without a time sort last.
 */
function labelMinutes(label: string): number {
  const match = /(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i.exec(label);
  if (!match) return Number.MAX_SAFE_INTEGER;
  const hour = (Number(match[1]) % 12) + (match[3]?.toLowerCase() === "pm" ? 12 : 0);
  return hour * 60 + Number(match[2] ?? 0);
}

/* ───────────────────────── Payments ───────────────────────── */

export interface PaymentFilters {
  q: string;
  provider: string;
  type: string;
  from: string;
  to: string;
  page: number;
}

const OFFLINE_METHODS = ["offline_cash", "offline_mobile_money", "offline_bank"] as const;

export async function listPayments(filters: PaymentFilters) {
  const db = await getDb();
  const where: SQL[] = [];
  if (filters.q) where.push(ilike(s.orders.reference, likePattern(filters.q)));
  if (filters.provider === "mock" || filters.provider === "monime")
    where.push(eq(s.paymentTransactions.method, filters.provider));
  if (filters.provider === "offline")
    where.push(inArray(s.paymentTransactions.method, [...OFFLINE_METHODS]));
  if (filters.type === "payment" || filters.type === "refund")
    where.push(eq(s.paymentTransactions.type, filters.type));
  if (filters.from)
    where.push(gte(s.paymentTransactions.createdAt, startOfBusinessDay(filters.from)));
  if (filters.to)
    where.push(lt(s.paymentTransactions.createdAt, startOfBusinessDay(addDays(filters.to, 1))));
  const cond = where.length ? and(...where) : undefined;

  const [totals, rows] = await Promise.all([
    db
      .select({
        n: count(),
        received: sumText(
          sql`case when ${s.paymentTransactions.type} = 'payment' then ${s.paymentTransactions.amount} else 0 end`,
        ),
        refunded: sumText(
          sql`case when ${s.paymentTransactions.type} = 'refund' then ${s.paymentTransactions.amount} else 0 end`,
        ),
      })
      .from(s.paymentTransactions)
      .innerJoin(s.orders, eq(s.orders.id, s.paymentTransactions.orderId))
      .where(cond),
    db
      .select({
        txn: s.paymentTransactions,
        orderId: s.orders.id,
        orderReference: s.orders.reference,
        minimumDue: s.orders.minimumDue,
        orderTotal: s.orders.total,
        amountPaid: s.orders.amountPaid,
        amountRefunded: s.orders.amountRefunded,
        attemptReference: s.paymentAttempts.reference,
        purpose: s.paymentAttempts.purpose,
      })
      .from(s.paymentTransactions)
      .innerJoin(s.orders, eq(s.orders.id, s.paymentTransactions.orderId))
      .leftJoin(s.paymentAttempts, eq(s.paymentAttempts.id, s.paymentTransactions.attemptId))
      .where(cond)
      .orderBy(desc(s.paymentTransactions.createdAt))
      .limit(PAGE_SIZE)
      .offset((filters.page - 1) * PAGE_SIZE),
  ]);
  return {
    rows,
    total: totals[0]?.n ?? 0,
    received: toMoney(totals[0]?.received),
    refunded: toMoney(totals[0]?.refunded),
  };
}

/** Attempts that did not (or have not yet) become money in the ledger. */
export async function listUnsettledAttempts() {
  const db = await getDb();
  return db
    .select({
      attempt: s.paymentAttempts,
      orderId: s.orders.id,
      orderReference: s.orders.reference,
    })
    .from(s.paymentAttempts)
    .innerJoin(s.orders, eq(s.orders.id, s.paymentAttempts.orderId))
    .where(ne(s.paymentAttempts.status, "SUCCEEDED"))
    .orderBy(desc(s.paymentAttempts.createdAt))
    .limit(15);
}

export async function getPaymentsNeedingAttention() {
  const db = await getDb();
  const [orders, events] = await Promise.all([
    db
      .select()
      .from(s.orders)
      .where(eq(s.orders.flaggedForReview, true))
      .orderBy(desc(s.orders.updatedAt))
      .limit(20),
    db
      .select({
        event: {
          id: s.paymentEvents.id,
          provider: s.paymentEvents.provider,
          type: s.paymentEvents.type,
          outcome: s.paymentEvents.outcome,
          note: s.paymentEvents.note,
          receivedAt: s.paymentEvents.receivedAt,
        },
        orderId: s.orders.id,
        orderReference: s.orders.reference,
      })
      .from(s.paymentEvents)
      .leftJoin(s.orders, eq(s.orders.id, s.paymentEvents.orderId))
      .where(inArray(s.paymentEvents.outcome, ["flagged", "rejected"]))
      .orderBy(desc(s.paymentEvents.receivedAt))
      .limit(20),
  ]);
  return { orders, events };
}

/* ───────────────────────── Refunds ───────────────────────── */

export async function listRefunds() {
  const db = await getDb();
  return db
    .select({
      refund: s.refunds,
      orderReference: s.orders.reference,
      orderStatus: s.orders.status,
      purchaser: s.orders.purchaser,
      amountPaid: s.orders.amountPaid,
      amountRefunded: s.orders.amountRefunded,
    })
    .from(s.refunds)
    .innerJoin(s.orders, eq(s.orders.id, s.refunds.orderId))
    .orderBy(desc(s.refunds.createdAt))
    .limit(100);
}

/* ───────────────────────── Customers ───────────────────────── */

export async function listCustomers(q: string, page: number) {
  const db = await getDb();
  const pattern = q ? likePattern(q) : null;
  const cond = pattern
    ? or(
        ilike(s.customers.name, pattern),
        ilike(s.customers.phone, pattern),
        ilike(s.customers.email, pattern),
      )
    : undefined;
  const [totalRows, rows] = await Promise.all([
    db.select({ n: count() }).from(s.customers).where(cond),
    db
      .select({
        id: s.customers.id,
        name: s.customers.name,
        phone: s.customers.phone,
        email: s.customers.email,
        hasAccount: sql<boolean>`${s.customers.userId} is not null`,
        orders: sql<number>`count(${s.orders.id}) filter (where ${s.orders.status} <> 'DRAFT')::int`,
        lastOrderAt: sql`max(${s.orders.createdAt})`.mapWith(s.orders.createdAt),
      })
      .from(s.customers)
      .leftJoin(s.orders, eq(s.orders.customerId, s.customers.id))
      .where(cond)
      .groupBy(s.customers.id)
      .orderBy(asc(s.customers.name))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
  ]);
  return { rows, total: totalRows[0]?.n ?? 0 };
}

export async function getCustomer(id: string) {
  const db = await getDb();
  const [customer] = await db.select().from(s.customers).where(eq(s.customers.id, id)).limit(1);
  if (!customer) return null;
  const [orders, addresses, requests] = await Promise.all([
    db
      .select()
      .from(s.orders)
      .where(and(eq(s.orders.customerId, id), ne(s.orders.status, "DRAFT")))
      .orderBy(desc(s.orders.createdAt))
      .limit(100),
    db.select().from(s.customerAddresses).where(eq(s.customerAddresses.customerId, id)),
    db
      .select({
        id: s.customRequests.id,
        reference: s.customRequests.reference,
        status: s.customRequests.status,
        createdAt: s.customRequests.createdAt,
      })
      .from(s.customRequests)
      .where(eq(s.customRequests.customerId, id))
      .orderBy(desc(s.customRequests.createdAt)),
  ]);
  return { customer, orders, addresses, requests };
}

/* ───────────────────────── Demo controls ───────────────────────── */

export async function getDemoState() {
  const db = await getDb();
  const [pending, scenario, overdue] = await Promise.all([
    db
      .select({
        attempt: s.paymentAttempts,
        orderId: s.orders.id,
        orderReference: s.orders.reference,
        orderStatus: s.orders.status,
      })
      .from(s.paymentAttempts)
      .innerJoin(s.orders, eq(s.orders.id, s.paymentAttempts.orderId))
      .where(
        and(
          eq(s.paymentAttempts.provider, "mock"),
          inArray(s.paymentAttempts.status, ["CREATED", "PENDING"]),
        ),
      )
      .orderBy(desc(s.paymentAttempts.createdAt))
      .limit(25),
    db
      .select({ id: s.orders.id, status: s.orders.status, paymentStatus: s.orders.paymentStatus })
      .from(s.orders)
      .where(eq(s.orders.reference, "MF-1024"))
      .limit(1),
    db
      .select({ n: count() })
      .from(s.orders)
      .where(
        and(eq(s.orders.status, "AWAITING_PAYMENT"), lt(s.orders.paymentExpiresAt, new Date())),
      ),
  ]);
  return { pending, scenario: scenario[0] ?? null, overdue: overdue[0]?.n ?? 0 };
}
