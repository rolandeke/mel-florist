import "server-only";
import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db/client";

export const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1, "Choose a rating.").max(5),
  body: z.string().trim().min(10, "Tell us a little more (at least 10 characters).").max(600),
  displayName: z.string().trim().min(2, "Enter the name to show.").max(40),
});

export async function getApprovedReviews(limit = 24) {
  const db = await getDb();
  return db
    .select()
    .from(s.reviews)
    .where(eq(s.reviews.status, "approved"))
    .orderBy(desc(s.reviews.createdAt))
    .limit(limit);
}

/** A review can only be left once, for a completed order the visitor has access to. Reviews are moderated before they appear. */
export async function submitReview(
  order: { id: string; status: string },
  raw: unknown,
): Promise<{ ok: true } | { ok: false; message: string }> {
  if (order.status !== "COMPLETED")
    return { ok: false, message: "Reviews can be left once an order is completed." };
  const parsed = reviewSchema.safeParse(raw);
  if (!parsed.success)
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check your review." };
  const db = await getDb();
  const [existing] = await db
    .select({ id: s.reviews.id })
    .from(s.reviews)
    .where(eq(s.reviews.orderId, order.id))
    .limit(1);
  if (existing)
    return { ok: false, message: "A review has already been submitted for this order." };
  const [item] = await db
    .select()
    .from(s.orderItems)
    .where(eq(s.orderItems.orderId, order.id))
    .limit(1);
  await db
    .insert(s.reviews)
    .values({
      orderId: order.id,
      productId: item?.productId ?? null,
      productName: item?.name ?? null,
      ...parsed.data,
      status: "pending",
      isIllustrative: false,
    });
  return { ok: true };
}
