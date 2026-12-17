import { count, eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { schema as s } from "@/db/client";
import { placeOrder } from "@/features/checkout/place-order";
import { expireOverdueOrders, transitionOrder } from "@/features/orders/services/transitions";
import { handleProviderEvent } from "@/features/payments/services/payments";
import { claimPromotion } from "@/features/promotions/service";
import { nle } from "@/lib/money";
import { installTestDatabase, NOW } from "./helpers/db";
import {
  collectionCheckout,
  getOrder,
  liftLimits,
  openAttempt,
  place,
  STAFF,
  successEvent,
} from "./helpers/orders";

const { db } = installTestDatabase();

const used = async (code: string) => {
  const [row] = await db()
    .select({ usedCount: s.promotions.usedCount })
    .from(s.promotions)
    .where(eq(s.promotions.code, code));
  return row!.usedCount;
};
const orderCount = async () => (await db().select({ n: count() }).from(s.orders))[0]!.n;
const singleUse = async (code: string) =>
  db()
    .insert(s.promotions)
    .values({ code, type: "fixed", value: nle(20), usageLimit: 1 });

describe("promotional codes on orders", () => {
  // These tests are about codes, not the demo's deliberately tight stock and slots.
  beforeAll(() => liftLimits(db()));

  it("records the discount, takes the minimum payment on the discounted total and claims a redemption", async () => {
    const before = await used("BLOOM50");
    const { orderId } = await place(collectionCheckout({ promoCode: "bloom50" }));
    const order = await getOrder(db(), orderId);
    // NLe 700 bag − NLe 50 = NLe 650; the default 50% minimum is NLe 325.
    expect(order).toMatchObject({
      promoCode: "BLOOM50",
      subtotal: nle(700),
      discount: nle(50),
      total: nle(650),
      minimumDue: nle(325),
    });
    expect(await used("BLOOM50")).toBe(before + 1);
  });

  it("refuses an order whose code is not valid instead of charging the full price", async () => {
    const orders = await orderCount();
    const result = await placeOrder(collectionCheckout({ promoCode: "FREEFLOWERS" }));
    expect(result).toMatchObject({
      ok: false,
      message: "This code is not valid.",
      fieldErrors: { promoCode: "This code is not valid." },
    });
    expect(await orderCount()).toBe(orders);
  });

  it("refuses an expired code", async () => {
    const result = await placeOrder(collectionCheckout({ promoCode: "EASTER25" }));
    expect(result.ok).toBe(false);
  });

  it("lets only one order take a single-use code", async () => {
    await singleUse("ONCE20");
    await place(collectionCheckout({ promoCode: "ONCE20" }));
    const second = await placeOrder(collectionCheckout({ promoCode: "ONCE20" }));
    expect(second).toMatchObject({ ok: false, message: "This code has been fully redeemed." });
    expect(await used("ONCE20")).toBe(1);
  });

  it("never claims past the limit, even when two orders race for the last use", async () => {
    await singleUse("RACE20");
    const claims = await Promise.all([
      db().transaction((tx) => claimPromotion(tx, "RACE20", NOW)),
      db().transaction((tx) => claimPromotion(tx, "RACE20", NOW)),
    ]);
    expect(claims.filter(Boolean)).toHaveLength(1);
    expect(await used("RACE20")).toBe(1);
  });

  it("gives the redemption back when the order is cancelled", async () => {
    await singleUse("CANCEL20");
    const { orderId } = await place(collectionCheckout({ promoCode: "CANCEL20" }));
    expect(
      await transitionOrder(orderId, "CANCELLED", STAFF, { reason: "Customer changed plans" }),
    ).toEqual({ ok: true });
    expect(await used("CANCEL20")).toBe(0);
    await place(collectionCheckout({ promoCode: "CANCEL20" }));
    expect(await used("CANCEL20")).toBe(1);
  });

  it("gives it back on expiry and takes it again when a paid order is reinstated", async () => {
    await singleUse("LAPSE20");
    const { orderId } = await place(collectionCheckout({ promoCode: "LAPSE20" }));
    const order = await getOrder(db(), orderId);
    const attempt = await openAttempt(db(), orderId, order.minimumDue);
    await expireOverdueOrders(new Date(NOW.getTime() + 31 * 60_000));
    expect(await used("LAPSE20")).toBe(0);

    await handleProviderEvent(successEvent(attempt));
    expect(await transitionOrder(orderId, "AWAITING_CONFIRMATION", STAFF)).toEqual({ ok: true });
    expect(await used("LAPSE20")).toBe(1);
    expect((await getOrder(db(), orderId)).discount).toBe(nle(20));
  });
});
