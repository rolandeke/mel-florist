import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { schema as s } from "@/db/client";
import { placeOrder } from "@/features/checkout/place-order";
import {
  OutOfStockError,
  commitStock,
  expiredReservationOrderIds,
  fulfilStock,
  hasLiveReservation,
  releaseStock,
  reserveStock,
} from "@/features/inventory/service";
import { NOW, installTestDatabase } from "./helpers/db";
import { collectionCheckout, reservations, setStock, specLine, stock } from "./helpers/orders";

const { db } = installTestDatabase();

// Two seeded orders stand in as the competing customers.
const ORDER_A = "order_mf-1024";
const ORDER_B = "order_mf-1001";
const EXPIRES = new Date(NOW.getTime() + 30 * 60_000);
const SKU = "ROSE-LAV";

const reserve = (orderId: string, needs: Record<string, number>, expiresAt = EXPIRES) =>
  db().transaction((tx) => reserveStock(tx, orderId, needs, expiresAt));
const run = <T>(work: Parameters<ReturnType<typeof db>["transaction"]>[0]) =>
  db().transaction(work) as Promise<T>;
const mine = async (orderId: string) =>
  (await reservations(db(), orderId)).filter((r) => r.sku === SKU);

// Start every test from an empty order book: no holds, nothing allocated, five lavender roses.
beforeEach(async () => {
  await db().delete(s.inventoryReservations);
  await db().delete(s.inventoryMovements);
  await db().update(s.inventoryItems).set({ reserved: 0, committed: 0, available: true });
  await setStock(db(), SKU, { onHand: 5 });
});

describe("two customers competing for the last stock", () => {
  it("lets exactly one of two simultaneous reservations succeed", async () => {
    const results = await Promise.allSettled([
      reserve(ORDER_A, { [SKU]: 5 }),
      reserve(ORDER_B, { [SKU]: 5 }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    const failure = results.find((r) => r.status === "rejected");
    expect(failure?.reason).toBeInstanceOf(OutOfStockError);
    expect((failure?.reason as Error).message).toBe(
      "Lavender roses are no longer available in the quantity requested.",
    );
    expect(await stock(db(), SKU)).toEqual({ onHand: 5, reserved: 5, committed: 0 });
    const held = [...(await mine(ORDER_A)), ...(await mine(ORDER_B))];
    expect(held).toEqual([{ sku: SKU, quantity: 5, status: "active" }]);
  });

  it("never oversells however many customers arrive at once", async () => {
    // Five stems, eight customers wanting two each: only two can be served.
    const results = await Promise.allSettled(
      Array.from({ length: 8 }, (_, i) => reserve(i % 2 ? ORDER_A : ORDER_B, { [SKU]: 2 })),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(2);
    expect(await stock(db(), SKU)).toEqual({ onHand: 5, reserved: 4, committed: 0 });
  });

  it("lets both succeed when there is enough for both", async () => {
    const results = await Promise.allSettled([
      reserve(ORDER_A, { [SKU]: 2 }),
      reserve(ORDER_B, { [SKU]: 3 }),
    ]);
    expect(results.every((r) => r.status === "fulfilled")).toBe(true);
    expect((await stock(db(), SKU)).reserved).toBe(5);
  });

  it("places exactly one of two simultaneous orders for the last bouquet", async () => {
    // Enough ivory roses for a single Classic (3 stems).
    await setStock(db(), "ROSE-IVORY", { onHand: 3 });
    await db()
      .update(s.inventoryItems)
      .set({ onHand: 1000 })
      .where(eq(s.inventoryItems.sku, "ROSE-RED"));
    const bag = () => collectionCheckout({ lines: [specLine({ extras: [], card: null })] });
    const results = await Promise.all([placeOrder(bag()), placeOrder(bag())]);
    expect(results.map((r) => r.ok).sort()).toEqual([false, true]);
    expect(await stock(db(), "ROSE-IVORY")).toEqual({ onHand: 3, reserved: 3, committed: 0 });
  });

  it("rolls back the whole reservation when one item in the bag is short", async () => {
    await setStock(db(), "ROSE-YEL", { onHand: 10 });
    await expect(reserve(ORDER_A, { "ROSE-YEL": 4, [SKU]: 6 })).rejects.toBeInstanceOf(
      OutOfStockError,
    );
    expect((await stock(db(), "ROSE-YEL")).reserved).toBe(0);
    expect((await stock(db(), SKU)).reserved).toBe(0);
  });
});

describe("reserving", () => {
  it("counts stock already reserved or committed as unavailable", async () => {
    await setStock(db(), SKU, { onHand: 5, reserved: 2, committed: 2 });
    await expect(reserve(ORDER_A, { [SKU]: 2 })).rejects.toBeInstanceOf(OutOfStockError);
    await expect(reserve(ORDER_A, { [SKU]: 1 })).resolves.toBeUndefined();
  });

  it("refuses an item that has been switched off, even with stock on the shelf", async () => {
    await db()
      .update(s.inventoryItems)
      .set({ available: false })
      .where(eq(s.inventoryItems.sku, SKU));
    await expect(reserve(ORDER_A, { [SKU]: 1 })).rejects.toBeInstanceOf(OutOfStockError);
  });

  it("does not count untracked items such as ribbon", async () => {
    const before = await stock(db(), "RIBBON");
    await reserve(ORDER_A, { RIBBON: 5000 });
    expect(await stock(db(), "RIBBON")).toEqual(before);
  });

  it("does nothing for an empty bag or a zero quantity", async () => {
    await reserve(ORDER_A, {});
    await reserve(ORDER_A, { [SKU]: 0 });
    expect((await stock(db(), SKU)).reserved).toBe(0);
    expect(await mine(ORDER_A)).toEqual([]);
  });
});

describe("the life of a reservation", () => {
  it("commit turns a hold into a firm allocation without changing what is on the shelf", async () => {
    await reserve(ORDER_A, { [SKU]: 3 });
    await run((tx) => commitStock(tx, ORDER_A));
    expect(await stock(db(), SKU)).toEqual({ onHand: 5, reserved: 0, committed: 3 });
    expect(await mine(ORDER_A)).toEqual([{ sku: SKU, quantity: 3, status: "committed" }]);
  });

  it("commit is safe to repeat", async () => {
    await reserve(ORDER_A, { [SKU]: 3 });
    await run((tx) => commitStock(tx, ORDER_A));
    await run((tx) => commitStock(tx, ORDER_A));
    expect(await stock(db(), SKU)).toEqual({ onHand: 5, reserved: 0, committed: 3 });
  });

  it("release returns a hold to available stock", async () => {
    await reserve(ORDER_A, { [SKU]: 3 });
    await run((tx) => releaseStock(tx, ORDER_A));
    expect(await stock(db(), SKU)).toEqual({ onHand: 5, reserved: 0, committed: 0 });
    expect(await mine(ORDER_A)).toEqual([{ sku: SKU, quantity: 3, status: "released" }]);
  });

  it("release returns a firm allocation to available stock", async () => {
    await reserve(ORDER_A, { [SKU]: 3 });
    await run((tx) => commitStock(tx, ORDER_A));
    await run((tx) => releaseStock(tx, ORDER_A));
    expect(await stock(db(), SKU)).toEqual({ onHand: 5, reserved: 0, committed: 0 });
  });

  it("release is safe to repeat and frees the stock for the next customer", async () => {
    await reserve(ORDER_A, { [SKU]: 5 });
    await run((tx) => releaseStock(tx, ORDER_A));
    await run((tx) => releaseStock(tx, ORDER_A));
    expect((await stock(db(), SKU)).reserved).toBe(0);
    await expect(reserve(ORDER_B, { [SKU]: 5 })).resolves.toBeUndefined();
  });

  it("fulfil takes committed stock off the shelf and logs the movement", async () => {
    await reserve(ORDER_A, { [SKU]: 3 });
    await run((tx) => commitStock(tx, ORDER_A));
    await run((tx) => fulfilStock(tx, ORDER_A, "Demo Florist"));
    expect(await stock(db(), SKU)).toEqual({ onHand: 2, reserved: 0, committed: 0 });
    expect(await mine(ORDER_A)).toEqual([{ sku: SKU, quantity: 3, status: "fulfilled" }]);
    const [item] = await db().select().from(s.inventoryItems).where(eq(s.inventoryItems.sku, SKU));
    const moves = await db()
      .select()
      .from(s.inventoryMovements)
      .where(eq(s.inventoryMovements.itemId, item!.id));
    expect(moves).toEqual([
      expect.objectContaining({
        delta: -3,
        kind: "fulfil",
        orderId: ORDER_A,
        actorName: "Demo Florist",
      }),
    ]);
  });

  it("fulfil ignores a hold that was never paid for", async () => {
    await reserve(ORDER_A, { [SKU]: 3 });
    await run((tx) => fulfilStock(tx, ORDER_A, null));
    expect(await stock(db(), SKU)).toEqual({ onHand: 5, reserved: 3, committed: 0 });
  });

  it("knows whether an order still holds stock", async () => {
    const live = () => run<boolean>((tx) => hasLiveReservation(tx, ORDER_B));
    expect(await live()).toBe(false);
    await reserve(ORDER_B, { [SKU]: 1 });
    expect(await live()).toBe(true);
    await run((tx) => releaseStock(tx, ORDER_B));
    expect(await live()).toBe(false);
  });

  it("lists orders whose holds have run out, but not committed ones", async () => {
    const past = new Date(NOW.getTime() - 60_000);
    await reserve(ORDER_A, { [SKU]: 1 }, past);
    await reserve(ORDER_B, { [SKU]: 1 }, EXPIRES);
    const due = () => run<string[]>((tx) => expiredReservationOrderIds(tx, NOW));
    expect(await due()).toEqual([ORDER_A]);
    await run((tx) => commitStock(tx, ORDER_A));
    expect(await due()).toEqual([]);
  });
});
