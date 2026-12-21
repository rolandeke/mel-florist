import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { getEnv } from "@/config/env";
import { getDb, schema as s, type Tx } from "@/db/client";
import { validatePaymentAmount } from "@/features/deposits/domain/calculate";
import { commitStock } from "@/features/inventory/service";
import { recordNotification } from "@/features/notifications/service";
import type { OrderStatus } from "@/features/orders/domain/types";
import {
  addHistory,
  audit,
  lockOrder,
  netPaid,
  outstanding,
  refreshPaymentStatus,
  OrderError,
  type OrderRow,
} from "@/features/orders/services/core";
import { applyTransition } from "@/features/orders/services/transitions";
import { decidePaymentEvent, type ProviderEvent } from "@/features/payments/domain/process-event";
import { formatMoney, type Money } from "@/lib/money";
import { getPaymentProvider, onlinePaymentsOpen } from "@/lib/payments";

const CLOSED: OrderStatus[] = ["CANCELLED", "DECLINED", "EXPIRED", "COMPLETED"];

export class PaymentError extends Error {}

/** What a customer may pay right now on an order. */
export function paymentWindow(order: OrderRow): {
  minimum: Money;
  outstanding: Money;
  purpose: "initial" | "balance";
} {
  const owed = outstanding(order);
  const stillRequired = Math.max(order.minimumDue - netPaid(order), 0);
  // Before the minimum is met the customer chooses between the minimum and the total.
  // Afterwards the remaining balance is settled in one payment.
  return stillRequired > 0
    ? { minimum: Math.min(stillRequired, owed), outstanding: owed, purpose: "initial" }
    : { minimum: owed, outstanding: owed, purpose: "balance" };
}

/**
 * Creates a payment attempt and a provider checkout session for it.
 * The amount is validated on the server against the order's own immutable
 * policy snapshot — the value sent by the browser is only a request.
 */
export async function startPayment(
  orderId: string,
  requestedAmount: unknown,
): Promise<{ redirectUrl: string; attemptReference: string }> {
  if (!onlinePaymentsOpen())
    throw new PaymentError(
      "Online payment is not open yet. Please message us on WhatsApp to complete your order.",
    );
  const db = await getDb();
  const provider = getPaymentProvider();
  const env = getEnv();

  const attempt = await db.transaction(async (tx) => {
    const order = await lockOrder(tx, { id: orderId });
    if (!order) throw new PaymentError("Order not found.");
    if (CLOSED.includes(order.status as OrderStatus))
      throw new PaymentError("This order is no longer open for payment.");
    if (
      order.status === "AWAITING_PAYMENT" &&
      order.paymentExpiresAt &&
      order.paymentExpiresAt < new Date()
    ) {
      throw new PaymentError(
        "The payment window for this order has closed. Please place the order again.",
      );
    }
    const window = paymentWindow(order);
    const check = validatePaymentAmount(requestedAmount, {
      minimum: window.minimum,
      outstanding: window.outstanding,
      policy: order.policySnapshot.config,
    });
    if (!check.ok) throw new PaymentError(check.message);

    // Only one open attempt per order: earlier unfinished ones are closed first.
    await tx
      .update(s.paymentAttempts)
      .set({ status: "CANCELLED", failureReason: "Superseded by a new payment attempt." })
      .where(
        and(
          eq(s.paymentAttempts.orderId, order.id),
          inArray(s.paymentAttempts.status, ["CREATED", "PENDING"]),
        ),
      );

    const [{ n } = { n: 0 }] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(s.paymentAttempts)
      .where(eq(s.paymentAttempts.orderId, order.id));
    const expiry = new Date(Date.now() + order.policySnapshot.config.paymentExpiryMinutes * 60_000);
    const [row] = await tx
      .insert(s.paymentAttempts)
      .values({
        reference: `PA-${order.reference.replace(/^MF-/, "")}-${n + 1}`,
        orderId: order.id,
        purpose: window.purpose,
        amount: check.amount,
        status: "CREATED",
        provider: provider.name,
        idempotencyKey: randomUUID(),
        expiresAt: expiry,
      })
      .returning();
    await refreshPaymentStatus(tx, order.id);
    return { row: row!, orderReference: order.reference };
  });

  try {
    const session = await provider.createCheckout({
      attemptReference: attempt.row.reference,
      orderReference: attempt.orderReference,
      amount: attempt.row.amount,
      currency: "SLE",
      description: `${attempt.row.purpose === "initial" ? "Payment" : "Balance"} for order ${attempt.orderReference}`,
      idempotencyKey: attempt.row.idempotencyKey,
      returnUrl: `${env.NEXT_PUBLIC_APP_URL}/api/payments/return?attempt=${attempt.row.reference}`,
      cancelUrl: `${env.NEXT_PUBLIC_APP_URL}/api/payments/return?attempt=${attempt.row.reference}&cancelled=1`,
    });
    await db
      .update(s.paymentAttempts)
      .set({
        status: "PENDING",
        providerSessionId: session.sessionId,
        checkoutUrl: session.redirectUrl,
        expiresAt: session.expiresAt ?? attempt.row.expiresAt,
      })
      .where(eq(s.paymentAttempts.id, attempt.row.id));
    return { redirectUrl: session.redirectUrl, attemptReference: attempt.row.reference };
  } catch (err) {
    await db.transaction(async (tx) => {
      await tx
        .update(s.paymentAttempts)
        .set({ status: "FAILED", failureReason: "The payment provider could not be reached." })
        .where(eq(s.paymentAttempts.id, attempt.row.id));
      await refreshPaymentStatus(tx, orderId);
    });
    console.error(
      "[payments] checkout session could not be created:",
      err instanceof Error ? err.message : "unknown error",
    );
    throw new PaymentError("We could not start the payment. Please try again in a moment.");
  }
}

/**
 * Credits verified money to an order and advances it when the minimum is met.
 * Shared by provider events and authorised offline payments.
 */
async function creditPayment(
  tx: Tx,
  order: OrderRow,
  input: {
    amount: Money;
    method: "mock" | "monime" | "offline_cash" | "offline_mobile_money" | "offline_bank";
    attemptId?: string | null;
    providerRef?: string | null;
    note?: string | null;
    recordedBy?: string | null;
    allowAutoAdvance: boolean;
  },
): Promise<void> {
  await tx.insert(s.paymentTransactions).values({
    orderId: order.id,
    attemptId: input.attemptId ?? null,
    type: "payment",
    method: input.method,
    amount: input.amount,
    providerRef: input.providerRef ?? null,
    note: input.note ?? null,
    recordedBy: input.recordedBy ?? null,
  });
  const amountPaid = order.amountPaid + input.amount;
  await tx.update(s.orders).set({ amountPaid }).where(eq(s.orders.id, order.id));
  const offline = input.method.startsWith("offline");
  await addHistory(tx, {
    orderId: order.id,
    kind: "payment",
    message: `Payment of ${formatMoney(input.amount)} received${offline ? " at the shop" : ""}.`,
    customerVisible: true,
    actorType: offline ? "staff" : "system",
    actorName: input.recordedBy ?? null,
  });
  await recordNotification(tx, {
    template: "payment_received",
    orderId: order.id,
    phone: order.purchaser.phone,
    email: order.purchaser.email,
    preview: `Thank you! We received ${formatMoney(input.amount)} for order ${order.reference}.`,
  });

  const updated: OrderRow = { ...order, amountPaid };
  if (
    input.allowAutoAdvance &&
    order.status === "AWAITING_PAYMENT" &&
    netPaid(updated) >= order.minimumDue
  ) {
    await commitStock(tx, order.id);
    await applyTransition(tx, updated, "AWAITING_CONFIRMATION", { type: "system" });
  } else {
    await refreshPaymentStatus(tx, order.id);
  }
}

export interface EventResult {
  outcome: "applied" | "duplicate" | "ignored" | "flagged" | "rejected";
  note: string;
  orderReference?: string;
}

/**
 * Single entry point for every provider event (webhook, simulated outcome or
 * reconciliation). Runs in one transaction with the attempt and order locked.
 */
export async function handleProviderEvent(
  event: ProviderEvent,
  rawPayload: Record<string, unknown> = {},
): Promise<EventResult> {
  const db = await getDb();
  return db.transaction(async (tx) => {
    const [attempt] = await tx
      .select()
      .from(s.paymentAttempts)
      .where(
        and(
          eq(s.paymentAttempts.provider, event.provider),
          eq(s.paymentAttempts.providerSessionId, event.sessionId),
        ),
      )
      .limit(1)
      .for("update");
    const order = attempt ? await lockOrder(tx, { id: attempt.orderId }) : null;
    const [seen] = await tx
      .select({ id: s.paymentEvents.id })
      .from(s.paymentEvents)
      .where(
        and(
          eq(s.paymentEvents.provider, event.provider),
          eq(s.paymentEvents.eventId, event.eventId),
        ),
      )
      .limit(1);

    const decision = decidePaymentEvent(event, {
      alreadyProcessed: Boolean(seen),
      attempt: attempt
        ? { status: attempt.status, amount: attempt.amount, currency: attempt.currency }
        : null,
      order: order
        ? { status: order.status as OrderStatus, outstanding: outstanding(order) }
        : null,
    });

    if (seen)
      return { outcome: decision.outcome, note: decision.note, orderReference: order?.reference };

    // Every event is kept, including rejected ones. Amounts and ids only — no customer data.
    await tx.insert(s.paymentEvents).values({
      provider: event.provider,
      eventId: event.eventId,
      type: `payment.${event.type}`,
      attemptId: attempt?.id ?? null,
      orderId: order?.id ?? null,
      payload: {
        ...rawPayload,
        amount: event.amount ?? null,
        currency: event.currency ?? null,
        sessionId: event.sessionId,
      },
      outcome: decision.outcome,
      note: decision.note,
    });
    if (!attempt || !order) return { outcome: decision.outcome, note: decision.note };

    if (decision.attemptStatus) {
      await tx
        .update(s.paymentAttempts)
        .set({
          status: decision.attemptStatus,
          failureReason:
            decision.attemptStatus === "FAILED"
              ? (event.failureReason ?? "The payment was not completed.")
              : attempt.failureReason,
        })
        .where(eq(s.paymentAttempts.id, attempt.id));
    }
    if (decision.flag) {
      await tx
        .update(s.orders)
        .set({ flaggedForReview: true, reviewNote: decision.flag })
        .where(eq(s.orders.id, order.id));
      await addHistory(tx, {
        orderId: order.id,
        kind: "system",
        message: `Flagged for review: ${decision.flag}`,
        actorType: "system",
      });
    }
    if (decision.recordPayment) {
      await creditPayment(tx, order, {
        amount: decision.recordPayment.amount,
        method: event.provider,
        attemptId: attempt.id,
        providerRef: event.providerRef ?? event.eventId,
        allowAutoAdvance: decision.allowAutoAdvance,
      });
    } else {
      if (decision.attemptStatus === "FAILED" || decision.attemptStatus === "CANCELLED") {
        await addHistory(tx, {
          orderId: order.id,
          kind: "payment",
          message:
            decision.attemptStatus === "FAILED"
              ? "A payment attempt was unsuccessful. Nothing was charged."
              : "A payment attempt was cancelled.",
          customerVisible: true,
          actorType: "system",
        });
      }
      await refreshPaymentStatus(tx, order.id);
    }
    return { outcome: decision.outcome, note: decision.note, orderReference: order.reference };
  });
}

type Staff = { userId: string; name: string; role: string };

/** Cash / transfer taken at the shop. Requires a reason and is always audited. Never recorded against a provider. */
export async function recordOfflinePayment(input: {
  orderId: string;
  amount: Money;
  method: "offline_cash" | "offline_mobile_money" | "offline_bank";
  reason: string;
  staff: Staff;
}): Promise<void> {
  const reason = input.reason.trim();
  if (reason.length < 5)
    throw new PaymentError("Please enter a reason for recording this payment.");
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0)
    throw new PaymentError("Enter a valid amount.");
  const db = await getDb();
  await db.transaction(async (tx) => {
    const order = await lockOrder(tx, { id: input.orderId });
    if (!order) throw new OrderError("Order not found.");
    if (["CANCELLED", "DECLINED", "COMPLETED"].includes(order.status))
      throw new PaymentError("Payments cannot be recorded on a closed order.");
    const owed = outstanding(order);
    if (input.amount > owed)
      throw new PaymentError(
        `The most that can be recorded is ${formatMoney(owed)}, the amount outstanding.`,
      );
    await creditPayment(tx, order, {
      amount: input.amount,
      method: input.method,
      note: reason,
      recordedBy: input.staff.name,
      allowAutoAdvance: true,
    });
    await audit(tx, {
      actor: input.staff,
      action: "payment.offline_recorded",
      entityType: "order",
      entityId: order.id,
      summary: `Recorded ${formatMoney(input.amount)} (${input.method.replace("offline_", "").replace("_", " ")}) for ${order.reference}.`,
      meta: { amount: input.amount, method: input.method, reason },
    });
  });
}

export async function requestRefund(input: {
  orderId: string;
  amount: Money;
  reason: string;
  staff: Staff;
}): Promise<void> {
  const reason = input.reason.trim();
  if (reason.length < 5) throw new PaymentError("Please enter a reason for the refund.");
  const db = await getDb();
  await db.transaction(async (tx) => {
    const order = await lockOrder(tx, { id: input.orderId });
    if (!order) throw new OrderError("Order not found.");
    const [open] = await tx
      .select({ total: sql<number>`coalesce(sum(${s.refunds.amount}),0)::int` })
      .from(s.refunds)
      .where(
        and(eq(s.refunds.orderId, order.id), inArray(s.refunds.status, ["requested", "approved"])),
      );
    const refundable = netPaid(order) - (open?.total ?? 0);
    if (!Number.isSafeInteger(input.amount) || input.amount <= 0 || input.amount > refundable) {
      throw new PaymentError(
        `The refund must be between ${formatMoney(1)} and ${formatMoney(Math.max(refundable, 0))}.`,
      );
    }
    await tx.insert(s.refunds).values({
      orderId: order.id,
      amount: input.amount,
      reason,
      status: "requested",
      requestedBy: input.staff.name,
    });
    await addHistory(tx, {
      orderId: order.id,
      kind: "payment",
      message: `A refund of ${formatMoney(input.amount)} is being reviewed.`,
      customerVisible: true,
      actorType: "staff",
      actorName: input.staff.name,
    });
    await audit(tx, {
      actor: input.staff,
      action: "refund.requested",
      entityType: "order",
      entityId: order.id,
      summary: `Refund of ${formatMoney(input.amount)} requested for ${order.reference}.`,
      meta: { amount: input.amount, reason },
    });
    await refreshPaymentStatus(tx, order.id);
  });
}

export async function resolveRefund(input: {
  refundId: string;
  decision: "complete" | "reject";
  method?: string;
  reference?: string;
  staff: Staff;
}): Promise<void> {
  const db = await getDb();
  const provider = getPaymentProvider();
  await db.transaction(async (tx) => {
    const [refund] = await tx
      .select()
      .from(s.refunds)
      .where(eq(s.refunds.id, input.refundId))
      .limit(1)
      .for("update");
    if (!refund || !["requested", "approved"].includes(refund.status))
      throw new PaymentError("This refund has already been resolved.");
    const order = await lockOrder(tx, { id: refund.orderId });
    if (!order) throw new OrderError("Order not found.");

    if (input.decision === "reject") {
      await tx
        .update(s.refunds)
        .set({ status: "rejected", reviewedBy: input.staff.name })
        .where(eq(s.refunds.id, refund.id));
      await addHistory(tx, {
        orderId: order.id,
        kind: "payment",
        message: "The refund request was not approved. Please contact the shop.",
        customerVisible: true,
        actorType: "staff",
        actorName: input.staff.name,
      });
    } else {
      if (refund.amount > netPaid(order))
        throw new PaymentError("The refund is larger than the amount held for this order.");
      // The demo provider simulates the transfer. Monime has no refund API, so in
      // live mode the owner refunds in the Monime dashboard and records the reference here.
      let reference = input.reference?.trim() || null;
      let method = input.method?.trim() || null;
      if (provider.name === "mock") {
        const result = await provider.requestRefund({
          providerRef: refund.id,
          amount: refund.amount,
        });
        reference = reference ?? result.reference ?? null;
        method = method ?? "Simulated refund (demo)";
      } else if (!reference || !method) {
        throw new PaymentError("Enter how the refund was sent and its reference.");
      }
      await tx
        .update(s.refunds)
        .set({ status: "completed", reviewedBy: input.staff.name, reference, method })
        .where(eq(s.refunds.id, refund.id));
      await tx.insert(s.paymentTransactions).values({
        orderId: order.id,
        type: "refund",
        method: provider.name === "mock" ? "mock" : "offline_mobile_money",
        amount: refund.amount,
        providerRef: `refund_${refund.id}`,
        note: `${method} · ${reference}`,
        recordedBy: input.staff.name,
      });
      await tx
        .update(s.orders)
        .set({ amountRefunded: order.amountRefunded + refund.amount })
        .where(eq(s.orders.id, order.id));
      await addHistory(tx, {
        orderId: order.id,
        kind: "payment",
        message: `Refund of ${formatMoney(refund.amount)} completed.`,
        customerVisible: true,
        actorType: "staff",
        actorName: input.staff.name,
      });
      await recordNotification(tx, {
        template: "refund_update",
        orderId: order.id,
        phone: order.purchaser.phone,
        email: order.purchaser.email,
        preview: `Your refund of ${formatMoney(refund.amount)} for order ${order.reference} has been sent.`,
      });
    }
    await audit(tx, {
      actor: input.staff,
      action: `refund.${input.decision === "complete" ? "completed" : "rejected"}`,
      entityType: "order",
      entityId: order.id,
      summary: `Refund of ${formatMoney(refund.amount)} ${input.decision === "complete" ? "completed" : "rejected"} for ${order.reference}.`,
    });
    await refreshPaymentStatus(tx, order.id);
  });
}

/** Demo / mock only: delivers a simulated outcome for an open mock session through the real event pipeline. */
export async function simulateMockOutcome(
  sessionId: string,
  outcome: "success" | "failed" | "cancelled" | "expired" | "pending" | "underpaid" | "duplicate",
): Promise<EventResult> {
  if (getPaymentProvider().name !== "mock")
    throw new PaymentError("Simulated payments are not available.");
  const db = await getDb();
  const [attempt] = await db
    .select()
    .from(s.paymentAttempts)
    .where(
      and(
        eq(s.paymentAttempts.provider, "mock"),
        eq(s.paymentAttempts.providerSessionId, sessionId),
      ),
    )
    .limit(1);
  if (!attempt) throw new PaymentError("Payment session not found.");
  const base = {
    provider: "mock" as const,
    sessionId,
    providerRef: `mock_txn_${randomUUID().slice(0, 12)}`,
  };
  const eventId = `mock_evt_${randomUUID().slice(0, 16)}`;
  const raw = { simulated: true, outcome };
  if (outcome === "success" || outcome === "duplicate" || outcome === "underpaid") {
    const event: ProviderEvent = {
      ...base,
      eventId,
      type: "succeeded",
      amount: outcome === "underpaid" ? Math.max(attempt.amount - 5000, 100) : attempt.amount,
      currency: "SLE",
    };
    const first = await handleProviderEvent(event, raw);
    // "duplicate" replays the very same event to prove it is only credited once.
    return outcome === "duplicate" ? handleProviderEvent(event, raw) : first;
  }
  const type =
    outcome === "failed"
      ? "failed"
      : outcome === "cancelled"
        ? "cancelled"
        : outcome === "expired"
          ? "expired"
          : "pending";
  return handleProviderEvent(
    {
      ...base,
      eventId,
      type,
      failureReason: outcome === "failed" ? "Insufficient funds (simulated)." : undefined,
    },
    raw,
  );
}

/** Asks the provider for the authoritative state of a pending attempt (used on return and by staff). */
export async function reconcileAttempt(attemptReference: string): Promise<void> {
  const db = await getDb();
  const [attempt] = await db
    .select()
    .from(s.paymentAttempts)
    .where(eq(s.paymentAttempts.reference, attemptReference))
    .limit(1);
  if (
    !attempt ||
    !attempt.providerSessionId ||
    attempt.provider !== "monime" ||
    !["CREATED", "PENDING"].includes(attempt.status)
  )
    return;
  const state = await getPaymentProvider().getSessionState(attempt.providerSessionId);
  if (state.state === "pending") return;
  await handleProviderEvent(
    {
      provider: "monime",
      eventId: `reconcile_${attempt.providerSessionId}_${state.state}`,
      type: state.state === "completed" ? "succeeded" : state.state,
      sessionId: attempt.providerSessionId,
      amount: state.amount,
      currency: state.currency,
      providerRef: attempt.providerSessionId,
    },
    { source: "reconciliation" },
  );
}
