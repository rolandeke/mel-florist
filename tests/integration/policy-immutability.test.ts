import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { schema as s } from "@/db/client";
import { savePolicyAction } from "@/features/admin/settings-actions";
import { quoteCart } from "@/features/checkout/quote";
import { DEMO_POLICY } from "@/features/deposits/domain/types";
import { transitionOrder } from "@/features/orders/services/transitions";
import { paymentWindow, startPayment } from "@/features/payments/services/payments";
import { getActivePolicy } from "@/features/settings/service";
import { nle } from "@/lib/money";
import { FUTURE_DATE, NOW, installTestDatabase } from "./helpers/db";
import {
  STAFF,
  deliveryCheckout,
  getOrder,
  liftLimits,
  pay,
  place,
  specLine,
  type PlacedOrder,
} from "./helpers/orders";
import { form, signInAs } from "./helpers/session";

vi.mock("next/headers", async () => (await import("./helpers/session")).headersMock);
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));

const { db } = installTestDatabase();

/** The owner's settings form with a 30% default deposit and full payment required on custom bouquets. */
const NEW_POLICY_FORM = {
  defaultDepositPercent: "30",
  customBouquetDepositPercent: "100",
  sameDayDepositPercent: "100",
  paymentExpiryMinutes: "60",
  balanceDueHoursBefore: "2",
  minimumDepositAmount: "",
  refundPolicy: DEMO_POLICY.refundPolicy,
  note: "Lower deposit for the festive season",
  deliveryFeeUpfront: "on",
  allowFullPayment: "on",
  allowCustomAmount: "on",
  balanceReminders: "on",
  balanceRequiredBeforeDispatch: "on",
  allowBalanceAtPickup: "on",
};

const specQuote = () =>
  quoteCart(
    { lines: [specLine()], fulfilment: "delivery", zoneSlug: "wilkinson-road", date: FUTURE_DATE },
    undefined,
    NOW,
  );

describe("changing the payment policy", () => {
  let unpaid: PlacedOrder;
  let paid: PlacedOrder;
  let snapshotBefore: string;

  beforeAll(async () => {
    await liftLimits(db());
    // Two orders placed under version 1: 50% deposit → minimum NLe 400 of NLe 750.
    unpaid = await place(deliveryCheckout());
    paid = await place(deliveryCheckout());
    await pay(db(), paid.orderId, nle(400));
    snapshotBefore = JSON.stringify((await getOrder(db(), unpaid.orderId)).policySnapshot);

    await signInAs("user_owner");
    const result = await savePolicyAction(null, form(NEW_POLICY_FORM));
    expect(result).toMatchObject({ ok: true });
  });

  it("publishes a new active version and keeps the old one on file", async () => {
    const versions = await db().select().from(s.paymentPolicies).orderBy(s.paymentPolicies.version);
    expect(versions.map((v) => [v.version, v.isActive])).toEqual([
      [1, false],
      [2, true],
    ]);
    expect(versions[0]?.config).toEqual(DEMO_POLICY);
    expect(await getActivePolicy()).toMatchObject({
      version: 2,
      config: { defaultDepositPercent: 30, paymentExpiryMinutes: 60 },
    });
  });

  it("records who changed it, with the figures before and after", async () => {
    const [entry] = await db()
      .select()
      .from(s.auditLogs)
      .where(eq(s.auditLogs.action, "policy.updated"));
    expect(entry).toMatchObject({ actorId: "user_owner", actorRole: "owner" });
    expect(entry?.meta).toMatchObject({
      previousVersion: 1,
      version: 2,
      before: { defaultDepositPercent: 50 },
      after: { defaultDepositPercent: 30 },
    });
  });

  it("leaves an existing order's snapshot byte-for-byte unchanged", async () => {
    const order = await getOrder(db(), unpaid.orderId);
    expect(JSON.stringify(order.policySnapshot)).toBe(snapshotBefore);
    expect(order.policySnapshot).toMatchObject({
      policyVersion: 1,
      config: DEMO_POLICY,
      minimumDue: nle(400),
      headlinePercent: 50,
    });
  });

  it("leaves an existing order's minimum payment unchanged", async () => {
    const order = await getOrder(db(), unpaid.orderId);
    expect(order).toMatchObject({ total: nle(750), minimumDue: nle(400) });
    expect(paymentWindow(order)).toMatchObject({ minimum: nle(400), purpose: "initial" });
  });

  it("still refuses the new, lower deposit on an order placed under the old policy", async () => {
    // Under version 2 the minimum would be NLe 260; this order still owes NLe 400.
    await expect(startPayment(unpaid.orderId, nle(260))).rejects.toThrow(
      "A minimum payment of NLe 400 is required to secure this order.",
    );
    await expect(startPayment(unpaid.orderId, nle(400))).resolves.toBeDefined();
  });

  it("does not disturb an order that already met the old minimum", async () => {
    expect(await getOrder(db(), paid.orderId)).toMatchObject({
      status: "AWAITING_CONFIRMATION",
      paymentStatus: "DEPOSIT_PAID",
      minimumDue: nle(400),
      amountPaid: nle(400),
    });
    expect(await transitionOrder(paid.orderId, "CONFIRMED", STAFF)).toEqual({ ok: true });
  });

  it("prices a new quote with the new percentages", async () => {
    const quote = await specQuote();
    // 30% of NLe 700 = NLe 210, plus the NLe 50 delivery fee upfront.
    expect(quote.policyVersion).toBe(2);
    expect(quote.total).toBe(nle(750));
    expect(quote.deposit.minimumDue).toBe(nle(260));
    expect(quote.lines[0]?.depositPercent).toBe(30);
    expect(quote.options[1]).toMatchObject({
      choice: "minimum",
      amount: nle(260),
      remainingAfter: nle(490),
      label: "Pay a 30% deposit",
    });
  });

  it("snapshots the new policy on a new order and uses its longer payment window", async () => {
    const placed = await place(deliveryCheckout());
    const order = await getOrder(db(), placed.orderId);
    expect(order.minimumDue).toBe(nle(260));
    expect(order.policySnapshot).toMatchObject({
      policyVersion: 2,
      minimumDue: nle(260),
      headlinePercent: 30,
      config: { defaultDepositPercent: 30, customBouquetDepositPercent: 100 },
    });
    expect(order.paymentExpiresAt).toEqual(new Date(NOW.getTime() + 60 * 60_000));
    await expect(startPayment(placed.orderId, nle(259))).rejects.toThrow(
      /minimum payment of NLe 260/,
    );
    await pay(db(), placed.orderId, nle(260));
    expect((await getOrder(db(), placed.orderId)).status).toBe("AWAITING_CONFIRMATION");
  });

  it("refuses to publish a version when nothing changed", async () => {
    const result = await savePolicyAction(null, form(NEW_POLICY_FORM));
    expect(result).toEqual({
      ok: false,
      message: "Nothing has changed, so no new version was created.",
    });
    expect(await db().select().from(s.paymentPolicies)).toHaveLength(2);
  });

  it.each([
    ["0", "The default deposit percentage must be at least 1."],
    ["101", "The default deposit percentage must be no more than 100."],
    ["12.5", "The default deposit percentage must be a whole number."],
    ["", "The default deposit percentage must be a whole number."],
  ])("refuses a default deposit of %j", async (value, message) => {
    const result = await savePolicyAction(
      null,
      form({ ...NEW_POLICY_FORM, defaultDepositPercent: value }),
    );
    expect(result).toEqual({ ok: false, message });
    expect((await getActivePolicy()).version).toBe(2);
  });
});
