"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { findOrderByToken } from "@/features/orders/services/access";
import { submitReview } from "@/features/reviews/service";
import { clientKey, rateLimit } from "@/lib/security/rate-limit";

export interface LookupState {
  message: string;
}

/** Accepts a tracking code or a whole tracking link. An order reference on its own never opens an order. */
export async function trackLookupAction(
  _prev: LookupState | null,
  formData: FormData,
): Promise<LookupState> {
  const limit = rateLimit(`track:${clientKey(await headers())}`, 10, 10 * 60_000);
  if (!limit.ok) return { message: "Too many attempts. Please wait a few minutes and try again." };
  const raw = String(formData.get("code") ?? "").trim();
  const token = raw.match(/([A-Za-z0-9_-]{20,100})\/?$/)?.[1] ?? "";
  const order = token ? await findOrderByToken(token) : null;
  if (!order) {
    return {
      message: /^MF-\d+$/i.test(raw)
        ? "For your privacy an order number alone cannot open an order. Please use the private tracking link we gave you when you ordered."
        : "We could not find an order for that tracking link. Check that you copied all of it.",
    };
  }
  redirect(`/track-order/${token}`);
}

export interface ReviewState {
  ok: boolean;
  message: string;
}

export async function submitReviewAction(
  token: string,
  _prev: ReviewState | null,
  formData: FormData,
): Promise<ReviewState> {
  const limit = rateLimit(`review:${clientKey(await headers())}`, 5, 60 * 60_000);
  if (!limit.ok) return { ok: false, message: "Please try again later." };
  const order = await findOrderByToken(token);
  if (!order) return { ok: false, message: "We could not find that order." };
  const result = await submitReview(order, {
    rating: Number(formData.get("rating")),
    body: String(formData.get("body") ?? ""),
    displayName: String(formData.get("displayName") ?? ""),
  });
  return result.ok
    ? { ok: true, message: "Thank you. Your review will appear once the shop has read it." }
    : result;
}
