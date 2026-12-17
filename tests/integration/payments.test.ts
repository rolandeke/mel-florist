import { eq } from "drizzle-orm";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { schema as s } from "@/db/client";
import { transitionOrder, expireOverdueOrders } from "@/features/orders/services/transitions";
import {
  PaymentError,
  handleProviderEvent,
  paymentWindow,
  reconcileAttempt,
  recordOfflinePayment,
  requestRefund,
  resolveRefund,
  simulateMockOutcome,
  startPayment,
} from "@/features/payments/services/payments";
import { nle } from "@/lib/money";
import { MockPaymentProvider } from "@/lib/payments/mock";
import { NOW, installTestDatabase } from "./helpers/db";
import {
  OWNER,
  STAFF,
  collectionCheckout,
  deliveryCheckout,
  getAttempt,
  getOrder,
  ledger,
  liftLimits,
  nextEventId,
  openAttempt,
  openRefunds,
  pay,
  place,
  reservations,
  stock,
  successEvent,
} from "./helpers/orders";

const { db } = installTestDatabase();
beforeAll(() => liftLimits(db()));
afterEach(() => {
  vi.setSystemTime(NOW);
  vi.restoreAllMocks();
});

/** The worked example: total NLe 750, minimum NLe 400. */
const newOrder = async () => (await place(deliveryCheckout())).orderId;
const eventsFor = (orderId: string) =>
  db().select().from(s.paymentEvents).where(eq(s.paymentEvents.orderId, orderId));
const attemptsFor = (orderId: string) =>
  db()
    .select()
    .from(s.paymentAttempts)
    .where(eq(s.paymentAttempts.orderId, orderId))
    .orderBy(s.paymentAttempts.reference);

describe("starting a payment", () => {
  it("rejects NLe 399 against a NLe 400 minimum with a clear message", async () => {
    const orderId = await newOrder();
    await expect(startPayment(orderId, nle(399))).rejects.toThrow(
      new PaymentError("A minimum payment of NLe 400 is required to secure this order."),
    );
    expect(await attemptsFor(orderId)).toEqual([]);
  });

  it("rejects more than the amount outstanding", async () => {
    const orderId = await newOrder();
    await expect(startPayment(orderId, nle(750) + 1)).rejects.toThrow(
      /The most you can pay is NLe 750/,
    );
    expect(await attemptsFor(orderId)).toEqual([]);
  });

  it.each([0, -100, 400.5, "40000", null, Number.NaN])(
    "rejects the invalid amount %j",
    async (amount) => {
      const orderId = await newOrder();
      await expect(startPayment(orderId, amount)).rejects.toThrow(
        "Please enter a valid payment amount.",
      );
    },
  );

  it("accepts the minimum and opens a pending mock checkout session", async () => {
    const orderId = await newOrder();
    const order = await getOrder(db(), orderId);
    const started = await startPayment(orderId, nle(400));
    const attempt = await getAttempt(db(), started.attemptReference);
    expect(started.attemptReference).toBe(`PA-${order.reference.slice(3)}-1`);
    expect(attempt).toMatchObject({
      orderId,
      purpose: "initial",
      amount: nle(400),
      currency: "SLE",
      status: "PENDING",
      provider: "mock",
    });
    expect(attempt.providerSessionId).toMatch(/^mock_sess_/);
    expect(started.redirectUrl).toBe(`/checkout/mock/${attempt.providerSessionId}`);
  });

  it("shows the order as payment pending, with nothing paid, until the provider confirms", async () => {
    const orderId = await newOrder();
    await startPayment(orderId, nle(400));
    expect(await getOrder(db(), orderId)).toMatchObject({
      status: "AWAITING_PAYMENT",
      paymentStatus: "PENDING",
      amountPaid: 0,
    });
    expect(await ledger(db(), orderId)).toEqual([]);
  });

  it("accepts any amount between the minimum and the total, and the total itself", async () => {
    const custom = await newOrder();
    const full = await newOrder();
    await expect(startPayment(custom, nle(500))).resolves.toBeDefined();
    await expect(startPayment(full, nle(750))).resolves.toBeDefined();
  });

  it("keeps only one open attempt per order", async () => {
    const orderId = await newOrder();
    await startPayment(orderId, nle(400));
    await startPayment(orderId, nle(750));
    const attempts = await attemptsFor(orderId);
    expect(attempts.map((a) => [a.status, a.amount])).toEqual([
      ["CANCELLED", nle(400)],
      ["PENDING", nle(750)],
    ]);
  });

  it("refuses an order that does not exist", async () => {
    await expect(startPayment("order_missing", nle(400))).rejects.toThrow("Order not found.");
  });

  it("refuses a cancelled order", async () => {
    const orderId = await newOrder();
    await transitionOrder(orderId, "CANCELLED", { type: "customer" });
    await expect(startPayment(orderId, nle(400))).rejects.toThrow(
      "This order is no longer open for payment.",
    );
  });

  it("refuses an unpaid order whose payment window has closed", async () => {
    const orderId = await newOrder();
    vi.setSystemTime(new Date(NOW.getTime() + 31 * 60_000));
    await expect(startPayment(orderId, nle(400))).rejects.toThrow(
      /payment window for this order has closed/,
    );
  });

  it("marks the attempt failed when the provider cannot be reached, without charging", async () => {
    const orderId = await newOrder();
    vi.spyOn(MockPaymentProvider.prototype, "createCheckout").mockRejectedValue(
      new Error("network down"),
    );
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(startPayment(orderId, nle(400))).rejects.toThrow(
      "We could not start the payment. Please try again in a moment.",
    );
    expect((await attemptsFor(orderId)).map((a) => a.status)).toEqual(["FAILED"]);
    expect(await getOrder(db(), orderId)).toMatchObject({ paymentStatus: "UNPAID", amountPaid: 0 });
  });
});

describe("a successful initial payment", () => {
  it("moves the order to awaiting confirmation with the deposit recorded", async () => {
    const orderId = await newOrder();
    const attempt = await openAttempt(db(), orderId, nle(400));
    const result = await handleProviderEvent(successEvent(attempt));
    expect(result).toMatchObject({ outcome: "applied", note: "Payment verified and recorded." });
    expect(await getOrder(db(), orderId)).toMatchObject({
      status: "AWAITING_CONFIRMATION",
      paymentStatus: "DEPOSIT_PAID",
      amountPaid: nle(400),
      paymentExpiresAt: null,
      flaggedForReview: false,
    });
    expect((await getAttempt(db(), attempt.reference)).status).toBe("SUCCEEDED");
  });

  it("writes one ledger entry for the verified amount", async () => {
    const orderId = await newOrder();
    await pay(db(), orderId, nle(400));
    expect(await ledger(db(), orderId)).toEqual([
      { type: "payment", method: "mock", amount: nle(400) },
    ]);
  });

  it("turns the stock reservation into a firm allocation", async () => {
    const orderId = await newOrder();
    const before = await stock(db(), "ROSE-RED");
    await pay(db(), orderId, nle(400));
    const after = await stock(db(), "ROSE-RED");
    expect(after.reserved).toBe(before.reserved - 3);
    expect(after.committed).toBe(before.committed + 3);
    expect((await reservations(db(), orderId)).every((r) => r.status === "committed")).toBe(true);
  });

  it("marks an order paid in full when the customer pays everything at once", async () => {
    const orderId = await newOrder();
    await pay(db(), orderId, nle(750));
    expect(await getOrder(db(), orderId)).toMatchObject({
      status: "AWAITING_CONFIRMATION",
      paymentStatus: "FULLY_PAID",
      amountPaid: nle(750),
    });
  });

  it("records a chosen amount above the minimum as a deposit", async () => {
    const orderId = await newOrder();
    await pay(db(), orderId, nle(500));
    const order = await getOrder(db(), orderId);
    expect(order).toMatchObject({ paymentStatus: "DEPOSIT_PAID", amountPaid: nle(500) });
    expect(paymentWindow(order)).toEqual({
      minimum: nle(250),
      outstanding: nle(250),
      purpose: "balance",
    });
  });

  it("does not confirm the order by itself — that stays with the shop", async () => {
    const orderId = await newOrder();
    await pay(db(), orderId, nle(750));
    expect((await getOrder(db(), orderId)).status).not.toBe("CONFIRMED");
  });
});

describe("events that must not be credited twice", () => {
  it("credits the same event only once when it is delivered twice", async () => {
    const orderId = await newOrder();
    const attempt = await openAttempt(db(), orderId, nle(400));
    const event = successEvent(attempt);
    const first = await handleProviderEvent(event);
    const second = await handleProviderEvent(event);
    expect(first.outcome).toBe("applied");
    expect(second.outcome).toBe("duplicate");
    expect((await getOrder(db(), orderId)).amountPaid).toBe(nle(400));
    expect(await ledger(db(), orderId)).toHaveLength(1);
    expect(await eventsFor(orderId)).toHaveLength(1);
  });

  it("credits once when the same event arrives twice at the same moment", async () => {
    const orderId = await newOrder();
    const attempt = await openAttempt(db(), orderId, nle(400));
    const event = successEvent(attempt);
    const results = await Promise.all([handleProviderEvent(event), handleProviderEvent(event)]);
    expect(results.map((r) => r.outcome).sort()).toEqual(["applied", "duplicate"]);
    expect((await getOrder(db(), orderId)).amountPaid).toBe(nle(400));
    expect(await ledger(db(), orderId)).toHaveLength(1);
  });

  it("does not credit a second success for the same attempt under a new event id", async () => {
    const orderId = await newOrder();
    const attempt = await openAttempt(db(), orderId, nle(400));
    await handleProviderEvent(successEvent(attempt));
    const again = await handleProviderEvent(successEvent(attempt));
    expect(again.outcome).toBe("duplicate");
    expect((await getOrder(db(), orderId)).amountPaid).toBe(nle(400));
    expect(await ledger(db(), orderId)).toHaveLength(1);
    // Both deliveries are kept on file.
    expect((await eventsFor(orderId)).map((e) => e.outcome).sort()).toEqual([
      "applied",
      "duplicate",
    ]);
  });

  it("ignores a failure that arrives after the success", async () => {
    const orderId = await newOrder();
    const attempt = await openAttempt(db(), orderId, nle(400));
    await handleProviderEvent(successEvent(attempt));
    const late = await handleProviderEvent({
      provider: "mock",
      eventId: nextEventId(),
      type: "failed",
      sessionId: attempt.sessionId,
    });
    expect(late.outcome).toBe("ignored");
    expect(await getOrder(db(), orderId)).toMatchObject({
      status: "AWAITING_CONFIRMATION",
      paymentStatus: "DEPOSIT_PAID",
      amountPaid: nle(400),
    });
    expect((await getAttempt(db(), attempt.reference)).status).toBe("SUCCEEDED");
  });
});

describe("events that do not match the request", () => {
  it("credits an underpayment at its real value, flags it and does not treat the minimum as met", async () => {
    const orderId = await newOrder();
    const attempt = await openAttempt(db(), orderId, nle(400));
    const result = await handleProviderEvent(successEvent(attempt, { amount: nle(350) }));
    expect(result.outcome).toBe("flagged");
    const order = await getOrder(db(), orderId);
    expect(order).toMatchObject({
      status: "AWAITING_PAYMENT",
      paymentStatus: "PARTIALLY_PAID",
      amountPaid: nle(350),
      flaggedForReview: true,
    });
    expect(order.reviewNote).toContain("underpayment");
    expect(await ledger(db(), orderId)).toEqual([
      { type: "payment", method: "mock", amount: nle(350) },
    ]);
    // Stock stays a temporary hold until the minimum is genuinely met.
    expect((await reservations(db(), orderId)).every((r) => r.status === "active")).toBe(true);
  });

  it("asks only for the shortfall after an underpayment, then secures the order", async () => {
    const orderId = await newOrder();
    const attempt = await openAttempt(db(), orderId, nle(400));
    await handleProviderEvent(successEvent(attempt, { amount: nle(350) }));
    expect(paymentWindow(await getOrder(db(), orderId))).toEqual({
      minimum: nle(50),
      outstanding: nle(400),
      purpose: "initial",
    });
    await expect(startPayment(orderId, nle(49))).rejects.toThrow(/minimum payment of NLe 50/);
    await pay(db(), orderId, nle(50));
    expect(await getOrder(db(), orderId)).toMatchObject({
      status: "AWAITING_CONFIRMATION",
      paymentStatus: "DEPOSIT_PAID",
      amountPaid: nle(400),
    });
  });

  it("records an overpayment in full and flags it for a possible refund", async () => {
    const orderId = await newOrder();
    const attempt = await openAttempt(db(), orderId, nle(750));
    const result = await handleProviderEvent(successEvent(attempt, { amount: nle(800) }));
    expect(result.outcome).toBe("flagged");
    const order = await getOrder(db(), orderId);
    expect(order).toMatchObject({ amountPaid: nle(800), flaggedForReview: true });
    expect(order.reviewNote).toContain("overpayment");
    expect(order.reviewNote).toContain("exceeds the outstanding balance");
  });

  it("does not credit a payment reported in the wrong currency, and flags it", async () => {
    const orderId = await newOrder();
    const attempt = await openAttempt(db(), orderId, nle(400));
    const result = await handleProviderEvent(successEvent(attempt, { currency: "USD" }));
    expect(result.outcome).toBe("flagged");
    expect(result.note).toBe("Currency mismatch: expected SLE, received USD.");
    const order = await getOrder(db(), orderId);
    expect(order).toMatchObject({
      status: "AWAITING_PAYMENT",
      amountPaid: 0,
      flaggedForReview: true,
    });
    expect(order.reviewNote).toContain("USD");
    expect(await ledger(db(), orderId)).toEqual([]);
    expect((await getAttempt(db(), attempt.reference)).status).toBe("PENDING");
  });

  it("does not credit a success that carries no amount, and flags it", async () => {
    const orderId = await newOrder();
    const attempt = await openAttempt(db(), orderId, nle(400));
    const result = await handleProviderEvent(successEvent(attempt, { amount: undefined }));
    expect(result.outcome).toBe("flagged");
    expect(await getOrder(db(), orderId)).toMatchObject({ amountPaid: 0, flaggedForReview: true });
  });

  it("records an event for an unknown session instead of dropping it", async () => {
    const eventId = nextEventId();
    const result = await handleProviderEvent(
      {
        provider: "mock",
        eventId,
        type: "succeeded",
        sessionId: "mock_sess_does_not_exist",
        amount: nle(400),
        currency: "SLE",
      },
      { source: "test" },
    );
    expect(result).toEqual({
      outcome: "rejected",
      note: "No matching payment attempt for this event.",
    });
    const [stored] = await db()
      .select()
      .from(s.paymentEvents)
      .where(eq(s.paymentEvents.eventId, eventId));
    expect(stored).toMatchObject({
      provider: "mock",
      type: "payment.succeeded",
      orderId: null,
      attemptId: null,
      outcome: "rejected",
    });
    expect(stored?.payload).toMatchObject({
      amount: nle(400),
      currency: "SLE",
      sessionId: "mock_sess_does_not_exist",
      source: "test",
    });
  });

  it("does not match a session id that belongs to a different provider", async () => {
    const orderId = await newOrder();
    const attempt = await openAttempt(db(), orderId, nle(400));
    const result = await handleProviderEvent(successEvent(attempt, { provider: "monime" }));
    expect(result.outcome).toBe("rejected");
    expect((await getOrder(db(), orderId)).amountPaid).toBe(0);
  });
});

describe("unsuccessful payments", () => {
  it.each([
    ["failed", "FAILED"],
    ["cancelled", "CANCELLED"],
    ["expired", "EXPIRED"],
  ] as const)("a %s event closes the attempt and credits nothing", async (type, status) => {
    const orderId = await newOrder();
    const attempt = await openAttempt(db(), orderId, nle(400));
    const result = await handleProviderEvent({
      provider: "mock",
      eventId: nextEventId(),
      type,
      sessionId: attempt.sessionId,
      failureReason: "Insufficient funds",
    });
    expect(result.outcome).toBe("applied");
    expect((await getAttempt(db(), attempt.reference)).status).toBe(status);
    expect(await getOrder(db(), orderId)).toMatchObject({
      status: "AWAITING_PAYMENT",
      paymentStatus: "UNPAID",
      amountPaid: 0,
    });
    expect(await ledger(db(), orderId)).toEqual([]);
    expect((await reservations(db(), orderId)).every((r) => r.status === "active")).toBe(true);
  });

  it("keeps the provider's reason for a failure", async () => {
    const orderId = await newOrder();
    const attempt = await openAttempt(db(), orderId, nle(400));
    await handleProviderEvent({
      provider: "mock",
      eventId: nextEventId(),
      type: "failed",
      sessionId: attempt.sessionId,
      failureReason: "Insufficient funds",
    });
    expect((await getAttempt(db(), attempt.reference)).failureReason).toBe("Insufficient funds");
  });

  it("lets the customer try again after a failure", async () => {
    const orderId = await newOrder();
    const attempt = await openAttempt(db(), orderId, nle(400));
    await simulateMockOutcome(attempt.sessionId, "failed");
    await pay(db(), orderId, nle(400));
    expect(await getOrder(db(), orderId)).toMatchObject({
      status: "AWAITING_CONFIRMATION",
      amountPaid: nle(400),
    });
  });

  it("leaves a pending event's order unpaid and still awaiting payment", async () => {
    const orderId = await newOrder();
    const attempt = await openAttempt(db(), orderId, nle(400));
    const result = await simulateMockOutcome(attempt.sessionId, "pending");
    expect(result.outcome).toBe("ignored");
    expect(await getOrder(db(), orderId)).toMatchObject({
      status: "AWAITING_PAYMENT",
      paymentStatus: "PENDING",
      amountPaid: 0,
    });
  });

  it("records a success that arrives after the attempt failed, and flags it (delayed confirmation)", async () => {
    const orderId = await newOrder();
    const attempt = await openAttempt(db(), orderId, nle(400));
    await simulateMockOutcome(attempt.sessionId, "failed");
    const result = await handleProviderEvent(successEvent(attempt));
    expect(result.outcome).toBe("flagged");
    expect(await getOrder(db(), orderId)).toMatchObject({
      status: "AWAITING_CONFIRMATION",
      amountPaid: nle(400),
      flaggedForReview: true,
    });
  });
});

describe("balance payments", () => {
  const withDeposit = async () => {
    const orderId = await newOrder();
    await pay(db(), orderId, nle(400));
    return orderId;
  };

  it("asks for the whole remaining balance in one payment", async () => {
    const orderId = await withDeposit();
    expect(paymentWindow(await getOrder(db(), orderId))).toEqual({
      minimum: nle(350),
      outstanding: nle(350),
      purpose: "balance",
    });
    await expect(startPayment(orderId, nle(100))).rejects.toThrow(/minimum payment of NLe 350/);
    await expect(startPayment(orderId, nle(351))).rejects.toThrow(/most you can pay is NLe 350/);
  });

  it("a failed balance payment never erases the deposit", async () => {
    const orderId = await withDeposit();
    const balance = await openAttempt(db(), orderId, nle(350));
    expect(balance.purpose).toBe("balance");
    const result = await handleProviderEvent({
      provider: "mock",
      eventId: nextEventId(),
      type: "failed",
      sessionId: balance.sessionId,
    });
    expect(result.outcome).toBe("applied");
    expect(await getOrder(db(), orderId)).toMatchObject({
      status: "AWAITING_CONFIRMATION",
      paymentStatus: "DEPOSIT_PAID",
      amountPaid: nle(400),
      amountRefunded: 0,
    });
    expect(await ledger(db(), orderId)).toEqual([
      { type: "payment", method: "mock", amount: nle(400) },
    ]);
    expect((await reservations(db(), orderId)).every((r) => r.status === "committed")).toBe(true);
  });

  it.each(["cancelled", "expired"] as const)(
    "a %s balance payment leaves the deposit in place",
    async (outcome) => {
      const orderId = await withDeposit();
      const balance = await openAttempt(db(), orderId, nle(350));
      await simulateMockOutcome(balance.sessionId, outcome);
      expect(await getOrder(db(), orderId)).toMatchObject({
        paymentStatus: "DEPOSIT_PAID",
        amountPaid: nle(400),
      });
    },
  );

  it("keeps showing the deposit while a balance payment is pending", async () => {
    const orderId = await withDeposit();
    await startPayment(orderId, nle(350));
    expect((await getOrder(db(), orderId)).paymentStatus).toBe("DEPOSIT_PAID");
  });

  it("a successful balance payment makes the order fully paid without changing its status", async () => {
    const orderId = await withDeposit();
    await pay(db(), orderId, nle(350));
    expect(await getOrder(db(), orderId)).toMatchObject({
      status: "AWAITING_CONFIRMATION",
      paymentStatus: "FULLY_PAID",
      amountPaid: nle(750),
    });
    expect(await ledger(db(), orderId)).toEqual([
      { type: "payment", method: "mock", amount: nle(400) },
      { type: "payment", method: "mock", amount: nle(350) },
    ]);
  });

  it("has nothing left to pay once the order is settled", async () => {
    const orderId = await withDeposit();
    await pay(db(), orderId, nle(350));
    await expect(startPayment(orderId, nle(1))).rejects.toThrow(
      "This order has no outstanding balance.",
    );
  });
});

describe("payment after the order expired", () => {
  it("records the money, flags the order and leaves it expired for staff to reinstate", async () => {
    const orderId = await newOrder();
    const attempt = await openAttempt(db(), orderId, nle(400));
    await expireOverdueOrders(new Date(NOW.getTime() + 31 * 60_000));
    expect((await getOrder(db(), orderId)).status).toBe("EXPIRED");
    expect((await getAttempt(db(), attempt.reference)).status).toBe("EXPIRED");

    const result = await handleProviderEvent(successEvent(attempt));
    expect(result.outcome).toBe("flagged");
    const order = await getOrder(db(), orderId);
    expect(order).toMatchObject({
      status: "EXPIRED",
      paymentStatus: "DEPOSIT_PAID",
      amountPaid: nle(400),
      flaggedForReview: true,
    });
    expect(order.reviewNote).toContain("Reinstate the order or refund the customer");
    expect(await ledger(db(), orderId)).toHaveLength(1);
  });

  it("lets staff reinstate the paid order, clearing the flag", async () => {
    const orderId = await newOrder();
    const attempt = await openAttempt(db(), orderId, nle(400));
    await expireOverdueOrders(new Date(NOW.getTime() + 31 * 60_000));
    await handleProviderEvent(successEvent(attempt));
    expect(await transitionOrder(orderId, "AWAITING_CONFIRMATION", STAFF)).toEqual({ ok: true });
    expect(await getOrder(db(), orderId)).toMatchObject({
      status: "AWAITING_CONFIRMATION",
      flaggedForReview: false,
      reviewNote: null,
    });
    const history = await db()
      .select()
      .from(s.orderStatusHistory)
      .where(eq(s.orderStatusHistory.orderId, orderId));
    expect(history.some((h) => h.message.includes("stock was released"))).toBe(true);
  });
});

describe("offline payments at the shop", () => {
  const cash = (orderId: string, amount: number, reason = "Cash received at the counter") =>
    recordOfflinePayment({ orderId, amount, method: "offline_cash", reason, staff: OWNER });

  it("requires a reason", async () => {
    const orderId = await newOrder();
    await expect(cash(orderId, nle(400), "  ")).rejects.toThrow(
      "Please enter a reason for recording this payment.",
    );
    await expect(cash(orderId, nle(400), "cash")).rejects.toThrow(PaymentError);
    expect((await getOrder(db(), orderId)).amountPaid).toBe(0);
  });

  it.each([0, -500, 10.5])("rejects the invalid amount %j", async (amount) => {
    const orderId = await newOrder();
    await expect(cash(orderId, amount)).rejects.toThrow("Enter a valid amount.");
  });

  it("is stored as an offline payment, never against a payment provider", async () => {
    const orderId = await newOrder();
    await cash(orderId, nle(400));
    const rows = await db()
      .select()
      .from(s.paymentTransactions)
      .where(eq(s.paymentTransactions.orderId, orderId));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      type: "payment",
      method: "offline_cash",
      amount: nle(400),
      attemptId: null,
      providerRef: null,
      note: "Cash received at the counter",
      recordedBy: OWNER.name,
    });
    expect(["mock", "monime"]).not.toContain(rows[0]?.method);
    expect(await attemptsFor(orderId)).toEqual([]);
    expect(await eventsFor(orderId)).toEqual([]);
  });

  it("writes an audit entry naming who recorded it and why", async () => {
    const orderId = await newOrder();
    await cash(orderId, nle(400));
    const entries = await db().select().from(s.auditLogs).where(eq(s.auditLogs.entityId, orderId));
    const entry = entries.find((e) => e.action === "payment.offline_recorded");
    expect(entry).toMatchObject({ actorId: OWNER.userId, actorRole: "owner", entityType: "order" });
    expect(entry?.meta).toEqual({
      amount: nle(400),
      method: "offline_cash",
      reason: "Cash received at the counter",
    });
  });

  it("secures the order when it meets the minimum", async () => {
    const orderId = await newOrder();
    await cash(orderId, nle(400));
    expect(await getOrder(db(), orderId)).toMatchObject({
      status: "AWAITING_CONFIRMATION",
      paymentStatus: "DEPOSIT_PAID",
      amountPaid: nle(400),
    });
    expect((await reservations(db(), orderId)).every((r) => r.status === "committed")).toBe(true);
  });

  it("does not secure the order when it is below the minimum", async () => {
    const orderId = await newOrder();
    await cash(orderId, nle(100));
    expect(await getOrder(db(), orderId)).toMatchObject({
      status: "AWAITING_PAYMENT",
      paymentStatus: "PARTIALLY_PAID",
      amountPaid: nle(100),
    });
  });

  it("settles a balance by bank transfer", async () => {
    const orderId = await newOrder();
    await pay(db(), orderId, nle(400));
    await recordOfflinePayment({
      orderId,
      amount: nle(350),
      method: "offline_bank",
      reason: "Bank transfer seen on statement",
      staff: OWNER,
    });
    expect(await getOrder(db(), orderId)).toMatchObject({
      paymentStatus: "FULLY_PAID",
      amountPaid: nle(750),
    });
    expect((await ledger(db(), orderId)).map((l) => l.method)).toEqual(["mock", "offline_bank"]);
  });

  it("cannot exceed the amount outstanding", async () => {
    const orderId = await newOrder();
    await expect(cash(orderId, nle(751))).rejects.toThrow(/most that can be recorded is NLe 750/);
  });

  it("cannot be recorded on a cancelled order or an unknown one", async () => {
    const orderId = await newOrder();
    await transitionOrder(orderId, "CANCELLED", { type: "customer" });
    await expect(cash(orderId, nle(400))).rejects.toThrow(
      "Payments cannot be recorded on a closed order.",
    );
    await expect(cash("order_missing", nle(400))).rejects.toThrow("Order not found.");
  });
});

describe("refunds", () => {
  const paidOrder = async (amount = nle(400)) => {
    const orderId = await newOrder();
    await pay(db(), orderId, amount);
    return orderId;
  };
  const request = (orderId: string, amount: number, reason = "Customer changed their mind") =>
    requestRefund({ orderId, amount, reason, staff: OWNER });
  const refundId = async (orderId: string) => (await openRefunds(db(), orderId))[0]!.id;

  it("requires a reason", async () => {
    const orderId = await paidOrder();
    await expect(request(orderId, nle(100), "no")).rejects.toThrow(
      "Please enter a reason for the refund.",
    );
  });

  it("cannot exceed what the customer has paid", async () => {
    const orderId = await paidOrder();
    await expect(request(orderId, nle(401))).rejects.toThrow(
      "The refund must be between NLe 0.01 and NLe 400.",
    );
    await expect(request(orderId, 0)).rejects.toThrow(PaymentError);
    await expect(request("order_missing", nle(1))).rejects.toThrow("Order not found.");
  });

  it("cannot be requested on an order with nothing paid", async () => {
    const orderId = await newOrder();
    await expect(request(orderId, nle(1))).rejects.toThrow(PaymentError);
  });

  it("opens a review without moving any money yet", async () => {
    const orderId = await paidOrder();
    await request(orderId, nle(150));
    expect(await getOrder(db(), orderId)).toMatchObject({
      paymentStatus: "REFUND_PENDING",
      amountPaid: nle(400),
      amountRefunded: 0,
    });
    expect(await openRefunds(db(), orderId)).toEqual([
      expect.objectContaining({ amount: nle(150), requestedBy: OWNER.name }),
    ]);
    expect(await ledger(db(), orderId)).toHaveLength(1);
  });

  it("counts refunds already under review against what can still be requested", async () => {
    const orderId = await paidOrder();
    await request(orderId, nle(300));
    await expect(request(orderId, nle(101))).rejects.toThrow(/between NLe 0.01 and NLe 100/);
    await expect(request(orderId, nle(100))).resolves.toBeUndefined();
  });

  it("completing a partial refund updates the amounts and adds a ledger entry", async () => {
    const orderId = await paidOrder();
    await request(orderId, nle(150));
    await resolveRefund({ refundId: await refundId(orderId), decision: "complete", staff: OWNER });
    expect(await getOrder(db(), orderId)).toMatchObject({
      paymentStatus: "PARTIALLY_REFUNDED",
      amountPaid: nle(400),
      amountRefunded: nle(150),
    });
    expect(await ledger(db(), orderId)).toEqual([
      { type: "payment", method: "mock", amount: nle(400) },
      { type: "refund", method: "mock", amount: nle(150) },
    ]);
    const [refund] = await db().select().from(s.refunds).where(eq(s.refunds.orderId, orderId));
    expect(refund).toMatchObject({
      status: "completed",
      reviewedBy: OWNER.name,
      method: "Simulated refund (demo)",
    });
    expect(refund?.reference).toMatch(/^mock_refund_/);
  });

  it("completing a full refund marks the order refunded", async () => {
    const orderId = await paidOrder(nle(750));
    await request(orderId, nle(750));
    await resolveRefund({ refundId: await refundId(orderId), decision: "complete", staff: OWNER });
    expect(await getOrder(db(), orderId)).toMatchObject({
      paymentStatus: "REFUNDED",
      amountPaid: nle(750),
      amountRefunded: nle(750),
    });
  });

  it("rejecting a refund returns the payment status and moves no money", async () => {
    const orderId = await paidOrder();
    await request(orderId, nle(150));
    await resolveRefund({ refundId: await refundId(orderId), decision: "reject", staff: OWNER });
    expect(await getOrder(db(), orderId)).toMatchObject({
      paymentStatus: "DEPOSIT_PAID",
      amountPaid: nle(400),
      amountRefunded: 0,
    });
    expect(await ledger(db(), orderId)).toHaveLength(1);
  });

  it("cannot be resolved twice", async () => {
    const orderId = await paidOrder();
    await request(orderId, nle(150));
    const id = await refundId(orderId);
    await resolveRefund({ refundId: id, decision: "complete", staff: OWNER });
    await expect(
      resolveRefund({ refundId: id, decision: "complete", staff: OWNER }),
    ).rejects.toThrow("This refund has already been resolved.");
    expect((await getOrder(db(), orderId)).amountRefunded).toBe(nle(150));
    await expect(
      resolveRefund({ refundId: "refund_missing", decision: "reject", staff: OWNER }),
    ).rejects.toThrow(PaymentError);
  });

  it("audits the request and the decision", async () => {
    const orderId = await paidOrder();
    await request(orderId, nle(150));
    await resolveRefund({ refundId: await refundId(orderId), decision: "complete", staff: OWNER });
    const actions = (
      await db().select().from(s.auditLogs).where(eq(s.auditLogs.entityId, orderId))
    ).map((a) => a.action);
    expect(actions).toEqual(expect.arrayContaining(["refund.requested", "refund.completed"]));
  });

  it("re-opens the balance after a refund so the deposit rule still holds", async () => {
    const orderId = await paidOrder();
    await request(orderId, nle(150));
    await resolveRefund({ refundId: await refundId(orderId), decision: "complete", staff: OWNER });
    // Net paid is NLe 250, below the NLe 400 minimum: NLe 150 is required again.
    expect(paymentWindow(await getOrder(db(), orderId))).toEqual({
      minimum: nle(150),
      outstanding: nle(500),
      purpose: "initial",
    });
  });
});

describe("simulated outcomes and reconciliation (demo provider)", () => {
  it("replays a duplicate success and credits it once", async () => {
    const orderId = await newOrder();
    const attempt = await openAttempt(db(), orderId, nle(400));
    const result = await simulateMockOutcome(attempt.sessionId, "duplicate");
    expect(result.outcome).toBe("duplicate");
    expect((await getOrder(db(), orderId)).amountPaid).toBe(nle(400));
    expect(await ledger(db(), orderId)).toHaveLength(1);
  });

  it("simulates an underpayment that is flagged", async () => {
    const orderId = await newOrder();
    const attempt = await openAttempt(db(), orderId, nle(400));
    const result = await simulateMockOutcome(attempt.sessionId, "underpaid");
    expect(result.outcome).toBe("flagged");
    expect((await getOrder(db(), orderId)).amountPaid).toBe(nle(350));
  });

  it("simulates a success", async () => {
    const orderId = await newOrder();
    const attempt = await openAttempt(db(), orderId, nle(400));
    const result = await simulateMockOutcome(attempt.sessionId, "success");
    expect(result).toMatchObject({ outcome: "applied" });
    expect(result.orderReference).toBe((await getOrder(db(), orderId)).reference);
  });

  it("refuses an unknown session", async () => {
    await expect(simulateMockOutcome("mock_sess_nope", "success")).rejects.toThrow(
      "Payment session not found.",
    );
  });

  it("reconciliation never invents a result for a mock attempt", async () => {
    const orderId = await newOrder();
    const attempt = await openAttempt(db(), orderId, nle(400));
    await reconcileAttempt(attempt.reference);
    await reconcileAttempt("PA-0000-1");
    expect(await getOrder(db(), orderId)).toMatchObject({
      amountPaid: 0,
      status: "AWAITING_PAYMENT",
    });
    expect(await eventsFor(orderId)).toEqual([]);
  });
});

describe("collection orders", () => {
  it("use the same pipeline with no delivery fee", async () => {
    const { orderId } = await place(collectionCheckout());
    await expect(startPayment(orderId, nle(349))).rejects.toThrow(/minimum payment of NLe 350/);
    await pay(db(), orderId, nle(350));
    expect(await getOrder(db(), orderId)).toMatchObject({
      total: nle(700),
      amountPaid: nle(350),
      paymentStatus: "DEPOSIT_PAID",
    });
  });
});
