import { describe, expect, it } from "vitest";
import { nle } from "@/lib/money";
import {
  decidePaymentEvent,
  type EventContext,
  type ProviderEvent,
} from "@/features/payments/domain/process-event";

const ev = (over: Partial<ProviderEvent> = {}): ProviderEvent => ({
  provider: "mock",
  eventId: "evt-1",
  type: "succeeded",
  sessionId: "sess-1",
  amount: nle(400),
  currency: "SLE",
  ...over,
});
const ctx = (over: Partial<EventContext> = {}): EventContext => ({
  alreadyProcessed: false,
  attempt: { status: "PENDING", amount: nle(400), currency: "SLE" },
  order: { status: "AWAITING_PAYMENT", outstanding: nle(750) },
  ...over,
});

describe("payment event decisions", () => {
  it("applies a verified success", () => {
    expect(decidePaymentEvent(ev(), ctx())).toEqual({
      outcome: "applied",
      note: "Payment verified and recorded.",
      attemptStatus: "SUCCEEDED",
      recordPayment: { amount: nle(400) },
      flag: undefined,
      allowAutoAdvance: true,
    });
  });

  it("ignores a duplicate event id", () => {
    const d = decidePaymentEvent(ev(), ctx({ alreadyProcessed: true }));
    expect(d.outcome).toBe("duplicate");
    expect(d.recordPayment).toBeUndefined();
  });

  it("never double-credits a second success with a new event id", () => {
    const d = decidePaymentEvent(
      ev({ eventId: "evt-2" }),
      ctx({ attempt: { status: "SUCCEEDED", amount: nle(400), currency: "SLE" } }),
    );
    expect(d.outcome).toBe("duplicate");
    expect(d.recordPayment).toBeUndefined();
  });

  it("rejects events with no matching attempt", () => {
    expect(decidePaymentEvent(ev(), ctx({ attempt: null })).outcome).toBe("rejected");
    expect(decidePaymentEvent(ev(), ctx({ order: null })).outcome).toBe("rejected");
  });

  it("marks failures, cancellations and expiries without touching money", () => {
    for (const [type, status] of [
      ["failed", "FAILED"],
      ["cancelled", "CANCELLED"],
      ["expired", "EXPIRED"],
    ] as const) {
      const d = decidePaymentEvent(ev({ type }), ctx());
      expect(d).toMatchObject({
        outcome: "applied",
        attemptStatus: status,
        allowAutoAdvance: false,
      });
      expect(d.recordPayment).toBeUndefined();
    }
  });

  it("ignores an out-of-order failure after success", () => {
    const d = decidePaymentEvent(
      ev({ type: "failed" }),
      ctx({ attempt: { status: "SUCCEEDED", amount: nle(400), currency: "SLE" } }),
    );
    expect(d.outcome).toBe("ignored");
    expect(d.attemptStatus).toBeUndefined();
  });

  it("ignores repeat closure events", () => {
    const d = decidePaymentEvent(
      ev({ type: "cancelled" }),
      ctx({ attempt: { status: "FAILED", amount: nle(400), currency: "SLE" } }),
    );
    expect(d.outcome).toBe("ignored");
  });

  it("records a success that arrives after a failure, and flags it", () => {
    const d = decidePaymentEvent(
      ev(),
      ctx({ attempt: { status: "FAILED", amount: nle(400), currency: "SLE" } }),
    );
    expect(d.outcome).toBe("flagged");
    expect(d.recordPayment).toEqual({ amount: nle(400) });
    expect(d.attemptStatus).toBe("SUCCEEDED");
    expect(d.allowAutoAdvance).toBe(true);
  });

  it("handles pending events", () => {
    expect(
      decidePaymentEvent(
        ev({ type: "pending" }),
        ctx({ attempt: { status: "CREATED", amount: nle(400), currency: "SLE" } }),
      ),
    ).toMatchObject({ outcome: "applied", attemptStatus: "PENDING" });
    expect(decidePaymentEvent(ev({ type: "pending" }), ctx()).outcome).toBe("ignored");
  });

  it("records and flags a payment after order expiry without auto-advancing", () => {
    const d = decidePaymentEvent(
      ev(),
      ctx({
        order: { status: "EXPIRED", outstanding: nle(750) },
        attempt: { status: "EXPIRED", amount: nle(400), currency: "SLE" },
      }),
    );
    expect(d.outcome).toBe("flagged");
    expect(d.recordPayment).toEqual({ amount: nle(400) });
    expect(d.allowAutoAdvance).toBe(false);
    expect(d.flag).toContain("expired");
  });

  it("does not credit a wrong-currency payment and flags it", () => {
    const d = decidePaymentEvent(ev({ currency: "USD" }), ctx());
    expect(d.outcome).toBe("flagged");
    expect(d.recordPayment).toBeUndefined();
    expect(d.attemptStatus).toBeUndefined();
    expect(decidePaymentEvent(ev({ currency: undefined }), ctx()).outcome).toBe("flagged");
  });

  it("records the actual amount for under- and overpayments and flags them", () => {
    const under = decidePaymentEvent(ev({ amount: nle(300) }), ctx());
    expect(under).toMatchObject({ outcome: "flagged", recordPayment: { amount: nle(300) } });
    expect(under.flag).toContain("underpayment");
    const over = decidePaymentEvent(ev({ amount: nle(800) }), ctx());
    expect(over).toMatchObject({ outcome: "flagged", recordPayment: { amount: nle(800) } });
    expect(over.flag).toContain("overpayment");
    expect(over.flag).toContain("refund");
  });

  it("flags a success with no valid amount", () => {
    for (const amount of [undefined, 0, -5, 1.5]) {
      const d = decidePaymentEvent(ev({ amount }), ctx());
      expect(d.outcome).toBe("flagged");
      expect(d.recordPayment).toBeUndefined();
    }
  });

  it("a failed balance payment leaves the deposit untouched", () => {
    const d = decidePaymentEvent(
      ev({ type: "failed", eventId: "evt-balance" }),
      ctx({
        order: { status: "PREPARING", outstanding: nle(350) },
        attempt: { status: "PENDING", amount: nle(350), currency: "SLE" },
      }),
    );
    expect(d).toMatchObject({ outcome: "applied", attemptStatus: "FAILED" });
    expect(d.recordPayment).toBeUndefined();
    expect(d.flag).toBeUndefined();
  });
});
