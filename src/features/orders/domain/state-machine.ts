import type { Money } from "@/lib/money";
import type { Actor, Fulfilment, OrderStatus, PaymentStatus } from "./types";

/**
 * Explicit order state machine. Order status and payment status are separate;
 * guards connect them (e.g. nothing is confirmed without the minimum payment).
 * This module is pure — services call it inside a database transaction.
 */
export interface TransitionContext {
  fulfilment: Fulfilment;
  total: Money;
  minimumDue: Money;
  /** Verified payments received, net of refunds. */
  netPaid: Money;
  /** From the order's immutable policy snapshot. */
  balanceRequiredBeforeDispatch: boolean;
}

interface Rule {
  to: OrderStatus;
  actors: Actor[];
  fulfilment?: Fulfilment;
  guard?: (ctx: TransitionContext) => string | null;
}

const depositMet = (ctx: TransitionContext): string | null =>
  ctx.netPaid >= ctx.minimumDue
    ? null
    : "The required initial payment has not been received for this order.";

const balanceSettled = (ctx: TransitionContext): string | null =>
  ctx.netPaid >= ctx.total ? null : "The outstanding balance must be settled first.";

const dispatchAllowed = (ctx: TransitionContext): string | null =>
  ctx.balanceRequiredBeforeDispatch ? balanceSettled(ctx) : depositMet(ctx);

const TRANSITIONS: Record<OrderStatus, Rule[]> = {
  DRAFT: [{ to: "AWAITING_PAYMENT", actors: ["system", "customer"] }],
  AWAITING_PAYMENT: [
    { to: "AWAITING_CONFIRMATION", actors: ["system"], guard: depositMet },
    { to: "EXPIRED", actors: ["system"] },
    { to: "CANCELLED", actors: ["customer", "staff", "system"] },
  ],
  AWAITING_CONFIRMATION: [
    { to: "CONFIRMED", actors: ["staff"], guard: depositMet },
    { to: "DECLINED", actors: ["staff"] },
    { to: "CANCELLED", actors: ["staff"] },
  ],
  CONFIRMED: [
    { to: "PREPARING", actors: ["staff"], guard: depositMet },
    { to: "CANCELLED", actors: ["staff"] },
  ],
  PREPARING: [
    { to: "READY_FOR_PICKUP", actors: ["staff"], fulfilment: "collection", guard: depositMet },
    { to: "READY_FOR_DISPATCH", actors: ["staff"], fulfilment: "delivery", guard: depositMet },
    { to: "CANCELLED", actors: ["staff"] },
  ],
  READY_FOR_PICKUP: [
    { to: "COLLECTED", actors: ["staff"], fulfilment: "collection", guard: balanceSettled },
    { to: "CANCELLED", actors: ["staff"] },
  ],
  READY_FOR_DISPATCH: [
    { to: "OUT_FOR_DELIVERY", actors: ["staff"], fulfilment: "delivery", guard: dispatchAllowed },
    { to: "CANCELLED", actors: ["staff"] },
  ],
  OUT_FOR_DELIVERY: [
    { to: "DELIVERED", actors: ["staff"], fulfilment: "delivery", guard: balanceSettled },
  ],
  DELIVERED: [{ to: "COMPLETED", actors: ["staff", "system"] }],
  COLLECTED: [{ to: "COMPLETED", actors: ["staff", "system"] }],
  COMPLETED: [],
  DECLINED: [],
  CANCELLED: [],
  // A verified payment that arrives after expiry is flagged; staff may reinstate.
  EXPIRED: [{ to: "AWAITING_CONFIRMATION", actors: ["staff"], guard: depositMet }],
};

export type TransitionCheck = { ok: true } | { ok: false; reason: string };

export function canTransition(
  from: OrderStatus,
  to: OrderStatus,
  actor: Actor,
  ctx: TransitionContext,
): TransitionCheck {
  const rule = TRANSITIONS[from].find((r) => r.to === to);
  if (!rule) {
    return {
      ok: false,
      reason: `An order that is ${label(from)} cannot be moved to ${label(to)}.`,
    };
  }
  if (!rule.actors.includes(actor)) {
    return { ok: false, reason: "You are not permitted to make this change to the order." };
  }
  if (rule.fulfilment && rule.fulfilment !== ctx.fulfilment) {
    return {
      ok: false,
      reason: `This step only applies to ${rule.fulfilment} orders.`,
    };
  }
  const blocked = rule.guard?.(ctx) ?? null;
  return blocked ? { ok: false, reason: blocked } : { ok: true };
}

export class TransitionError extends Error {}

export function assertTransition(
  from: OrderStatus,
  to: OrderStatus,
  actor: Actor,
  ctx: TransitionContext,
): void {
  const check = canTransition(from, to, actor, ctx);
  if (!check.ok) throw new TransitionError(check.reason);
}

/** Staff actions currently available for an order (used to render buttons). */
export function availableTransitions(
  from: OrderStatus,
  actor: Actor,
  ctx: TransitionContext,
): { to: OrderStatus; allowed: boolean; reason?: string }[] {
  return TRANSITIONS[from]
    .filter((r) => r.actors.includes(actor) && (!r.fulfilment || r.fulfilment === ctx.fulfilment))
    .map((r) => {
      const blocked = r.guard?.(ctx) ?? null;
      return blocked ? { to: r.to, allowed: false, reason: blocked } : { to: r.to, allowed: true };
    });
}

const label = (s: OrderStatus) => s.toLowerCase().replaceAll("_", " ");

export const TERMINAL_STATUSES: OrderStatus[] = ["COMPLETED", "DECLINED", "CANCELLED", "EXPIRED"];
export const ACTIVE_STATUSES: OrderStatus[] = [
  "AWAITING_CONFIRMATION",
  "CONFIRMED",
  "PREPARING",
  "READY_FOR_PICKUP",
  "READY_FOR_DISPATCH",
  "OUT_FOR_DELIVERY",
];

/** Aggregate payment status derived from the ledger — never set by hand. */
export function derivePaymentStatus(input: {
  total: Money;
  minimumDue: Money;
  grossPaid: Money;
  refunded: Money;
  hasPendingAttempt: boolean;
  hasOpenRefund: boolean;
}): PaymentStatus {
  const { total, minimumDue, grossPaid, refunded } = input;
  if (input.hasOpenRefund) return "REFUND_PENDING";
  if (refunded > 0) return refunded >= grossPaid ? "REFUNDED" : "PARTIALLY_REFUNDED";
  if (grossPaid >= total) return "FULLY_PAID";
  if (grossPaid > 0 && grossPaid >= minimumDue) return "DEPOSIT_PAID";
  if (grossPaid > 0) return "PARTIALLY_PAID";
  return input.hasPendingAttempt ? "PENDING" : "UNPAID";
}

/** Customer-facing tracking stages, adapted to collection vs delivery. */
export interface TrackingStage {
  key: string;
  title: string;
  description: string;
  state: "done" | "current" | "upcoming";
}

export function trackingStages(status: OrderStatus, fulfilment: Fulfilment): TrackingStage[] {
  const collection = fulfilment === "collection";
  const sequence: { key: string; title: string; description: string; at: OrderStatus[] }[] = [
    {
      key: "payment",
      title: "Payment received",
      description: "Your initial payment has secured your order.",
      at: ["AWAITING_CONFIRMATION"],
    },
    {
      key: "confirmed",
      title: "Order confirmed",
      description: "The florist has confirmed your order.",
      at: ["CONFIRMED"],
    },
    {
      key: "arranging",
      title: "Being arranged",
      description: "Your bouquet is being handcrafted.",
      at: ["PREPARING"],
    },
    collection
      ? {
          key: "ready",
          title: "Ready for collection",
          description: "Your order is ready to collect from the shop.",
          at: ["READY_FOR_PICKUP"],
        }
      : {
          key: "ready",
          title: "Ready for dispatch",
          description: "Your order is wrapped and waiting for the rider.",
          at: ["READY_FOR_DISPATCH"],
        },
    ...(collection
      ? []
      : [
          {
            key: "out",
            title: "Out for delivery",
            description: "Your flowers are on their way.",
            at: ["OUT_FOR_DELIVERY"] as OrderStatus[],
          },
        ]),
    collection
      ? {
          key: "done",
          title: "Collected",
          description: "Your order has been collected. Thank you.",
          at: ["COLLECTED", "COMPLETED"],
        }
      : {
          key: "done",
          title: "Delivered",
          description: "Your flowers have been delivered. Thank you.",
          at: ["DELIVERED", "COMPLETED"],
        },
  ];
  const currentIndex = sequence.findIndex((s) => s.at.includes(status));
  const finished = status === "COMPLETED" || status === "COLLECTED" || status === "DELIVERED";
  return sequence.map((s, i) => ({
    key: s.key,
    title: s.title,
    description: s.description,
    state:
      currentIndex === -1
        ? "upcoming"
        : i < currentIndex || (finished && i === currentIndex)
          ? "done"
          : i === currentIndex
            ? "current"
            : "upcoming",
  }));
}
