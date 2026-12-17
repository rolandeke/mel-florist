import "server-only";
import { and, eq, inArray, lt, sql } from "drizzle-orm";
import { schema as s, type Tx } from "@/db/client";

export class OutOfStockError extends Error {}

/**
 * Stock moves through three buckets:
 *   on hand ─ reserve → reserved (order awaiting payment, expires)
 *            commit  → committed (minimum payment verified)
 *            fulfil  → leaves the shop (on hand and committed both drop)
 *            release → back to available (expired / cancelled / declined)
 * Every statement is a single guarded UPDATE, so two concurrent orders can
 * never take the same stems; the database CHECK is the final backstop.
 */
export async function reserveStock(
  tx: Tx,
  orderId: string,
  needs: Record<string, number>,
  expiresAt: Date,
): Promise<void> {
  const skus = Object.keys(needs);
  if (!skus.length) return;
  const items = await tx.select().from(s.inventoryItems).where(inArray(s.inventoryItems.sku, skus));
  for (const item of items) {
    const quantity = needs[item.sku] ?? 0;
    if (quantity <= 0 || !item.tracked) continue;
    const updated = await tx
      .update(s.inventoryItems)
      .set({ reserved: sql`${s.inventoryItems.reserved} + ${quantity}` })
      .where(
        and(
          eq(s.inventoryItems.id, item.id),
          eq(s.inventoryItems.available, true),
          sql`${s.inventoryItems.onHand} - ${s.inventoryItems.reserved} - ${s.inventoryItems.committed} >= ${quantity}`,
        ),
      )
      .returning({ id: s.inventoryItems.id });
    if (!updated.length)
      throw new OutOfStockError(`${item.name} are no longer available in the quantity requested.`);
    await tx
      .insert(s.inventoryReservations)
      .values({ orderId, itemId: item.id, quantity, status: "active", expiresAt });
  }
}

/** Minimum payment verified: the hold becomes a firm allocation. */
export async function commitStock(tx: Tx, orderId: string): Promise<void> {
  const rows = await tx
    .update(s.inventoryReservations)
    .set({ status: "committed", expiresAt: null })
    .where(
      and(
        eq(s.inventoryReservations.orderId, orderId),
        eq(s.inventoryReservations.status, "active"),
      ),
    )
    .returning();
  for (const r of rows) {
    await tx
      .update(s.inventoryItems)
      .set({
        reserved: sql`${s.inventoryItems.reserved} - ${r.quantity}`,
        committed: sql`${s.inventoryItems.committed} + ${r.quantity}`,
      })
      .where(eq(s.inventoryItems.id, r.itemId));
  }
}

/** Order expired, cancelled or declined: everything it held returns to stock. */
export async function releaseStock(tx: Tx, orderId: string): Promise<void> {
  const rows = await tx
    .select()
    .from(s.inventoryReservations)
    .where(
      and(
        eq(s.inventoryReservations.orderId, orderId),
        inArray(s.inventoryReservations.status, ["active", "committed"]),
      ),
    );
  for (const r of rows) {
    await tx
      .update(s.inventoryItems)
      .set(
        r.status === "active"
          ? { reserved: sql`${s.inventoryItems.reserved} - ${r.quantity}` }
          : { committed: sql`${s.inventoryItems.committed} - ${r.quantity}` },
      )
      .where(eq(s.inventoryItems.id, r.itemId));
    await tx
      .update(s.inventoryReservations)
      .set({ status: "released" })
      .where(eq(s.inventoryReservations.id, r.id));
  }
}

/** Order handed over: stock physically leaves. */
export async function fulfilStock(
  tx: Tx,
  orderId: string,
  actorName: string | null,
): Promise<void> {
  const rows = await tx
    .select()
    .from(s.inventoryReservations)
    .where(
      and(
        eq(s.inventoryReservations.orderId, orderId),
        eq(s.inventoryReservations.status, "committed"),
      ),
    );
  for (const r of rows) {
    await tx
      .update(s.inventoryItems)
      .set({
        onHand: sql`${s.inventoryItems.onHand} - ${r.quantity}`,
        committed: sql`${s.inventoryItems.committed} - ${r.quantity}`,
      })
      .where(eq(s.inventoryItems.id, r.itemId));
    await tx
      .update(s.inventoryReservations)
      .set({ status: "fulfilled" })
      .where(eq(s.inventoryReservations.id, r.id));
    await tx
      .insert(s.inventoryMovements)
      .values({ itemId: r.itemId, delta: -r.quantity, kind: "fulfil", orderId, actorName });
  }
}

/** Does the order still hold (or can it re-take) its stock? Used when reinstating an expired order. */
export async function hasLiveReservation(tx: Tx, orderId: string): Promise<boolean> {
  const rows = await tx
    .select({ id: s.inventoryReservations.id })
    .from(s.inventoryReservations)
    .where(
      and(
        eq(s.inventoryReservations.orderId, orderId),
        inArray(s.inventoryReservations.status, ["active", "committed"]),
      ),
    )
    .limit(1);
  return rows.length > 0;
}

export async function expiredReservationOrderIds(tx: Tx, now: Date): Promise<string[]> {
  const rows = await tx
    .selectDistinct({ orderId: s.inventoryReservations.orderId })
    .from(s.inventoryReservations)
    .where(
      and(eq(s.inventoryReservations.status, "active"), lt(s.inventoryReservations.expiresAt, now)),
    );
  return rows.map((r) => r.orderId);
}
