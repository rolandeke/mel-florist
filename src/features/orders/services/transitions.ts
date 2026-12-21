import "server-only";
import { and, eq, inArray, lt } from "drizzle-orm";
import { getDb, schema as s, type Tx } from "@/db/client";
import { fulfilStock, hasLiveReservation, releaseStock } from "@/features/inventory/service";
import { recordNotification, type NotificationTemplate } from "@/features/notifications/service";
import { assertTransition, TransitionError } from "@/features/orders/domain/state-machine";
import { ORDER_STATUS_LABELS, type Actor, type OrderStatus } from "@/features/orders/domain/types";
import { releasePromotion, retakePromotion } from "@/features/promotions/service";
import { formatMoney } from "@/lib/money";
import {
  CUSTOMER_COPY,
  OrderError,
  addHistory,
  audit,
  lockOrder,
  netPaid,
  refreshPaymentStatus,
  type OrderRow,
} from "./core";

export interface ActorInfo {
  type: Actor;
  user?: { userId: string; name: string; role: string } | null;
}

const NOTIFY: Partial<Record<OrderStatus, NotificationTemplate>> = {
  CONFIRMED: "order_confirmed",
  READY_FOR_PICKUP: "order_ready",
  OUT_FOR_DELIVERY: "out_for_delivery",
  COMPLETED: "order_completed",
  CANCELLED: "order_cancelled",
  DECLINED: "order_cancelled",
};

/**
 * Applies one status change inside the caller's transaction. All guards from
 * the state machine run here, against freshly locked data — never in the UI.
 */
export async function applyTransition(
  tx: Tx,
  order: OrderRow,
  to: OrderStatus,
  actor: ActorInfo,
  opts: { reason?: string } = {},
): Promise<void> {
  assertTransition(order.status as OrderStatus, to, actor.type, {
    fulfilment: order.fulfilment,
    total: order.total,
    minimumDue: order.minimumDue,
    netPaid: netPaid(order),
    balanceRequiredBeforeDispatch: order.policySnapshot.config.balanceRequiredBeforeDispatch,
  });
  const from = order.status as OrderStatus;
  const paid = netPaid(order);

  if (
    from === "EXPIRED" &&
    to === "AWAITING_CONFIRMATION" &&
    !(await hasLiveReservation(tx, order.id))
  ) {
    // Stock was released when the order expired; the florist confirms they can still make it.
    await addHistory(tx, {
      orderId: order.id,
      kind: "note",
      message: "Reinstated after expiry — stock was released and must be checked by hand.",
      actorType: "staff",
      actorName: actor.user?.name,
    });
  }

  const patch: Partial<OrderRow> = { status: to };
  if (to === "DECLINED" || to === "CANCELLED")
    patch.declineReason = opts.reason?.trim() || order.declineReason;
  if (to !== "AWAITING_PAYMENT") patch.paymentExpiresAt = null;
  if (from === "EXPIRED") {
    patch.flaggedForReview = false;
    patch.reviewNote = null;
  }
  await tx.update(s.orders).set(patch).where(eq(s.orders.id, order.id));

  if (order.promoCode) {
    const ending = to === "CANCELLED" || to === "DECLINED" || to === "EXPIRED";
    if (ending && from !== "EXPIRED") await releasePromotion(tx, order.promoCode);
    else if (from === "EXPIRED" && !ending) await retakePromotion(tx, order.promoCode);
  }

  if (to === "CANCELLED" || to === "DECLINED" || to === "EXPIRED") {
    await releaseStock(tx, order.id);
    await tx
      .update(s.paymentAttempts)
      .set({ status: to === "EXPIRED" ? "EXPIRED" : "CANCELLED" })
      .where(
        and(
          eq(s.paymentAttempts.orderId, order.id),
          inArray(s.paymentAttempts.status, ["CREATED", "PENDING"]),
        ),
      );
    if (paid > 0 && to === "EXPIRED") {
      // Money below the minimum was received but the order lapsed. It is kept on the
      // ledger and raised for the shop to decide: reinstate the order or refund it.
      await tx
        .update(s.orders)
        .set({
          flaggedForReview: true,
          reviewNote: `Expired holding ${formatMoney(paid)} below the minimum payment. Reinstate the order or open a refund.`,
        })
        .where(eq(s.orders.id, order.id));
      await addHistory(tx, {
        orderId: order.id,
        kind: "payment",
        message: `The ${formatMoney(paid)} you paid is safe. The shop will contact you about it.`,
        customerVisible: true,
        actorType: "system",
      });
    }
    if (paid > 0 && to !== "EXPIRED") {
      // Money already received is never dropped: a refund is opened for review.
      await tx.insert(s.refunds).values({
        orderId: order.id,
        amount: paid,
        reason:
          to === "DECLINED"
            ? `Order declined${opts.reason ? `: ${opts.reason}` : "."}`
            : `Order cancelled${opts.reason ? `: ${opts.reason}` : "."}`,
        status: "requested",
        requestedBy: actor.user?.name ?? "System",
      });
      await addHistory(tx, {
        orderId: order.id,
        kind: "payment",
        message: `A refund of ${formatMoney(paid)} is being reviewed.`,
        customerVisible: true,
        actorType: "system",
      });
    }
  }
  if (to === "COLLECTED" || to === "DELIVERED")
    await fulfilStock(tx, order.id, actor.user?.name ?? null);

  const reasonNote =
    opts.reason && (to === "DECLINED" || to === "CANCELLED") ? ` ${opts.reason.trim()}` : "";
  await addHistory(tx, {
    orderId: order.id,
    from,
    to,
    message: `${CUSTOMER_COPY[to] ?? ORDER_STATUS_LABELS[to]}${reasonNote}`,
    customerVisible: true,
    actorType: actor.type,
    actorName: actor.user?.name ?? null,
  });
  if (actor.type === "staff") {
    await audit(tx, {
      actor: actor.user ?? null,
      action: "order.status_changed",
      entityType: "order",
      entityId: order.id,
      summary: `${order.reference}: ${ORDER_STATUS_LABELS[from]} → ${ORDER_STATUS_LABELS[to]}`,
      meta: opts.reason ? { reason: opts.reason } : undefined,
    });
  }
  const template = NOTIFY[to];
  if (template) {
    await recordNotification(tx, {
      template,
      orderId: order.id,
      phone: order.purchaser.phone,
      email: order.purchaser.email,
      preview: `Order ${order.reference}: ${CUSTOMER_COPY[to] ?? ORDER_STATUS_LABELS[to]}`,
    });
  }
  await refreshPaymentStatus(tx, order.id);
}

export type TransitionResult = { ok: true } | { ok: false; message: string };

export async function transitionOrder(
  orderId: string,
  to: OrderStatus,
  actor: ActorInfo,
  opts: { reason?: string } = {},
): Promise<TransitionResult> {
  const db = await getDb();
  try {
    await db.transaction(async (tx) => {
      const order = await lockOrder(tx, { id: orderId });
      if (!order) throw new OrderError("Order not found.");
      if (
        (to === "DECLINED" || to === "CANCELLED") &&
        actor.type === "staff" &&
        !opts.reason?.trim()
      ) {
        throw new OrderError("Please give a reason — the customer will see it.");
      }
      await applyTransition(tx, order, to, actor, opts);
    });
    return { ok: true };
  } catch (err) {
    if (err instanceof TransitionError || err instanceof OrderError)
      return { ok: false, message: err.message };
    throw err;
  }
}

/** Expires unpaid orders whose payment window has closed and releases their stock. Idempotent. */
export async function expireOverdueOrders(now = new Date()): Promise<number> {
  const db = await getDb();
  const due = await db
    .select({ id: s.orders.id })
    .from(s.orders)
    .where(and(eq(s.orders.status, "AWAITING_PAYMENT"), lt(s.orders.paymentExpiresAt, now)));
  let count = 0;
  for (const { id } of due) {
    await db.transaction(async (tx) => {
      const order = await lockOrder(tx, { id });
      if (
        !order ||
        order.status !== "AWAITING_PAYMENT" ||
        !order.paymentExpiresAt ||
        order.paymentExpiresAt > now
      )
        return;
      if (netPaid(order) >= order.minimumDue) return;
      await applyTransition(tx, order, "EXPIRED", { type: "system" });
      count++;
    });
  }
  return count;
}

const SWEEP_INTERVAL_MS = 60_000;
const sweepState = globalThis as unknown as { __melsLastExpirySweep?: number };

/**
 * Expires unpaid orders whose payment window has closed, at most once a minute.
 * There is no background scheduler, so this runs opportunistically from the
 * places that need accurate stock and slot capacity (availability, placing an
 * order, starting a payment, the dashboard). Must never be called inside a
 * transaction: it opens its own. Failures are swallowed so a sweep can never
 * break the request that triggered it; the next one retries.
 */
export async function sweepExpiredOrders(now = new Date()): Promise<void> {
  const last = sweepState.__melsLastExpirySweep ?? 0;
  if (now.getTime() - last < SWEEP_INTERVAL_MS) return;
  sweepState.__melsLastExpirySweep = now.getTime();
  try {
    await expireOverdueOrders(now);
  } catch {
    sweepState.__melsLastExpirySweep = last;
  }
}
