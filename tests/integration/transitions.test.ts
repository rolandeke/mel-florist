import { eq } from "drizzle-orm";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { schema as s } from "@/db/client";
import type { OrderStatus } from "@/features/orders/domain/types";
import {
  expireOverdueOrders,
  sweepExpiredOrders,
  transitionOrder,
} from "@/features/orders/services/transitions";
import {
  recordOfflinePayment,
  requestRefund,
  resolveRefund,
  startPayment,
} from "@/features/payments/services/payments";
import { nle } from "@/lib/money";
import { NOW, installTestDatabase } from "./helpers/db";
import {
  CUSTOMER,
  OWNER,
  STAFF,
  SYSTEM,
  collectionCheckout,
  deliveryCheckout,
  getOrder,
  ledger,
  liftLimits,
  openRefunds,
  pay,
  place,
  reservations,
  stock,
} from "./helpers/orders";

const { db } = installTestDatabase();
beforeAll(() => liftLimits(db()));
afterEach(() => {
  vi.setSystemTime(NOW);
});

const LATER = new Date(NOW.getTime() + 31 * 60_000);

/** Delivery: total NLe 750, minimum NLe 400. Collection: total NLe 700, minimum NLe 350. */
const delivery = async (paid = 0) => {
  const { orderId } = await place(deliveryCheckout());
  if (paid) await pay(db(), orderId, paid);
  return orderId;
};
const collection = async (paid = 0) => {
  const { orderId } = await place(collectionCheckout());
  if (paid) await pay(db(), orderId, paid);
  return orderId;
};
const advance = async (orderId: string, ...steps: OrderStatus[]) => {
  for (const to of steps) {
    const result = await transitionOrder(orderId, to, STAFF);
    if (!result.ok) throw new Error(`Could not move to ${to}: ${result.message}`);
  }
};
const statusOf = async (orderId: string) => (await getOrder(db(), orderId)).status;
const historyOf = (orderId: string) =>
  db().select().from(s.orderStatusHistory).where(eq(s.orderStatusHistory.orderId, orderId));

describe("confirmation needs the minimum payment", () => {
  it("cannot confirm an order that has not been paid", async () => {
    const orderId = await delivery();
    const result = await transitionOrder(orderId, "CONFIRMED", STAFF);
    expect(result).toEqual({
      ok: false,
      message: "An order that is awaiting payment cannot be moved to confirmed.",
    });
    expect(await statusOf(orderId)).toBe("AWAITING_PAYMENT");
  });

  it("cannot be marked as paid by staff or the customer without verified money", async () => {
    const orderId = await delivery();
    for (const actor of [STAFF, CUSTOMER]) {
      const result = await transitionOrder(orderId, "AWAITING_CONFIRMATION", actor);
      expect(result).toEqual({
        ok: false,
        message: "You are not permitted to make this change to the order.",
      });
    }
    expect(await statusOf(orderId)).toBe("AWAITING_PAYMENT");
  });

  it("cannot be advanced by the system below the minimum", async () => {
    const orderId = await delivery();
    await recordOfflinePayment({
      orderId,
      amount: nle(399),
      method: "offline_cash",
      reason: "Part payment at the counter",
      staff: OWNER,
    });
    const result = await transitionOrder(orderId, "AWAITING_CONFIRMATION", SYSTEM);
    expect(result).toEqual({
      ok: false,
      message: "The required initial payment has not been received for this order.",
    });
  });

  it("cannot confirm once a refund has taken the order back below the minimum", async () => {
    const orderId = await delivery(nle(400));
    await requestRefund({ orderId, amount: nle(100), reason: "Goodwill refund", staff: OWNER });
    const [refund] = await openRefunds(db(), orderId);
    await resolveRefund({ refundId: refund!.id, decision: "complete", staff: OWNER });
    const result = await transitionOrder(orderId, "CONFIRMED", STAFF);
    expect(result).toEqual({
      ok: false,
      message: "The required initial payment has not been received for this order.",
    });
    expect(await statusOf(orderId)).toBe("AWAITING_CONFIRMATION");
  });

  it("confirms an order whose minimum has been paid, and tells the customer", async () => {
    const orderId = await delivery(nle(400));
    expect(await transitionOrder(orderId, "CONFIRMED", STAFF)).toEqual({ ok: true });
    expect(await getOrder(db(), orderId)).toMatchObject({
      status: "CONFIRMED",
      paymentStatus: "DEPOSIT_PAID",
    });
    const notes = await db()
      .select()
      .from(s.notifications)
      .where(eq(s.notifications.orderId, orderId));
    expect(notes.map((n) => n.template)).toContain("order_confirmed");
  });

  it("only staff may confirm", async () => {
    const orderId = await delivery(nle(400));
    for (const actor of [CUSTOMER, SYSTEM]) {
      expect((await transitionOrder(orderId, "CONFIRMED", actor)).ok).toBe(false);
    }
    expect(await statusOf(orderId)).toBe("AWAITING_CONFIRMATION");
  });
});

describe("preparation needs confirmation", () => {
  it("cannot start preparing before the order is confirmed", async () => {
    const orderId = await delivery(nle(400));
    const result = await transitionOrder(orderId, "PREPARING", STAFF);
    expect(result).toEqual({
      ok: false,
      message: "An order that is awaiting confirmation cannot be moved to preparing.",
    });
    expect(await statusOf(orderId)).toBe("AWAITING_CONFIRMATION");
  });

  it("cannot start preparing an unpaid order", async () => {
    const orderId = await delivery();
    expect((await transitionOrder(orderId, "PREPARING", STAFF)).ok).toBe(false);
  });

  it("can start preparing once confirmed", async () => {
    const orderId = await delivery(nle(400));
    await advance(orderId, "CONFIRMED", "PREPARING");
    expect(await statusOf(orderId)).toBe("PREPARING");
  });

  it("keeps collection and delivery steps apart", async () => {
    const orderId = await delivery(nle(400));
    await advance(orderId, "CONFIRMED", "PREPARING");
    expect(await transitionOrder(orderId, "READY_FOR_PICKUP", STAFF)).toEqual({
      ok: false,
      message: "This step only applies to collection orders.",
    });
  });
});

describe("delivery and the outstanding balance", () => {
  const readyForDispatch = async (paid: number) => {
    const orderId = await delivery(paid);
    await advance(orderId, "CONFIRMED", "PREPARING", "READY_FOR_DISPATCH");
    return orderId;
  };

  it("can be prepared and made ready on a deposit alone", async () => {
    const orderId = await readyForDispatch(nle(400));
    expect(await statusOf(orderId)).toBe("READY_FOR_DISPATCH");
  });

  it("cannot be dispatched with a balance outstanding when settlement is required", async () => {
    const orderId = await readyForDispatch(nle(400));
    const result = await transitionOrder(orderId, "OUT_FOR_DELIVERY", STAFF);
    expect(result).toEqual({
      ok: false,
      message: "The outstanding balance must be settled first.",
    });
    expect(await statusOf(orderId)).toBe("READY_FOR_DISPATCH");
  });

  it("can be dispatched once the balance is paid", async () => {
    const orderId = await readyForDispatch(nle(400));
    await pay(db(), orderId, nle(350));
    expect(await transitionOrder(orderId, "OUT_FOR_DELIVERY", STAFF)).toEqual({ ok: true });
    expect(await getOrder(db(), orderId)).toMatchObject({
      status: "OUT_FOR_DELIVERY",
      paymentStatus: "FULLY_PAID",
    });
  });

  it("follows the order's own snapshot, not today's policy, when deciding", async () => {
    const orderId = await readyForDispatch(nle(400));
    // The shop later relaxes the rule; this order was placed under the strict one.
    await db().update(s.paymentPolicies).set({ isActive: false });
    await db()
      .insert(s.paymentPolicies)
      .values({
        version: 2,
        config: {
          ...(await getOrder(db(), orderId)).policySnapshot.config,
          balanceRequiredBeforeDispatch: false,
        },
        isActive: true,
        createdBy: "Test",
      });
    try {
      expect((await transitionOrder(orderId, "OUT_FOR_DELIVERY", STAFF)).ok).toBe(false);

      // An order placed under the relaxed policy may leave on its deposit…
      const relaxed = await readyForDispatch(nle(400));
      expect(await transitionOrder(relaxed, "OUT_FOR_DELIVERY", STAFF)).toEqual({ ok: true });
      // …but still cannot be handed over as delivered until the balance is settled.
      expect(await transitionOrder(relaxed, "DELIVERED", STAFF)).toEqual({
        ok: false,
        message: "The outstanding balance must be settled first.",
      });
    } finally {
      await db().delete(s.paymentPolicies).where(eq(s.paymentPolicies.version, 2));
      await db()
        .update(s.paymentPolicies)
        .set({ isActive: true })
        .where(eq(s.paymentPolicies.version, 1));
    }
  });

  it("completes the whole delivery journey and takes the stock out of the shop", async () => {
    const before = await stock(db(), "ROSE-RED");
    const orderId = await readyForDispatch(nle(750));
    await advance(orderId, "OUT_FOR_DELIVERY", "DELIVERED", "COMPLETED");
    expect(await getOrder(db(), orderId)).toMatchObject({
      status: "COMPLETED",
      paymentStatus: "FULLY_PAID",
    });
    const after = await stock(db(), "ROSE-RED");
    expect(after.onHand).toBe(before.onHand - 3);
    expect(after.committed).toBe(before.committed);
    expect(after.reserved).toBe(before.reserved);
    expect((await reservations(db(), orderId)).every((r) => r.status === "fulfilled")).toBe(true);
    const moves = await db()
      .select()
      .from(s.inventoryMovements)
      .where(eq(s.inventoryMovements.orderId, orderId));
    expect(moves.every((m) => m.kind === "fulfil" && m.delta < 0)).toBe(true);
    expect(moves).toHaveLength(4);
  });

  it("writes every step to the history, visible to the customer", async () => {
    const orderId = await readyForDispatch(nle(750));
    const steps = (await historyOf(orderId)).filter((h) => h.kind === "status");
    expect(steps.map((h) => h.toStatus).sort()).toEqual(
      [
        "AWAITING_CONFIRMATION",
        "AWAITING_PAYMENT",
        "CONFIRMED",
        "PREPARING",
        "READY_FOR_DISPATCH",
      ].sort(),
    );
    expect(steps.every((h) => h.customerVisible)).toBe(true);
  });

  it("audits each change made by staff", async () => {
    const orderId = await delivery(nle(400));
    await advance(orderId, "CONFIRMED");
    const entries = await db().select().from(s.auditLogs).where(eq(s.auditLogs.entityId, orderId));
    expect(entries).toEqual([
      expect.objectContaining({
        action: "order.status_changed",
        actorId: OWNER.userId,
        summary: expect.stringContaining("Awaiting confirmation → Confirmed"),
      }),
    ]);
  });
});

describe("collection and the outstanding balance", () => {
  const readyForPickup = async (paid: number) => {
    const orderId = await collection(paid);
    await advance(orderId, "CONFIRMED", "PREPARING", "READY_FOR_PICKUP");
    return orderId;
  };

  it("cannot be handed over with a balance outstanding", async () => {
    const orderId = await readyForPickup(nle(350));
    const result = await transitionOrder(orderId, "COLLECTED", STAFF);
    expect(result).toEqual({
      ok: false,
      message: "The outstanding balance must be settled first.",
    });
    expect(await statusOf(orderId)).toBe("READY_FOR_PICKUP");
    expect((await reservations(db(), orderId)).every((r) => r.status === "committed")).toBe(true);
  });

  it("can be handed over once the balance is taken at the counter", async () => {
    const orderId = await readyForPickup(nle(350));
    await recordOfflinePayment({
      orderId,
      amount: nle(350),
      method: "offline_cash",
      reason: "Balance paid in cash on collection",
      staff: OWNER,
    });
    await advance(orderId, "COLLECTED", "COMPLETED");
    expect(await getOrder(db(), orderId)).toMatchObject({
      status: "COMPLETED",
      paymentStatus: "FULLY_PAID",
      amountPaid: nle(700),
    });
  });

  it("cannot skip straight from preparing to collected", async () => {
    const orderId = await collection(nle(700));
    await advance(orderId, "CONFIRMED", "PREPARING");
    expect((await transitionOrder(orderId, "COLLECTED", STAFF)).ok).toBe(false);
  });
});

describe("declining and cancelling", () => {
  it("staff must give a reason to decline", async () => {
    const orderId = await delivery(nle(400));
    for (const reason of [undefined, "", "   "]) {
      expect(await transitionOrder(orderId, "DECLINED", STAFF, { reason })).toEqual({
        ok: false,
        message: "Please give a reason — the customer will see it.",
      });
    }
    expect(await statusOf(orderId)).toBe("AWAITING_CONFIRMATION");
  });

  it("staff must give a reason to cancel", async () => {
    const orderId = await delivery(nle(400));
    expect((await transitionOrder(orderId, "CANCELLED", STAFF)).ok).toBe(false);
    expect(await statusOf(orderId)).toBe("AWAITING_CONFIRMATION");
    expect(await openRefunds(db(), orderId)).toEqual([]);
  });

  it("declining a paid order opens a refund review for everything paid", async () => {
    const orderId = await delivery(nle(400));
    const result = await transitionOrder(orderId, "DECLINED", STAFF, {
      reason: "We cannot source the roses in time",
    });
    expect(result).toEqual({ ok: true });
    const order = await getOrder(db(), orderId);
    expect(order).toMatchObject({
      status: "DECLINED",
      paymentStatus: "REFUND_PENDING",
      declineReason: "We cannot source the roses in time",
    });
    expect(await openRefunds(db(), orderId)).toEqual([
      expect.objectContaining({
        amount: nle(400),
        status: "requested",
        reason: "Order declined: We cannot source the roses in time",
      }),
    ]);
  });

  it("declining preserves the ledger: the money stays on record until it is refunded", async () => {
    const orderId = await delivery(nle(400));
    await transitionOrder(orderId, "DECLINED", STAFF, { reason: "Unable to fulfil" });
    expect(await getOrder(db(), orderId)).toMatchObject({
      amountPaid: nle(400),
      amountRefunded: 0,
    });
    expect(await ledger(db(), orderId)).toEqual([
      { type: "payment", method: "mock", amount: nle(400) },
    ]);
  });

  it("cancelling a paid order opens a refund review and releases its stock", async () => {
    const orderId = await delivery(nle(750));
    const committed = (await stock(db(), "ROSE-RED")).committed;
    await advance(orderId, "CONFIRMED");
    const result = await transitionOrder(orderId, "CANCELLED", STAFF, { reason: "Customer asked" });
    expect(result).toEqual({ ok: true });
    expect(await getOrder(db(), orderId)).toMatchObject({
      status: "CANCELLED",
      paymentStatus: "REFUND_PENDING",
      amountPaid: nle(750),
    });
    expect((await openRefunds(db(), orderId)).map((r) => r.amount)).toEqual([nle(750)]);
    expect(await ledger(db(), orderId)).toHaveLength(1);
    expect((await stock(db(), "ROSE-RED")).committed).toBe(committed - 3);
    expect((await reservations(db(), orderId)).every((r) => r.status === "released")).toBe(true);
  });

  it("completing that refund marks the cancelled order refunded", async () => {
    const orderId = await delivery(nle(400));
    await transitionOrder(orderId, "DECLINED", STAFF, { reason: "Unable to fulfil" });
    const [refund] = await openRefunds(db(), orderId);
    await resolveRefund({ refundId: refund!.id, decision: "complete", staff: OWNER });
    expect(await getOrder(db(), orderId)).toMatchObject({
      status: "DECLINED",
      paymentStatus: "REFUNDED",
      amountPaid: nle(400),
      amountRefunded: nle(400),
    });
  });

  it("a customer may cancel an unpaid order without a reason; nothing is refunded", async () => {
    const orderId = await delivery();
    await startPayment(orderId, nle(400));
    const reserved = (await stock(db(), "ROSE-RED")).reserved;
    expect(await transitionOrder(orderId, "CANCELLED", CUSTOMER)).toEqual({ ok: true });
    expect(await getOrder(db(), orderId)).toMatchObject({
      status: "CANCELLED",
      paymentStatus: "UNPAID",
      paymentExpiresAt: null,
    });
    expect(await openRefunds(db(), orderId)).toEqual([]);
    expect((await stock(db(), "ROSE-RED")).reserved).toBe(reserved - 3);
    const attempts = await db()
      .select()
      .from(s.paymentAttempts)
      .where(eq(s.paymentAttempts.orderId, orderId));
    expect(attempts.map((a) => a.status)).toEqual(["CANCELLED"]);
  });

  it("cancelling an order with a part payment opens a refund review for that money", async () => {
    const orderId = await delivery();
    await recordOfflinePayment({
      orderId,
      amount: nle(100),
      method: "offline_cash",
      reason: "Part payment at the counter",
      staff: OWNER,
    });
    expect(await transitionOrder(orderId, "CANCELLED", CUSTOMER)).toEqual({ ok: true });
    expect((await openRefunds(db(), orderId)).map((r) => r.amount)).toEqual([nle(100)]);
    expect(await getOrder(db(), orderId)).toMatchObject({
      paymentStatus: "REFUND_PENDING",
      amountPaid: nle(100),
    });
  });

  it("a customer cannot cancel once the order is paid", async () => {
    const orderId = await delivery(nle(400));
    expect((await transitionOrder(orderId, "CANCELLED", CUSTOMER)).ok).toBe(false);
    expect(await statusOf(orderId)).toBe("AWAITING_CONFIRMATION");
  });

  it("cannot be cancelled once it is out for delivery", async () => {
    const orderId = await delivery(nle(750));
    await advance(orderId, "CONFIRMED", "PREPARING", "READY_FOR_DISPATCH", "OUT_FOR_DELIVERY");
    const result = await transitionOrder(orderId, "CANCELLED", STAFF, { reason: "Too late" });
    expect(result.ok).toBe(false);
  });

  it("a closed order cannot be reopened", async () => {
    const orderId = await delivery(nle(400));
    await transitionOrder(orderId, "DECLINED", STAFF, { reason: "Unable to fulfil" });
    for (const to of ["CONFIRMED", "AWAITING_CONFIRMATION", "PREPARING"] as const) {
      expect((await transitionOrder(orderId, to, STAFF)).ok).toBe(false);
    }
  });

  it("reports an unknown order", async () => {
    expect(await transitionOrder("order_missing", "CONFIRMED", STAFF)).toEqual({
      ok: false,
      message: "Order not found.",
    });
  });
});

describe("expiring unpaid orders", () => {
  // Unpaid orders left by the seed and by the tests above would be swept up too; clear them first.
  beforeAll(async () => {
    await expireOverdueOrders(LATER);
  });

  it("expires an unpaid order once its payment window has closed", async () => {
    const orderId = await delivery();
    expect(await expireOverdueOrders(LATER)).toBe(1);
    expect(await getOrder(db(), orderId)).toMatchObject({
      status: "EXPIRED",
      paymentStatus: "UNPAID",
      paymentExpiresAt: null,
    });
    const history = await historyOf(orderId);
    expect(history.find((h) => h.toStatus === "EXPIRED")).toMatchObject({
      actorType: "system",
      customerVisible: true,
    });
  });

  it("releases the stock the expired order was holding", async () => {
    const orderId = await delivery();
    const held = await stock(db(), "ROSE-RED");
    await expireOverdueOrders(LATER);
    const after = await stock(db(), "ROSE-RED");
    expect(after.reserved).toBe(held.reserved - 3);
    expect(after.onHand).toBe(held.onHand);
    expect((await reservations(db(), orderId)).every((r) => r.status === "released")).toBe(true);
  });

  it("closes the expired order's open payment attempt", async () => {
    const orderId = await delivery();
    await startPayment(orderId, nle(400));
    await expireOverdueOrders(LATER);
    const attempts = await db()
      .select()
      .from(s.paymentAttempts)
      .where(eq(s.paymentAttempts.orderId, orderId));
    expect(attempts.map((a) => a.status)).toEqual(["EXPIRED"]);
  });

  it("does not expire an order whose window is still open", async () => {
    const orderId = await delivery();
    expect(await expireOverdueOrders(new Date(NOW.getTime() + 29 * 60_000))).toBe(0);
    expect(await statusOf(orderId)).toBe("AWAITING_PAYMENT");
    await expireOverdueOrders(LATER);
  });

  it("never touches an order that has been paid", async () => {
    const deposit = await delivery(nle(400));
    const full = await collection(nle(700));
    const committed = (await stock(db(), "ROSE-RED")).committed;
    expect(await expireOverdueOrders(new Date(NOW.getTime() + 30 * 86_400_000))).toBe(0);
    expect(await getOrder(db(), deposit)).toMatchObject({
      status: "AWAITING_CONFIRMATION",
      paymentStatus: "DEPOSIT_PAID",
      amountPaid: nle(400),
    });
    expect(await getOrder(db(), full)).toMatchObject({
      status: "AWAITING_CONFIRMATION",
      paymentStatus: "FULLY_PAID",
    });
    expect((await stock(db(), "ROSE-RED")).committed).toBe(committed);
    expect((await reservations(db(), deposit)).every((r) => r.status === "committed")).toBe(true);
  });

  it("keeps a part payment on the ledger and flags the order for the shop when it expires", async () => {
    const orderId = await delivery();
    await recordOfflinePayment({
      orderId,
      amount: nle(100),
      method: "offline_cash",
      reason: "Part payment at the counter",
      staff: OWNER,
    });
    await expireOverdueOrders(LATER);
    expect(await getOrder(db(), orderId)).toMatchObject({
      status: "EXPIRED",
      amountPaid: nle(100),
      paymentStatus: "PARTIALLY_PAID",
      flaggedForReview: true,
    });
    expect((await getOrder(db(), orderId)).reviewNote).toMatch(/below the minimum/);
    expect(await ledger(db(), orderId)).toHaveLength(1);
  });

  it("does not flag an expired order that never received money", async () => {
    const orderId = await delivery();
    await expireOverdueOrders(LATER);
    expect(await getOrder(db(), orderId)).toMatchObject({
      status: "EXPIRED",
      flaggedForReview: false,
    });
  });

  it("sweeps overdue orders on demand, but at most once a minute", async () => {
    const first = await delivery();
    await sweepExpiredOrders(LATER);
    expect((await getOrder(db(), first)).status).toBe("EXPIRED");
    const second = await delivery();
    await sweepExpiredOrders(new Date(LATER.getTime() + 30_000));
    expect((await getOrder(db(), second)).status).toBe("AWAITING_PAYMENT");
    await sweepExpiredOrders(new Date(LATER.getTime() + 61_000));
    expect((await getOrder(db(), second)).status).toBe("EXPIRED");
  });

  it("is safe to run again: nothing is expired or released twice", async () => {
    await delivery();
    expect(await expireOverdueOrders(LATER)).toBe(1);
    const after = await stock(db(), "ROSE-RED");
    expect(await expireOverdueOrders(LATER)).toBe(0);
    expect(await stock(db(), "ROSE-RED")).toEqual(after);
  });

  it("cannot be reinstated by staff without a verified payment", async () => {
    const orderId = await delivery();
    await expireOverdueOrders(LATER);
    expect(await transitionOrder(orderId, "AWAITING_CONFIRMATION", STAFF)).toEqual({
      ok: false,
      message: "The required initial payment has not been received for this order.",
    });
  });
});
