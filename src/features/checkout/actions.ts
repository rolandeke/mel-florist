"use server";

import { redirect } from "next/navigation";
import {
  findAuthorisedOrder,
  findOrderByToken,
  rememberOrderToken,
} from "@/features/orders/services/access";
import { PaymentError, startPayment } from "@/features/payments/services/payments";
import { getSession } from "@/lib/auth/session";
import { placeOrder, type PlaceOrderResult } from "./place-order";
import { quoteCart, type Quote } from "./quote";
import { quoteInputSchema, type CheckoutInput, type QuoteInput } from "./schema";

export async function quoteAction(input: QuoteInput): Promise<Quote | null> {
  const parsed = quoteInputSchema.safeParse(input);
  if (!parsed.success) return null;
  return quoteCart(parsed.data);
}

export async function placeOrderAction(
  input: CheckoutInput,
): Promise<Exclude<PlaceOrderResult, { ok: true }> | { ok: true; reference: string }> {
  const session = await getSession();
  const result = await placeOrder(input, {
    userId: session?.role === "customer" ? session.userId : null,
  });
  if (!result.ok) return result;
  await rememberOrderToken(result.reference, result.token);
  return { ok: true, reference: result.reference };
}

/** Starts a payment for an order the visitor is authorised to see. Amount is validated server-side. */
export async function startPaymentAction(
  ref: { reference: string } | { token: string },
  amount: number,
): Promise<{ ok: false; message: string }> {
  const order =
    "token" in ref
      ? await findOrderByToken(ref.token)
      : (await findAuthorisedOrder(ref.reference))?.order;
  if (!order) return { ok: false, message: "We could not find that order." };
  let url: string;
  try {
    url = (await startPayment(order.id, amount)).redirectUrl;
  } catch (err) {
    if (err instanceof PaymentError) return { ok: false, message: err.message };
    throw err;
  }
  redirect(url);
}
