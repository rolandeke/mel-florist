import "server-only";
import { and, eq, gt, isNull, lt, lte, or, sql } from "drizzle-orm";
import { schema as s, type Tx } from "@/db/client";

/**
 * Promotion redemptions. A code is claimed in the same transaction that places
 * the order, with the limit checked by the database itself, so two customers
 * can never both take the last redemption. A claim is given back when the order
 * is cancelled, declined or expires, and taken again if an expired order is
 * reinstated (the order keeps the discount it was placed with).
 */

/** Claims one redemption of an active, in-date code that has uses left. False when it cannot be used. */
export async function claimPromotion(tx: Tx, code: string, now: Date): Promise<boolean> {
  const p = s.promotions;
  const rows = await tx
    .update(p)
    .set({ usedCount: sql`${p.usedCount} + 1` })
    .where(
      and(
        eq(p.code, code),
        eq(p.active, true),
        or(isNull(p.startsAt), lte(p.startsAt, now)),
        or(isNull(p.endsAt), gt(p.endsAt, now)),
        or(isNull(p.usageLimit), lt(p.usedCount, p.usageLimit)),
      ),
    )
    .returning({ id: p.id });
  return rows.length > 0;
}

/** Gives back one redemption, never below zero. */
export async function releasePromotion(tx: Tx, code: string): Promise<void> {
  const p = s.promotions;
  await tx
    .update(p)
    .set({ usedCount: sql`${p.usedCount} - 1` })
    .where(and(eq(p.code, code), gt(p.usedCount, 0)));
}

/** Takes a redemption back for a reinstated order, which honours its discount even past the limit. */
export async function retakePromotion(tx: Tx, code: string): Promise<void> {
  const p = s.promotions;
  await tx
    .update(p)
    .set({ usedCount: sql`${p.usedCount} + 1` })
    .where(eq(p.code, code));
}
