import "server-only";
import { cookies } from "next/headers";
import { and, eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db/client";
import { getSession } from "@/lib/auth/session";
import { isStaffRole } from "@/lib/auth/permissions";
import { hashToken } from "@/lib/security/tokens";
import type { OrderRow } from "./core";

const cookieName = (reference: string) =>
  `mels_o_${reference.toLowerCase().replace(/[^a-z0-9]/g, "")}`;

/** Remembers the private token on the device that placed the order (httpOnly). */
export async function rememberOrderToken(reference: string, token: string): Promise<void> {
  (await cookies()).set(cookieName(reference), token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
    secure: process.env.NODE_ENV === "production",
  });
}

/** Looks an order up by its private tracking token. The order reference alone never grants access. */
export async function findOrderByToken(token: string): Promise<OrderRow | null> {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return null;
  const db = await getDb();
  const [order] = await db
    .select()
    .from(s.orders)
    .where(
      and(eq(s.orders.accessTokenHash, hashToken(token)), eq(s.orders.accessTokenRevoked, false)),
    )
    .limit(1);
  if (!order || order.accessTokenExpiresAt.getTime() < Date.now()) return null;
  return order;
}

/**
 * Resolves an order by reference for the current visitor. Access is granted to
 * staff, the signed-in customer who owns it, or a device holding its token.
 */
export async function findAuthorisedOrder(
  reference: string,
): Promise<{ order: OrderRow; token: string | null } | null> {
  if (!/^MF-\d{3,8}$/i.test(reference)) return null;
  const db = await getDb();
  const [order] = await db
    .select()
    .from(s.orders)
    .where(eq(s.orders.reference, reference.toUpperCase()))
    .limit(1);
  if (!order) return null;

  const token = (await cookies()).get(cookieName(order.reference))?.value ?? null;
  if (
    token &&
    hashToken(token) === order.accessTokenHash &&
    !order.accessTokenRevoked &&
    order.accessTokenExpiresAt.getTime() > Date.now()
  ) {
    return { order, token };
  }
  const session = await getSession();
  if (!session) return null;
  if (isStaffRole(session.role)) return { order, token: null };
  const [customer] = await db
    .select()
    .from(s.customers)
    .where(eq(s.customers.userId, session.userId))
    .limit(1);
  return customer && customer.id === order.customerId ? { order, token: null } : null;
}

export async function loadOrderDetail(orderId: string) {
  const db = await getDb();
  const [items, history, attempts, transactions, refunds] = await Promise.all([
    db
      .select()
      .from(s.orderItems)
      .where(eq(s.orderItems.orderId, orderId))
      .orderBy(s.orderItems.sortOrder),
    db
      .select()
      .from(s.orderStatusHistory)
      .where(eq(s.orderStatusHistory.orderId, orderId))
      .orderBy(s.orderStatusHistory.createdAt),
    db
      .select()
      .from(s.paymentAttempts)
      .where(eq(s.paymentAttempts.orderId, orderId))
      .orderBy(s.paymentAttempts.createdAt),
    db
      .select()
      .from(s.paymentTransactions)
      .where(eq(s.paymentTransactions.orderId, orderId))
      .orderBy(s.paymentTransactions.createdAt),
    db.select().from(s.refunds).where(eq(s.refunds.orderId, orderId)).orderBy(s.refunds.createdAt),
  ]);
  return { items, history, attempts, transactions, refunds };
}
export type OrderDetail = Awaited<ReturnType<typeof loadOrderDetail>>;
