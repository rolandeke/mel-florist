import { eq } from "drizzle-orm";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { schema as s } from "@/db/client";
import { demoAccessToken } from "@/db/seeds";
import {
  recordOfflinePaymentAction,
  requestRefundAction,
  transitionOrderAction,
} from "@/features/admin/ops-actions";
import { savePolicyAction } from "@/features/admin/settings-actions";
import { trackLookupAction } from "@/features/orders/actions";
import {
  findAuthorisedOrder,
  findOrderByToken,
  rememberOrderToken,
} from "@/features/orders/services/access";
import { PERMISSIONS, can, isStaffRole, type Permission } from "@/lib/auth/permissions";
import { getSession, requirePermission } from "@/lib/auth/session";
import { nle } from "@/lib/money";
import { generateAccessToken, hashToken } from "@/lib/security/tokens";
import { NOW, installTestDatabase } from "./helpers/db";
import { collectionCheckout, getOrder, ledger, liftLimits, pay, place } from "./helpers/orders";
import { cookieJar, form, signInAs, signOut } from "./helpers/session";

vi.mock("next/headers", async () => (await import("./helpers/session")).headersMock);
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));

const { db } = installTestDatabase();

beforeAll(async () => {
  await liftLimits(db());
  await db().insert(s.users).values({
    id: "user_admin",
    email: "admin@demo.melsflorist.test",
    name: "Demo Admin",
    role: "admin",
    passwordHash: "scrypt$00$00",
  });
});
afterEach(() => {
  signOut();
  vi.setSystemTime(NOW);
});

describe("role permissions", () => {
  const SENSITIVE: Permission[] = [
    "payments.record_offline",
    "refunds.manage",
    "settings.manage",
    "settings.payments",
    "orders.cancel",
    "catalogue.manage",
    "promotions.manage",
    "audit.view",
    "demo.control",
  ];

  it("gives the owner every permission", () => {
    for (const p of PERMISSIONS) expect(can("owner", p)).toBe(true);
  });

  it("gives an admin everything except the payment policy", () => {
    expect(can("admin", "settings.payments")).toBe(false);
    for (const p of PERMISSIONS.filter((x) => x !== "settings.payments")) {
      expect(can("admin", p)).toBe(true);
    }
  });

  it.each(SENSITIVE)("does not give staff %s", (permission) => {
    expect(can("staff", permission)).toBe(false);
  });

  it("lets staff do the day-to-day order work", () => {
    for (const p of [
      "orders.view",
      "orders.update",
      "payments.view",
      "inventory.manage",
    ] as const) {
      expect(can("staff", p)).toBe(true);
    }
  });

  it("gives customers and anonymous visitors nothing", () => {
    for (const p of PERMISSIONS) {
      expect(can("customer", p)).toBe(false);
      expect(can(null, p)).toBe(false);
      expect(can(undefined, p)).toBe(false);
    }
  });

  it("recognises who counts as staff", () => {
    expect(["owner", "admin", "staff"].every((r) => isStaffRole(r as "owner"))).toBe(true);
    expect(isStaffRole("customer")).toBe(false);
    expect(isStaffRole(null)).toBe(false);
  });
});

describe("sessions", () => {
  it("has no session without a cookie", async () => {
    expect(await getSession()).toBeNull();
    await expect(requirePermission("dashboard.view")).rejects.toThrow("Please sign in.");
  });

  it("reads the role from the database, not from the cookie", async () => {
    await signInAs("user_staff");
    expect(await getSession()).toMatchObject({ userId: "user_staff", role: "staff" });
  });

  it("rejects a forged or tampered cookie", async () => {
    cookieJar.set("mels_session", "eyJhbGciOiJub25lIn0.eyJzdWIiOiJ1c2VyX293bmVyIn0.");
    expect(await getSession()).toBeNull();
    await signInAs("user_owner");
    cookieJar.set("mels_session", `${cookieJar.get("mels_session")}x`);
    expect(await getSession()).toBeNull();
  });

  it("rejects a session for a deactivated or deleted user at once", async () => {
    await signInAs("user_admin");
    await db().update(s.users).set({ active: false }).where(eq(s.users.id, "user_admin"));
    expect(await getSession()).toBeNull();
    await db().update(s.users).set({ active: true }).where(eq(s.users.id, "user_admin"));
    await signInAs("user_nobody");
    expect(await getSession()).toBeNull();
  });

  it("rejects an expired session", async () => {
    await signInAs("user_owner");
    vi.setSystemTime(new Date(NOW.getTime() + 2 * 3_600_000));
    expect(await getSession()).toBeNull();
  });
});

describe("admin actions enforce permissions on the server", () => {
  const offline = (orderId: string) =>
    recordOfflinePaymentAction(
      null,
      form({ orderId, amount: "350", method: "offline_cash", reason: "Cash at the counter" }),
    );
  const refund = (orderId: string) =>
    requestRefundAction(null, form({ orderId, amount: "100", reason: "Goodwill refund" }));
  const policy = () =>
    savePolicyAction(
      null,
      form({
        defaultDepositPercent: "10",
        customBouquetDepositPercent: "10",
        sameDayDepositPercent: "10",
        paymentExpiryMinutes: "30",
        balanceDueHoursBefore: "2",
        refundPolicy: "Refunds are reviewed by the shop within two working days.",
        note: "",
      }),
    );
  const DENIED = { ok: false, message: "You do not have permission to do that." };
  const SIGN_IN = { ok: false, message: "Please sign in." };
  const policyVersions = async () => (await db().select().from(s.paymentPolicies)).length;

  it("an anonymous visitor cannot record a payment, open a refund or change the policy", async () => {
    const { orderId } = await place(collectionCheckout());
    expect(await offline(orderId)).toEqual(SIGN_IN);
    expect(await refund(orderId)).toEqual(SIGN_IN);
    expect(await policy()).toEqual(SIGN_IN);
    expect((await getOrder(db(), orderId)).amountPaid).toBe(0);
    expect(await policyVersions()).toBe(1);
  });

  it("a customer cannot use any of them", async () => {
    const { orderId } = await place(collectionCheckout());
    await signInAs("user_customer");
    expect(await offline(orderId)).toEqual(DENIED);
    expect(await refund(orderId)).toEqual(DENIED);
    expect(await policy()).toEqual(DENIED);
    expect(await transitionOrderAction(null, form({ orderId, to: "CONFIRMED" }))).toEqual(DENIED);
  });

  it("staff cannot record an offline payment", async () => {
    const { orderId } = await place(collectionCheckout());
    await signInAs("user_staff");
    expect(await offline(orderId)).toEqual(DENIED);
    expect(await getOrder(db(), orderId)).toMatchObject({
      amountPaid: 0,
      status: "AWAITING_PAYMENT",
    });
    expect(await ledger(db(), orderId)).toEqual([]);
  });

  it("staff cannot open a refund", async () => {
    const { orderId } = await place(collectionCheckout());
    await pay(db(), orderId, nle(350));
    await signInAs("user_staff");
    expect(await refund(orderId)).toEqual(DENIED);
    expect(await db().select().from(s.refunds).where(eq(s.refunds.orderId, orderId))).toEqual([]);
  });

  it("staff cannot change the payment policy or cancel an order", async () => {
    const { orderId } = await place(collectionCheckout());
    await signInAs("user_staff");
    expect(await policy()).toEqual(DENIED);
    expect(await policyVersions()).toBe(1);
    expect(
      await transitionOrderAction(
        null,
        form({ orderId, to: "CANCELLED", reason: "No longer needed" }),
      ),
    ).toEqual(DENIED);
    expect((await getOrder(db(), orderId)).status).toBe("AWAITING_PAYMENT");
  });

  it("staff can still update an order, but the deposit rule holds", async () => {
    const { orderId } = await place(collectionCheckout());
    await signInAs("user_staff");
    const unpaid = await transitionOrderAction(null, form({ orderId, to: "CONFIRMED" }));
    expect(unpaid.ok).toBe(false);
    await pay(db(), orderId, nle(350));
    expect(await transitionOrderAction(null, form({ orderId, to: "CONFIRMED" }))).toEqual({
      ok: true,
      message: "Order updated: confirmed.",
    });
  });

  it("an admin can record an offline payment but cannot change the payment policy", async () => {
    const { orderId } = await place(collectionCheckout());
    await signInAs("user_admin");
    expect(await offline(orderId)).toEqual({
      ok: true,
      message: "Offline payment of NLe 350 recorded.",
    });
    expect(await ledger(db(), orderId)).toEqual([
      { type: "payment", method: "offline_cash", amount: nle(350) },
    ]);
    expect(await policy()).toEqual(DENIED);
    expect(await policyVersions()).toBe(1);
  });

  it("the offline payment form insists on a reason even for the owner", async () => {
    const { orderId } = await place(collectionCheckout());
    await signInAs("user_owner");
    const result = await recordOfflinePaymentAction(
      null,
      form({ orderId, amount: "350", method: "offline_cash", reason: "" }),
    );
    expect(result).toEqual({
      ok: false,
      message: "Please enter a reason for recording this payment.",
    });
    expect((await getOrder(db(), orderId)).amountPaid).toBe(0);
  });

  it("the owner can change the payment policy", async () => {
    await signInAs("user_owner");
    expect(await policy()).toMatchObject({ ok: true });
    expect(await policyVersions()).toBe(2);
  });
});

describe("guest tracking tokens", () => {
  it("opens the order for the token issued at checkout", async () => {
    const placed = await place(collectionCheckout());
    const order = await findOrderByToken(placed.token);
    expect(order?.id).toBe(placed.orderId);
  });

  it("opens nothing for a well-formed token that was never issued", async () => {
    await place(collectionCheckout());
    expect(await findOrderByToken(generateAccessToken())).toBeNull();
  });

  it("opens nothing for the order reference, the order id or the stored hash", async () => {
    const placed = await place(collectionCheckout());
    const order = await getOrder(db(), placed.orderId);
    expect(await findOrderByToken(placed.reference)).toBeNull();
    expect(await findOrderByToken(placed.orderId)).toBeNull();
    expect(await findOrderByToken(order.accessTokenHash)).toBeNull();
    expect(await findOrderByToken(hashToken(placed.reference))).toBeNull();
  });

  it.each([
    "",
    "short",
    "has spaces in the middle of it ok",
    "x".repeat(101),
    "' OR 1=1 --________________",
  ])("rejects the malformed token %j without a lookup", async (token) => {
    expect(await findOrderByToken(token)).toBeNull();
  });

  it("opens nothing once the token is revoked", async () => {
    const placed = await place(collectionCheckout());
    await db()
      .update(s.orders)
      .set({ accessTokenRevoked: true })
      .where(eq(s.orders.id, placed.orderId));
    expect(await findOrderByToken(placed.token)).toBeNull();
  });

  it("opens nothing once the token has expired", async () => {
    const placed = await place(collectionCheckout());
    vi.setSystemTime(new Date(NOW.getTime() + 89 * 86_400_000));
    expect((await findOrderByToken(placed.token))?.id).toBe(placed.orderId);
    vi.setSystemTime(new Date(NOW.getTime() + 91 * 86_400_000));
    expect(await findOrderByToken(placed.token)).toBeNull();
  });

  it("one order's token never opens another order", async () => {
    const a = await place(collectionCheckout());
    const b = await place(collectionCheckout());
    expect((await findOrderByToken(a.token))?.id).toBe(a.orderId);
    expect((await findOrderByToken(b.token))?.id).toBe(b.orderId);
  });

  it("the tracking form refuses an order number on its own", async () => {
    const result = await trackLookupAction(null, form({ code: "MF-1024" }));
    expect(result.message).toContain("an order number alone cannot open an order");
  });

  it("the tracking form accepts a whole tracking link", async () => {
    const token = demoAccessToken("MF-1024");
    await expect(
      trackLookupAction(null, form({ code: `https://example.test/track-order/${token}` })),
    ).rejects.toThrow(`redirect:/track-order/${token}`);
  });
});

describe("opening an order by its reference", () => {
  // MF-1024 belongs to the seeded demo customer (cust_1 / user_customer).
  it("gives an anonymous visitor nothing", async () => {
    expect(await findAuthorisedOrder("MF-1024")).toBeNull();
  });

  it("gives nothing for a malformed or unknown reference", async () => {
    await signInAs("user_owner");
    expect(await findAuthorisedOrder("1024")).toBeNull();
    expect(await findAuthorisedOrder("MF-1024; drop table orders")).toBeNull();
    expect(await findAuthorisedOrder("MF-99999")).toBeNull();
  });

  it("lets the customer who owns it see it", async () => {
    await signInAs("user_customer");
    const found = await findAuthorisedOrder("mf-1024");
    expect(found?.order.reference).toBe("MF-1024");
    expect(found?.token).toBeNull();
  });

  it("does not let a customer see somebody else's order", async () => {
    const [other] = await db()
      .select()
      .from(s.orders)
      .where(eq(s.orders.customerId, "cust_2"))
      .limit(1);
    expect(other).toBeDefined();
    await signInAs("user_customer");
    expect(await findAuthorisedOrder(other!.reference)).toBeNull();
  });

  it("lets staff see any order", async () => {
    await signInAs("user_staff");
    expect((await findAuthorisedOrder("MF-1024"))?.order.reference).toBe("MF-1024");
  });

  it("lets the device that placed the order see it through its remembered token", async () => {
    const placed = await place(collectionCheckout());
    await rememberOrderToken(placed.reference, placed.token);
    const found = await findAuthorisedOrder(placed.reference);
    expect(found).toMatchObject({ token: placed.token, order: { id: placed.orderId } });
  });

  it("ignores a remembered token that is wrong, revoked or expired", async () => {
    const placed = await place(collectionCheckout());
    await rememberOrderToken(placed.reference, generateAccessToken());
    expect(await findAuthorisedOrder(placed.reference)).toBeNull();

    await rememberOrderToken(placed.reference, placed.token);
    await db()
      .update(s.orders)
      .set({ accessTokenRevoked: true })
      .where(eq(s.orders.id, placed.orderId));
    expect(await findAuthorisedOrder(placed.reference)).toBeNull();

    await db()
      .update(s.orders)
      .set({ accessTokenRevoked: false })
      .where(eq(s.orders.id, placed.orderId));
    vi.setSystemTime(new Date(NOW.getTime() + 91 * 86_400_000));
    expect(await findAuthorisedOrder(placed.reference)).toBeNull();
  });

  it("does not let one order's remembered token open a different order", async () => {
    const mine = await place(collectionCheckout());
    await rememberOrderToken(mine.reference, mine.token);
    expect(await findAuthorisedOrder("MF-1024")).toBeNull();
  });
});
