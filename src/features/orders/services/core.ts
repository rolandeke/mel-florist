import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import { schema as s, type Tx } from "@/db/client";
import { derivePaymentStatus } from "@/features/orders/domain/state-machine";
import type { OrderStatus } from "@/features/orders/domain/types";

export type OrderRow = typeof s.orders.$inferSelect;

export class OrderError extends Error {}

/** Row-locks the order for the rest of the transaction. */
export async function lockOrder(
  tx: Tx,
  where: { id: string } | { reference: string },
): Promise<OrderRow | null> {
  const cond = "id" in where ? eq(s.orders.id, where.id) : eq(s.orders.reference, where.reference);
  const [row] = await tx.select().from(s.orders).where(cond).limit(1).for("update");
  return row ?? null;
}

export const netPaid = (o: Pick<OrderRow, "amountPaid" | "amountRefunded">): number =>
  o.amountPaid - o.amountRefunded;
export const outstanding = (o: Pick<OrderRow, "total" | "amountPaid" | "amountRefunded">): number =>
  Math.max(o.total - netPaid(o), 0);

/** Recomputes payment status from the ledger-backed totals, attempts and refunds. */
export async function refreshPaymentStatus(tx: Tx, orderId: string): Promise<void> {
  const [order] = await tx.select().from(s.orders).where(eq(s.orders.id, orderId)).limit(1);
  if (!order) return;
  const [pending] = await tx
    .select({ n: sql<number>`count(*)::int` })
    .from(s.paymentAttempts)
    .where(
      and(
        eq(s.paymentAttempts.orderId, orderId),
        inArray(s.paymentAttempts.status, ["CREATED", "PENDING"]),
      ),
    );
  const [openRefund] = await tx
    .select({ n: sql<number>`count(*)::int` })
    .from(s.refunds)
    .where(
      and(eq(s.refunds.orderId, orderId), inArray(s.refunds.status, ["requested", "approved"])),
    );
  const paymentStatus = derivePaymentStatus({
    total: order.total,
    minimumDue: order.minimumDue,
    grossPaid: order.amountPaid,
    refunded: order.amountRefunded,
    hasPendingAttempt: (pending?.n ?? 0) > 0,
    hasOpenRefund: (openRefund?.n ?? 0) > 0,
  });
  await tx.update(s.orders).set({ paymentStatus }).where(eq(s.orders.id, orderId));
}

export async function addHistory(
  tx: Tx,
  entry: {
    orderId: string;
    kind?: "status" | "payment" | "note" | "system";
    from?: OrderStatus | null;
    to?: OrderStatus | null;
    message: string;
    customerVisible?: boolean;
    actorType: "customer" | "staff" | "system";
    actorName?: string | null;
  },
): Promise<void> {
  await tx.insert(s.orderStatusHistory).values({
    orderId: entry.orderId,
    kind: entry.kind ?? "status",
    fromStatus: entry.from ?? null,
    toStatus: entry.to ?? null,
    message: entry.message,
    customerVisible: entry.customerVisible ?? false,
    actorType: entry.actorType,
    actorName: entry.actorName ?? null,
  });
}

export async function audit(
  tx: Tx,
  entry: {
    actor: { userId: string; name: string; role: string } | null;
    action: string;
    entityType: string;
    entityId?: string | null;
    summary: string;
    meta?: Record<string, unknown>;
  },
): Promise<void> {
  await tx.insert(s.auditLogs).values({
    actorId: entry.actor?.userId ?? null,
    actorName: entry.actor?.name ?? "System",
    actorRole: entry.actor?.role ?? "system",
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId ?? null,
    summary: entry.summary,
    meta: entry.meta,
  });
}

export const CUSTOMER_COPY: Partial<Record<OrderStatus, string>> = {
  AWAITING_PAYMENT: "Order placed. Awaiting the initial payment.",
  AWAITING_CONFIRMATION: "Initial payment received. Waiting for the shop to confirm.",
  CONFIRMED: "Order confirmed by Mels’ Florist.",
  PREPARING: "Your flowers are being arranged.",
  READY_FOR_PICKUP: "Your order is ready for collection.",
  READY_FOR_DISPATCH: "Your order is ready and waiting for the rider.",
  OUT_FOR_DELIVERY: "Your order is on its way.",
  DELIVERED: "Delivered to the recipient.",
  COLLECTED: "Collected from the shop.",
  COMPLETED: "Order completed. Thank you!",
  CANCELLED: "Order cancelled.",
  DECLINED: "The shop was unable to accept this order.",
  EXPIRED: "Payment was not received in time, so the order expired.",
};
