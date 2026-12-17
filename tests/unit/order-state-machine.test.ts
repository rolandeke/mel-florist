import { describe, expect, it } from "vitest";
import { nle } from "@/lib/money";
import {
  TransitionError,
  assertTransition,
  availableTransitions,
  canTransition,
  derivePaymentStatus,
  trackingStages,
  type TransitionContext,
} from "@/features/orders/domain/state-machine";

const ctx = (over: Partial<TransitionContext> = {}): TransitionContext => ({
  fulfilment: "collection",
  total: nle(700),
  minimumDue: nle(350),
  netPaid: nle(350),
  balanceRequiredBeforeDispatch: true,
  ...over,
});

describe("order transitions", () => {
  it("does not enter AWAITING_CONFIRMATION without the verified minimum payment", () => {
    expect(
      canTransition(
        "AWAITING_PAYMENT",
        "AWAITING_CONFIRMATION",
        "system",
        ctx({ netPaid: nle(349) }),
      ).ok,
    ).toBe(false);
    expect(canTransition("AWAITING_PAYMENT", "AWAITING_CONFIRMATION", "system", ctx()).ok).toBe(
      true,
    );
  });

  it("does not let staff or customers skip payment", () => {
    expect(canTransition("AWAITING_PAYMENT", "AWAITING_CONFIRMATION", "staff", ctx()).ok).toBe(
      false,
    );
    expect(canTransition("AWAITING_PAYMENT", "CONFIRMED", "staff", ctx()).ok).toBe(false);
    expect(canTransition("AWAITING_PAYMENT", "AWAITING_CONFIRMATION", "customer", ctx()).ok).toBe(
      false,
    );
  });

  it("prevents confirmation below the minimum", () => {
    const r = canTransition(
      "AWAITING_CONFIRMATION",
      "CONFIRMED",
      "staff",
      ctx({ netPaid: nle(100) }),
    );
    expect(r).toEqual({
      ok: false,
      reason: "The required initial payment has not been received for this order.",
    });
    expect(canTransition("AWAITING_CONFIRMATION", "CONFIRMED", "staff", ctx()).ok).toBe(true);
  });

  it("prevents preparation before confirmation", () => {
    expect(canTransition("AWAITING_CONFIRMATION", "PREPARING", "staff", ctx()).ok).toBe(false);
    expect(canTransition("AWAITING_PAYMENT", "PREPARING", "staff", ctx()).ok).toBe(false);
    expect(canTransition("CONFIRMED", "PREPARING", "staff", ctx()).ok).toBe(true);
  });

  it("lets a pickup order be prepared and marked ready on a deposit", () => {
    expect(canTransition("PREPARING", "READY_FOR_PICKUP", "staff", ctx()).ok).toBe(true);
  });

  it("prevents unpaid collection", () => {
    expect(canTransition("READY_FOR_PICKUP", "COLLECTED", "staff", ctx()).ok).toBe(false);
    expect(
      canTransition("READY_FOR_PICKUP", "COLLECTED", "staff", ctx({ netPaid: nle(700) })).ok,
    ).toBe(true);
  });

  it("prevents dispatch with an outstanding balance when settlement is required", () => {
    const delivery = ctx({ fulfilment: "delivery" });
    expect(canTransition("READY_FOR_DISPATCH", "OUT_FOR_DELIVERY", "staff", delivery).ok).toBe(
      false,
    );
    expect(
      canTransition("READY_FOR_DISPATCH", "OUT_FOR_DELIVERY", "staff", {
        ...delivery,
        netPaid: nle(700),
      }).ok,
    ).toBe(true);
    // when the snapshot does not require settlement, the deposit is enough to dispatch…
    const relaxed = { ...delivery, balanceRequiredBeforeDispatch: false };
    expect(canTransition("READY_FOR_DISPATCH", "OUT_FOR_DELIVERY", "staff", relaxed).ok).toBe(true);
    // …but the order is still not delivered until the balance is settled
    expect(canTransition("OUT_FOR_DELIVERY", "DELIVERED", "staff", relaxed).ok).toBe(false);
  });

  it("keeps collection and delivery paths separate", () => {
    expect(canTransition("PREPARING", "READY_FOR_DISPATCH", "staff", ctx()).ok).toBe(false);
    expect(
      canTransition("PREPARING", "READY_FOR_PICKUP", "staff", ctx({ fulfilment: "delivery" })).ok,
    ).toBe(false);
  });

  it("does not let customers manipulate statuses", () => {
    for (const to of [
      "CONFIRMED",
      "PREPARING",
      "READY_FOR_PICKUP",
      "COLLECTED",
      "COMPLETED",
    ] as const) {
      expect(canTransition("AWAITING_CONFIRMATION", to, "customer", ctx()).ok).toBe(false);
    }
    expect(canTransition("AWAITING_PAYMENT", "CANCELLED", "customer", ctx()).ok).toBe(true);
    expect(canTransition("PREPARING", "CANCELLED", "customer", ctx()).ok).toBe(false);
  });

  it("has no way out of terminal states except reinstating a paid expired order", () => {
    expect(availableTransitions("COMPLETED", "staff", ctx())).toEqual([]);
    expect(availableTransitions("CANCELLED", "staff", ctx())).toEqual([]);
    expect(availableTransitions("DECLINED", "staff", ctx())).toEqual([]);
    expect(canTransition("EXPIRED", "AWAITING_CONFIRMATION", "staff", ctx({ netPaid: 0 })).ok).toBe(
      false,
    );
    expect(canTransition("EXPIRED", "AWAITING_CONFIRMATION", "staff", ctx()).ok).toBe(true);
  });

  it("throws from assertTransition and lists available actions with reasons", () => {
    expect(() => assertTransition("READY_FOR_PICKUP", "COLLECTED", "staff", ctx())).toThrow(
      TransitionError,
    );
    expect(() => assertTransition("CONFIRMED", "PREPARING", "staff", ctx())).not.toThrow();
    const actions = availableTransitions("READY_FOR_PICKUP", "staff", ctx());
    expect(actions).toEqual([
      { to: "COLLECTED", allowed: false, reason: "The outstanding balance must be settled first." },
      { to: "CANCELLED", allowed: true },
    ]);
  });

  it("completes the full collection and delivery journeys", () => {
    const paid = ctx({ netPaid: nle(700) });
    const path = [
      "AWAITING_PAYMENT",
      "AWAITING_CONFIRMATION",
      "CONFIRMED",
      "PREPARING",
      "READY_FOR_PICKUP",
      "COLLECTED",
      "COMPLETED",
    ] as const;
    for (let i = 0; i < path.length - 1; i++) {
      const actor = i === 0 ? "system" : "staff";
      expect(canTransition(path[i]!, path[i + 1]!, actor, paid).ok).toBe(true);
    }
    const d = { ...paid, fulfilment: "delivery" as const };
    const dpath = [
      "PREPARING",
      "READY_FOR_DISPATCH",
      "OUT_FOR_DELIVERY",
      "DELIVERED",
      "COMPLETED",
    ] as const;
    for (let i = 0; i < dpath.length - 1; i++) {
      expect(canTransition(dpath[i]!, dpath[i + 1]!, "staff", d).ok).toBe(true);
    }
  });
});

describe("aggregate payment status", () => {
  const base = {
    total: nle(700),
    minimumDue: nle(350),
    grossPaid: 0,
    refunded: 0,
    hasPendingAttempt: false,
    hasOpenRefund: false,
  };
  it("derives each status from the ledger", () => {
    expect(derivePaymentStatus(base)).toBe("UNPAID");
    expect(derivePaymentStatus({ ...base, hasPendingAttempt: true })).toBe("PENDING");
    expect(derivePaymentStatus({ ...base, grossPaid: nle(100) })).toBe("PARTIALLY_PAID");
    expect(derivePaymentStatus({ ...base, grossPaid: nle(350) })).toBe("DEPOSIT_PAID");
    expect(derivePaymentStatus({ ...base, grossPaid: nle(700) })).toBe("FULLY_PAID");
    expect(derivePaymentStatus({ ...base, grossPaid: nle(700), hasOpenRefund: true })).toBe(
      "REFUND_PENDING",
    );
    expect(derivePaymentStatus({ ...base, grossPaid: nle(700), refunded: nle(100) })).toBe(
      "PARTIALLY_REFUNDED",
    );
    expect(derivePaymentStatus({ ...base, grossPaid: nle(350), refunded: nle(350) })).toBe(
      "REFUNDED",
    );
  });
  it("keeps a deposit when a later attempt is merely pending", () => {
    expect(derivePaymentStatus({ ...base, grossPaid: nle(350), hasPendingAttempt: true })).toBe(
      "DEPOSIT_PAID",
    );
  });
});

describe("tracking stages", () => {
  it("adapts to collection", () => {
    const s = trackingStages("PREPARING", "collection");
    expect(s.map((x) => x.title)).toEqual([
      "Payment received",
      "Order confirmed",
      "Being arranged",
      "Ready for collection",
      "Collected",
    ]);
    expect(s.map((x) => x.state)).toEqual(["done", "done", "current", "upcoming", "upcoming"]);
  });
  it("adapts to delivery and finishes", () => {
    const s = trackingStages("DELIVERED", "delivery");
    expect(s.map((x) => x.key)).toEqual([
      "payment",
      "confirmed",
      "arranging",
      "ready",
      "out",
      "done",
    ]);
    expect(s.every((x) => x.state === "done")).toBe(true);
  });
  it("shows nothing reached before payment", () => {
    expect(
      trackingStages("AWAITING_PAYMENT", "delivery").every((x) => x.state === "upcoming"),
    ).toBe(true);
  });
});
