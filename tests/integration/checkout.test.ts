import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { schema as s } from "@/db/client";
import { placeOrder } from "@/features/checkout/place-order";
import { quoteCart } from "@/features/checkout/quote";
import { DEMO_POLICY } from "@/features/deposits/domain/types";
import { nle } from "@/lib/money";
import { hashToken } from "@/lib/security/tokens";
import { FUTURE_DATE, NOW, TODAY, installTestDatabase } from "./helpers/db";
import {
  COLLECTION_10AM,
  COLLECTION_3PM,
  DELIVERY_AFTERNOON,
  DELIVERY_MORNING,
  collectionCheckout,
  deliveryCheckout,
  getOrder,
  liftLimits,
  place,
  reservations,
  setStock,
  specLine,
  stock,
} from "./helpers/orders";

const { db } = installTestDatabase();
// Stock and slot capacity are generous here; the tests about limits set their own.
beforeAll(() => liftLimits(db()));

const orderCount = async () => (await db().select({ id: s.orders.id }).from(s.orders)).length;

describe("quoting a bag", () => {
  const specQuote = () =>
    quoteCart(
      {
        lines: [specLine()],
        fulfilment: "delivery",
        zoneSlug: "wilkinson-road",
        date: FUTURE_DATE,
      },
      undefined,
      NOW,
    );

  it("prices the specification's worked example (§20.3) from the database", async () => {
    const quote = await specQuote();
    expect(quote.valid).toBe(true);
    expect(quote.subtotal).toBe(nle(700));
    expect(quote.deliveryFee).toBe(nle(50));
    expect(quote.total).toBe(nle(750));
    expect(quote.deposit.merchandiseDeposit).toBe(nle(350));
    expect(quote.deposit.deliveryDueNow).toBe(nle(50));
    expect(quote.deposit.minimumDue).toBe(nle(400));
    expect(quote.total - quote.deposit.minimumDue).toBe(nle(350));
  });

  it("offers full payment, the 50% deposit and a custom amount between them", async () => {
    const quote = await specQuote();
    expect(quote.options).toEqual([
      { choice: "full", amount: nle(750), remainingAfter: 0, label: "Pay in full" },
      { choice: "minimum", amount: nle(400), remainingAfter: nle(350), label: "Pay a 50% deposit" },
    ]);
    expect(quote.customRange).toEqual({ min: nle(400), max: nle(750) });
  });

  it("reports the active policy version and percentages it used", async () => {
    const quote = await specQuote();
    expect(quote.policyVersion).toBe(1);
    expect(quote.policy).toEqual(DEMO_POLICY);
    expect(quote.lines[0]).toMatchObject({ depositPercent: 50, depositRule: "default" });
  });

  it("charges nothing for delivery on a collection order", async () => {
    const quote = await quoteCart({ lines: [specLine()], date: FUTURE_DATE }, undefined, NOW);
    expect(quote).toMatchObject({ fulfilment: "collection", zone: null, deliveryFee: 0 });
    expect(quote.total).toBe(nle(700));
    expect(quote.deposit.minimumDue).toBe(nle(350));
  });

  it("multiplies the bouquet price by the quantity", async () => {
    const line = specLine({ quantity: 2, extras: [], card: null });
    const quote = await quoteCart({ lines: [line], date: FUTURE_DATE }, undefined, NOW);
    expect(quote.subtotal).toBe(nle(1100));
    expect(quote.lines[0]?.needs).toEqual({ "ROSE-RED": 6, "ROSE-IVORY": 6, GYP: 2 });
  });

  it("requires payment in full for a same-day order", async () => {
    const quote = await quoteCart(
      { lines: [specLine()], fulfilment: "delivery", zoneSlug: "wilkinson-road", date: TODAY },
      undefined,
      NOW,
    );
    expect(quote.sameDay).toBe(true);
    expect(quote.deposit.minimumDue).toBe(nle(750));
    expect(quote.lines[0]).toMatchObject({ depositPercent: 100, depositRule: "same_day" });
    expect(quote.options.map((o) => o.choice)).toEqual(["full"]);
    expect(quote.customRange).toBeNull();
  });

  it("requires a 70% deposit on a custom bouquet, priced per stem", async () => {
    const quote = await quoteCart(
      {
        lines: [
          {
            kind: "custom",
            id: "custom-1",
            stems: [
              { flower: "roses", colour: "pink", quantity: 5 },
              { flower: "lilies", colour: "white", quantity: 2 },
            ],
          },
        ],
        date: FUTURE_DATE,
      },
      undefined,
      NOW,
    );
    // 5 × NLe 70 + 2 × NLe 90 = NLe 530; 70% = NLe 371.
    expect(quote.valid).toBe(true);
    expect(quote.total).toBe(nle(530));
    expect(quote.lines[0]).toMatchObject({ depositPercent: 70, depositRule: "custom_bouquet" });
    expect(quote.deposit.minimumDue).toBe(nle(371));
    expect(quote.lines[0]?.needs).toEqual({ "ROSE-PINK": 5, "LILY-WHT": 2 });
  });

  it("rejects a custom bouquet with fewer than three stems", async () => {
    const quote = await quoteCart(
      {
        lines: [
          { kind: "custom", id: "c", stems: [{ flower: "roses", colour: "red", quantity: 2 }] },
        ],
      },
      undefined,
      NOW,
    );
    expect(quote.valid).toBe(false);
    expect(quote.lines[0]?.issues).toContain("A custom bouquet needs at least 3 stems.");
  });

  it("rejects a flower that is not offered in the bouquet builder", async () => {
    const quote = await quoteCart(
      {
        lines: [
          {
            kind: "custom",
            id: "c",
            stems: [{ flower: "sunflowers", colour: "yellow", quantity: 5 }],
          },
        ],
      },
      undefined,
      NOW,
    );
    expect(quote.valid).toBe(false);
    expect(quote.lines[0]?.issues).toContain(
      "One of the flowers in your design is no longer offered.",
    );
  });

  it("applies a percentage promotion and takes the deposit on the discounted amount", async () => {
    const quote = await quoteCart(
      { lines: [specLine()], promoCode: "welcome10", date: FUTURE_DATE },
      undefined,
      NOW,
    );
    expect(quote.promo).toMatchObject({ code: "WELCOME10", ok: true });
    expect(quote.discount).toBe(nle(70));
    expect(quote.total).toBe(nle(630));
    expect(quote.deposit.minimumDue).toBe(nle(315));
  });

  it("reports an unknown promotion code without changing the price", async () => {
    const quote = await quoteCart(
      { lines: [specLine()], promoCode: "FREEFLOWERS" },
      undefined,
      NOW,
    );
    expect(quote.promo).toEqual({
      code: "FREEFLOWERS",
      ok: false,
      message: "This code is not valid.",
    });
    expect(quote.discount).toBe(0);
    expect(quote.total).toBe(nle(700));
  });

  it("explains when the bag is below a promotion's minimum spend", async () => {
    const petite = specLine({ variantId: "var_pure-affection_petite", extras: [], card: null });
    const quote = await quoteCart({ lines: [petite], promoCode: "BLOOM50" }, undefined, NOW);
    expect(quote.promo).toMatchObject({ ok: false });
    expect(quote.promo?.message).toContain("NLe 600");
    expect(quote.discount).toBe(0);
  });

  it("flags a product that does not exist", async () => {
    const quote = await quoteCart(
      { lines: [specLine({ productSlug: "no-such-bouquet" })] },
      undefined,
      NOW,
    );
    expect(quote.valid).toBe(false);
    expect(quote.lines[0]?.issues).toContain("This bouquet is no longer available.");
  });

  it("flags a size that belongs to a different product", async () => {
    const quote = await quoteCart(
      { lines: [specLine({ variantId: "var_blush-whisper_classic" })] },
      undefined,
      NOW,
    );
    expect(quote.valid).toBe(false);
    expect(quote.lines[0]?.unitPrice).toBe(0);
  });

  it("flags an unknown extra and more of an extra than is allowed", async () => {
    const quote = await quoteCart(
      {
        lines: [
          specLine({
            card: null,
            extras: [
              { slug: "no-such-extra", quantity: 1 },
              { slug: "chocolates", quantity: 4 },
            ],
          }),
        ],
      },
      undefined,
      NOW,
    );
    expect(quote.valid).toBe(false);
    expect(quote.lines[0]?.issues).toEqual([
      "An extra is no longer available.",
      "You can add at most 3 × Chocolates.",
    ]);
    expect(quote.subtotal).toBe(nle(550));
  });

  it("flags an unknown wrap and ribbon", async () => {
    const quote = await quoteCart(
      { lines: [specLine({ wrap: "tartan", ribbon: "neon" })] },
      undefined,
      NOW,
    );
    expect(quote.lines[0]?.issues).toEqual([
      "The selected wrapping is no longer offered.",
      "The selected ribbon is no longer offered.",
    ]);
  });

  it("drops a card message when no card extra is in the bag", async () => {
    const quote = await quoteCart(
      { lines: [specLine({ extras: [{ slug: "chocolates", quantity: 1 }] })] },
      undefined,
      NOW,
    );
    expect(quote.lines[0]?.card).toBeNull();
  });

  it("flags a delivery area that does not exist", async () => {
    const quote = await quoteCart(
      { lines: [specLine()], fulfilment: "delivery", zoneSlug: "the-moon" },
      undefined,
      NOW,
    );
    expect(quote.valid).toBe(false);
    expect(quote.issues).toEqual(["We do not currently deliver to the selected area."]);
  });

  it("charges the express fee only where express delivery exists", async () => {
    const base = { lines: [specLine()], fulfilment: "delivery" as const, express: true };
    const express = await quoteCart({ ...base, zoneSlug: "wilkinson-road" }, undefined, NOW);
    const unavailable = await quoteCart({ ...base, zoneSlug: "lumley" }, undefined, NOW);
    expect(express.deliveryFee).toBe(nle(90));
    expect(express.valid).toBe(true);
    expect(unavailable.valid).toBe(false);
    expect(unavailable.issues).toEqual(["Express delivery is not available for this area."]);
    expect(unavailable.deliveryFee).toBe(nle(60));
  });

  it("treats an empty bag as not ready for checkout", async () => {
    const quote = await quoteCart({ lines: [] }, undefined, NOW);
    expect(quote).toMatchObject({ valid: false, total: 0 });
    expect(quote.options).toEqual([]);
  });
});

describe("placing an order", () => {
  it("creates an unpaid order awaiting payment with the server's own totals", async () => {
    const placed = await place(deliveryCheckout());
    const order = await getOrder(db(), placed.orderId);
    expect(placed.reference).toMatch(/^MF-\d+$/);
    expect(order).toMatchObject({
      status: "AWAITING_PAYMENT",
      paymentStatus: "UNPAID",
      fulfilment: "delivery",
      deliveryType: "scheduled",
      fulfilmentDate: FUTURE_DATE,
      slotId: DELIVERY_MORNING,
      zoneName: "Wilkinson Road",
      subtotal: nle(700),
      discount: 0,
      deliveryFee: nle(50),
      total: nle(750),
      minimumDue: nle(400),
      amountPaid: 0,
      amountRefunded: 0,
    });
  });

  it("numbers orders after the highest existing reference", async () => {
    const first = await place(collectionCheckout());
    const second = await place(collectionCheckout());
    const n = (ref: string) => Number(ref.slice(3));
    expect(n(first.reference)).toBeGreaterThan(1034);
    expect(n(second.reference)).toBe(n(first.reference) + 1);
  });

  it("stores an immutable snapshot of the policy that priced it", async () => {
    const placed = await place(deliveryCheckout());
    const { policySnapshot } = await getOrder(db(), placed.orderId);
    expect(policySnapshot).toMatchObject({
      policyVersion: 1,
      config: DEMO_POLICY,
      deliveryDueNow: nle(50),
      floorApplied: false,
      minimumDue: nle(400),
      total: nle(750),
      headlinePercent: 50,
      sameDay: false,
      capturedAt: NOW.toISOString(),
    });
    expect(policySnapshot.lines).toEqual([
      expect.objectContaining({
        amount: nle(700),
        percent: 50,
        rule: "default",
        requiredDeposit: nle(350),
      }),
    ]);
  });

  it("stores the items at the prices charged, with extras and the card", async () => {
    const placed = await place(deliveryCheckout());
    const items = await db()
      .select()
      .from(s.orderItems)
      .where(eq(s.orderItems.orderId, placed.orderId));
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      name: "Pure Affection",
      variantName: "Classic",
      unitPrice: nle(550),
      quantity: 1,
      lineTotal: nle(700),
      depositPercent: 50,
      depositRule: "default",
    });
    expect(items[0]?.extras.map((e) => [e.slug, e.unitPrice, e.quantity])).toEqual([
      ["chocolates", nle(150), 1],
      ["message-card", 0, 1],
    ]);
    expect(items[0]?.card).toMatchObject({ message: "Happy birthday!", senderName: "K." });
  });

  it("reserves the stock the bouquet needs until the payment window closes", async () => {
    const before = await stock(db(), "ROSE-RED");
    const placed = await place(collectionCheckout());
    const after = await stock(db(), "ROSE-RED");
    expect(after.reserved).toBe(before.reserved + 3);
    expect(after.committed).toBe(before.committed);
    expect(after.onHand).toBe(before.onHand);
    expect(await reservations(db(), placed.orderId)).toEqual([
      { sku: "CHOC", quantity: 1, status: "active" },
      { sku: "GYP", quantity: 1, status: "active" },
      { sku: "ROSE-IVORY", quantity: 3, status: "active" },
      { sku: "ROSE-RED", quantity: 3, status: "active" },
    ]);
    const rows = await db()
      .select({ expiresAt: s.inventoryReservations.expiresAt })
      .from(s.inventoryReservations)
      .where(eq(s.inventoryReservations.orderId, placed.orderId));
    for (const r of rows) expect(r.expiresAt).toEqual(new Date(NOW.getTime() + 30 * 60_000));
  });

  it("gives the payment window and balance deadline from the policy", async () => {
    const placed = await place(deliveryCheckout());
    const order = await getOrder(db(), placed.orderId);
    expect(order.paymentExpiresAt).toEqual(new Date(NOW.getTime() + 30 * 60_000));
    // Two hours before the 09:00 delivery window opens.
    expect(order.balanceDueAt).toEqual(new Date(`${FUTURE_DATE}T07:00:00.000Z`));
  });

  it("stores only a hash of the private tracking token", async () => {
    const placed = await place(collectionCheckout());
    const order = await getOrder(db(), placed.orderId);
    expect(placed.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(order.accessTokenHash).toBe(hashToken(placed.token));
    expect(JSON.stringify(order)).not.toContain(placed.token);
    expect(order.accessTokenExpiresAt.getTime()).toBe(NOW.getTime() + 90 * 86_400_000);
  });

  it("records the placement in the customer-visible history and the notification log", async () => {
    const placed = await place(collectionCheckout());
    const history = await db()
      .select()
      .from(s.orderStatusHistory)
      .where(eq(s.orderStatusHistory.orderId, placed.orderId));
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({
      toStatus: "AWAITING_PAYMENT",
      customerVisible: true,
      actorType: "customer",
    });
    const notes = await db()
      .select()
      .from(s.notifications)
      .where(eq(s.notifications.orderId, placed.orderId));
    expect(notes.map((n) => n.template)).toEqual(["order_placed"]);
    expect(notes[0]?.preview).toContain("NLe 350");
  });

  it("reuses the guest customer record for the same phone number", async () => {
    const purchaser = { name: "Repeat Customer", phone: "+232 00 999 123" };
    const first = await place(collectionCheckout({ purchaser }));
    const second = await place(
      collectionCheckout({ purchaser: { ...purchaser, phone: "+232-00-999-123" } }),
    );
    const a = await getOrder(db(), first.orderId);
    const b = await getOrder(db(), second.orderId);
    expect(b.customerId).toBe(a.customerId);
  });

  it("attaches the order to the signed-in customer's own record", async () => {
    const result = await placeOrder(collectionCheckout(), { userId: "user_customer" });
    if (!result.ok) throw new Error(result.message);
    expect((await getOrder(db(), result.orderId)).customerId).toBe("cust_1");
  });

  it("marks a same-day delivery and requires it to be paid in full", async () => {
    const placed = await place(deliveryCheckout({ date: TODAY, slotId: "slot_3" }));
    const order = await getOrder(db(), placed.orderId);
    expect(order).toMatchObject({
      deliveryType: "same_day",
      total: nle(750),
      minimumDue: nle(750),
    });
    expect(order.policySnapshot.sameDay).toBe(true);
  });

  it("counts a redeemed promotion code", async () => {
    const used = async () =>
      (await db().select().from(s.promotions).where(eq(s.promotions.code, "WELCOME10")))[0]!
        .usedCount;
    const before = await used();
    const placed = await place(collectionCheckout({ promoCode: "WELCOME10" }));
    expect(await used()).toBe(before + 1);
    expect(await getOrder(db(), placed.orderId)).toMatchObject({
      promoCode: "WELCOME10",
      discount: nle(70),
      total: nle(630),
      minimumDue: nle(315),
    });
  });
});

describe("orders that must not be placed", () => {
  it("rejects an empty bag and unaccepted terms with field messages", async () => {
    const before = await orderCount();
    const result = await placeOrder({
      ...collectionCheckout({ lines: [] }),
      termsAccepted: false as unknown as true,
    });
    expect(result).toMatchObject({ ok: false, message: "Please check the highlighted details." });
    if (!result.ok) {
      expect(result.fieldErrors).toMatchObject({
        lines: "Your bag is empty.",
        termsAccepted: "Please accept the order terms to continue.",
      });
    }
    expect(await orderCount()).toBe(before);
  });

  it("requires an area, address and recipient phone for delivery", async () => {
    const result = await placeOrder(
      deliveryCheckout({ zoneSlug: null, recipient: { name: "Test Recipient" } }),
    );
    expect(result).toMatchObject({ ok: false, message: "Please complete the delivery details." });
    if (!result.ok) {
      expect(Object.keys(result.fieldErrors ?? {}).sort()).toEqual([
        "recipient.address",
        "recipient.phone",
        "zoneSlug",
      ]);
    }
  });

  it("does not silently apply a price that changed since the customer saw it", async () => {
    const before = await orderCount();
    const result = await placeOrder(
      collectionCheckout({ lines: [specLine({ seenUnitPrice: nle(500) })] }),
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.message).toBe(
      "A price in your bag has changed. Please review the updated total.",
    );
    expect(result.quote?.lines[0]?.notices).toEqual([
      "The price of Pure Affection (Classic) has changed from NLe 500 to NLe 550.",
    ]);
    expect(result.quote?.total).toBe(nle(700));
    expect(await orderCount()).toBe(before);
  });

  it("places the order once the customer has seen the current price", async () => {
    const result = await placeOrder(
      collectionCheckout({ lines: [specLine({ seenUnitPrice: nle(550) })] }),
    );
    expect(result.ok).toBe(true);
  });

  it("ignores any attempt to pay less by sending a lower seen price", async () => {
    // The seen price is only compared; the charged price always comes from the database.
    const result = await placeOrder(
      collectionCheckout({ lines: [specLine({ seenUnitPrice: 1 })] }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.quote?.lines[0]?.unitPrice).toBe(nle(550));
  });

  it("rejects a product that has been switched off", async () => {
    await db()
      .update(s.products)
      .set({ available: false })
      .where(eq(s.products.slug, "blush-whisper"));
    const line = specLine({
      productSlug: "blush-whisper",
      variantId: "var_blush-whisper_classic",
      extras: [],
      card: null,
    });
    const result = await placeOrder(collectionCheckout({ lines: [line] }));
    expect(result).toMatchObject({
      ok: false,
      message: "Some items in your bag need attention before you can continue.",
    });
    if (!result.ok) {
      expect(result.quote?.lines[0]?.issues).toEqual(["Blush Whisper is no longer available."]);
    }
  });

  it("rejects an unknown time slot", async () => {
    const result = await placeOrder(collectionCheckout({ slotId: "slot_999" }));
    expect(result).toMatchObject({ ok: false, fieldErrors: { slotId: expect.any(String) } });
  });

  it("rejects a collection time for a delivery order", async () => {
    const result = await placeOrder(deliveryCheckout({ slotId: COLLECTION_10AM }));
    expect(result.ok).toBe(false);
  });

  it("rejects a date in the past", async () => {
    const result = await placeOrder(collectionCheckout({ date: "2027-01-12" }));
    expect(result).toMatchObject({ ok: false, message: "This date has passed." });
  });

  it("rejects a date beyond the advance-booking limit", async () => {
    const result = await placeOrder(collectionCheckout({ date: "2028-01-12" }));
    expect(result).toMatchObject({ ok: false, message: "This date is too far ahead to book." });
  });

  it("rejects a same-day collection time the florist cannot be ready for", async () => {
    // 09:00 now + 4 hours of preparation: 10:00 is too soon, 15:00 is fine.
    const tooSoon = await placeOrder(collectionCheckout({ date: TODAY, slotId: COLLECTION_10AM }));
    expect(tooSoon).toMatchObject({
      ok: false,
      message: "Not enough time to prepare your flowers.",
    });
    const fine = await placeOrder(collectionCheckout({ date: TODAY, slotId: COLLECTION_3PM }));
    expect(fine.ok).toBe(true);
  });

  it("rejects same-day delivery to an area that does not offer it", async () => {
    const result = await placeOrder(
      deliveryCheckout({ zoneSlug: "juba", date: TODAY, slotId: DELIVERY_AFTERNOON }),
    );
    expect(result).toMatchObject({
      ok: false,
      message: "Same-day delivery is not offered to this area.",
    });
  });

  it("rejects a slot that is fully booked, counting orders still awaiting payment", async () => {
    const date = "2027-01-21";
    await db()
      .update(s.deliverySlots)
      .set({ capacity: 2 })
      .where(eq(s.deliverySlots.id, "slot_11"));
    const petite = () =>
      collectionCheckout({
        date,
        slotId: "slot_11",
        lines: [specLine({ variantId: "var_pure-affection_petite", extras: [], card: null })],
      });
    expect((await placeOrder(petite())).ok).toBe(true);
    expect((await placeOrder(petite())).ok).toBe(true);
    expect(await placeOrder(petite())).toMatchObject({ ok: false, message: "Fully booked." });
  });

  it("rejects a blacked-out date", async () => {
    await db()
      .insert(s.blackoutDates)
      .values({ date: "2027-01-22", scope: "all", reason: "Stocktake" });
    const result = await placeOrder(collectionCheckout({ date: "2027-01-22" }));
    expect(result).toMatchObject({ ok: false, message: "Stocktake" });
  });
});

describe("stock at checkout", () => {
  beforeAll(async () => {
    // Exactly enough ivory roses for one Classic (3 stems).
    await setStock(db(), "ROSE-IVORY", { onHand: 3 });
  });

  it("rejects a bag that needs more stock than is free, and reserves nothing", async () => {
    const before = await orderCount();
    const result = await placeOrder(
      collectionCheckout({ lines: [specLine({ quantity: 2, extras: [], card: null })] }),
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.quote?.lines[0]?.issues).toEqual([
      "Pure Affection (Classic) is out of stock in the quantity requested.",
    ]);
    expect(await orderCount()).toBe(before);
    expect((await stock(db(), "ROSE-IVORY")).reserved).toBe(0);
  });

  it("counts stock across every line of the bag, not line by line", async () => {
    const one = specLine({ id: "a", extras: [], card: null });
    const another = specLine({ id: "b", extras: [], card: null });
    const quote = await quoteCart({ lines: [one, another] }, undefined, NOW);
    expect(quote.lines[0]?.issues).toEqual([]);
    expect(quote.lines[1]?.issues).toHaveLength(1);
    expect(quote.valid).toBe(false);
  });

  it("sells the last bouquet once, then refuses the next customer", async () => {
    const bag = () => collectionCheckout({ lines: [specLine({ extras: [], card: null })] });
    expect((await placeOrder(bag())).ok).toBe(true);
    expect(await stock(db(), "ROSE-IVORY")).toMatchObject({ onHand: 3, reserved: 3 });
    const second = await placeOrder(bag());
    expect(second.ok).toBe(false);
    expect((await stock(db(), "ROSE-IVORY")).reserved).toBe(3);
  });

  it("rejects an extra that is out of stock", async () => {
    await setStock(db(), "CHOC", { onHand: 0 });
    const quote = await quoteCart(
      {
        lines: [
          specLine({
            variantId: "var_pure-affection_petite",
            productSlug: "blush-whisper",
            extras: [{ slug: "chocolates", quantity: 1 }],
            card: null,
          }),
        ],
      },
      undefined,
      NOW,
    );
    expect(quote.lines[0]?.issues).toContain("Chocolates is out of stock.");
  });
});
