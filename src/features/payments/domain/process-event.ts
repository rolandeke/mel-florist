import type { Money } from "@/lib/money";
import type { OrderStatus } from "@/features/orders/domain/types";

export type AttemptStatus =
  "CREATED" | "PENDING" | "SUCCEEDED" | "FAILED" | "CANCELLED" | "EXPIRED";

/** Provider-neutral event, produced by a provider adapter after verification. */
export interface ProviderEvent {
  provider: "mock" | "monime";
  eventId: string;
  type: "succeeded" | "failed" | "cancelled" | "expired" | "pending";
  /** Provider session/checkout id used to find our attempt. */
  sessionId: string;
  /** Amount the provider reports as paid (success events). */
  amount?: Money;
  currency?: string;
  providerRef?: string;
  failureReason?: string;
}

export interface EventContext {
  alreadyProcessed: boolean;
  attempt: { status: AttemptStatus; amount: Money; currency: string } | null;
  order: { status: OrderStatus; outstanding: Money } | null;
}

export interface EventDecision {
  outcome: "applied" | "duplicate" | "ignored" | "flagged" | "rejected";
  note: string;
  /** New status for the attempt, when it changes. */
  attemptStatus?: AttemptStatus;
  /** Verified money to add to the ledger. */
  recordPayment?: { amount: Money };
  /** Flag the order for manual review with this explanation. */
  flag?: string;
  /** Whether the order may advance automatically once the ledger is updated. */
  allowAutoAdvance: boolean;
}

const INACTIVE_ORDER: OrderStatus[] = ["EXPIRED", "CANCELLED", "DECLINED"];

/**
 * Pure decision function for a verified provider event. It guarantees:
 *  - an event id is applied at most once (duplicates are no-ops);
 *  - a second success for an already-successful attempt never double-credits;
 *  - failure/cancel/expiry events never undo a success (out-of-order safe)
 *    and never touch money already received;
 *  - a verified payment is never discarded — unexpected amounts, late
 *    payments and payments for inactive orders are recorded AND flagged;
 *  - wrong-currency events are not credited and are flagged.
 */
export function decidePaymentEvent(event: ProviderEvent, ctx: EventContext): EventDecision {
  if (ctx.alreadyProcessed) {
    return { outcome: "duplicate", note: "Event already processed.", allowAutoAdvance: false };
  }
  if (!ctx.attempt || !ctx.order) {
    return {
      outcome: "rejected",
      note: "No matching payment attempt for this event.",
      allowAutoAdvance: false,
    };
  }
  const { attempt, order } = ctx;

  if (event.type === "pending") {
    return attempt.status === "CREATED"
      ? {
          outcome: "applied",
          note: "Payment is pending.",
          attemptStatus: "PENDING",
          allowAutoAdvance: false,
        }
      : {
          outcome: "ignored",
          note: "Pending event ignored for a progressed attempt.",
          allowAutoAdvance: false,
        };
  }

  if (event.type !== "succeeded") {
    if (attempt.status === "SUCCEEDED") {
      return {
        outcome: "ignored",
        note: `Out-of-order ${event.type} event ignored: the attempt already succeeded.`,
        allowAutoAdvance: false,
      };
    }
    if (attempt.status === "CREATED" || attempt.status === "PENDING") {
      const next: AttemptStatus =
        event.type === "failed" ? "FAILED" : event.type === "cancelled" ? "CANCELLED" : "EXPIRED";
      return {
        outcome: "applied",
        note: `Payment attempt ${next.toLowerCase()}.`,
        attemptStatus: next,
        allowAutoAdvance: false,
      };
    }
    return { outcome: "ignored", note: "Attempt already closed.", allowAutoAdvance: false };
  }

  // ── success ──
  if (attempt.status === "SUCCEEDED") {
    return {
      outcome: "duplicate",
      note: "Attempt already succeeded; a second success event was not credited.",
      allowAutoAdvance: false,
    };
  }
  if (
    typeof event.amount !== "number" ||
    !Number.isSafeInteger(event.amount) ||
    event.amount <= 0
  ) {
    return {
      outcome: "flagged",
      note: "Success event without a valid amount.",
      flag: "A payment success was reported without a valid amount. Reconcile with the provider.",
      allowAutoAdvance: false,
    };
  }
  if ((event.currency ?? "") !== attempt.currency) {
    return {
      outcome: "flagged",
      note: `Currency mismatch: expected ${attempt.currency}, received ${event.currency ?? "none"}.`,
      flag: `A payment was reported in ${event.currency ?? "an unknown currency"} instead of ${attempt.currency}. It has not been credited; reconcile with the provider.`,
      allowAutoAdvance: false,
    };
  }

  const flags: string[] = [];
  if (event.amount < attempt.amount) {
    flags.push("The amount received is less than the amount requested (underpayment).");
  } else if (event.amount > attempt.amount) {
    flags.push("The amount received is more than the amount requested (overpayment).");
  }
  if (event.amount > order.outstanding) {
    flags.push(
      "The payment exceeds the outstanding balance; a refund of the difference may be due.",
    );
  }
  if (
    attempt.status === "FAILED" ||
    attempt.status === "CANCELLED" ||
    attempt.status === "EXPIRED"
  ) {
    flags.push(
      `The payment succeeded after the attempt was marked ${attempt.status.toLowerCase()}.`,
    );
  }
  const inactive = INACTIVE_ORDER.includes(order.status);
  if (inactive) {
    flags.push(
      `Payment received for an order that is ${order.status.toLowerCase()}. Reinstate the order or refund the customer.`,
    );
  }

  return {
    outcome: flags.length > 0 ? "flagged" : "applied",
    note: flags.length > 0 ? flags.join(" ") : "Payment verified and recorded.",
    attemptStatus: "SUCCEEDED",
    recordPayment: { amount: event.amount },
    flag: flags.length > 0 ? flags.join(" ") : undefined,
    allowAutoAdvance: !inactive,
  };
}
