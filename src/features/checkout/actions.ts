"use server";

import { sweepExpiredOrders } from "@/features/orders/services/transitions";

import { redirect } from "next/navigation";
import {
  findAuthorisedOrder,
  findOrderByToken,
  rememberOrderToken,
} from "@/features/orders/services/access";
import { PaymentError, startPayment } from "@/features/payments/services/payments";
import { upcomingDays, type DayAvailability } from "@/features/scheduling/domain";
import { loadSchedulingContext } from "@/features/scheduling/service";
import { getSession } from "@/lib/auth/session";
import { placeOrder, type PlaceOrderResult } from "./place-order";
import { quoteCart, type Quote } from "./quote";
import { quoteInputSchema, type CheckoutInput, type QuoteInput } from "./schema";

export async function quoteAction(input: QuoteInput): Promise<Quote | null> {
  const parsed = quoteInputSchema.safeParse(input);
  if (!parsed.success) return null;
  return quoteCart(parsed.data);
}

/** Bookable days and times for the bag as it stands (lead time and zone rules applied). */
export async function scheduleAction(input: QuoteInput): Promise<DayAvailability[]> {
  await sweepExpiredOrders();
  const parsed = quoteInputSchema.safeParse(input);
  if (!parsed.success) return [];
  const quote = await quoteCart(parsed.data);
  const ctx = await loadSchedulingContext({ zoneSameDay: quote.zone?.sameDay });
  return upcomingDays(ctx, quote.fulfilment, quote.leadHours, 21);
}

export async function placeOrderAction(
  input: CheckoutInput,
): Promise<Exclude<PlaceOrderResult, { ok: true }> | { ok: true; reference: string }> {
  await sweepExpiredOrders();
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
  await sweepExpiredOrders();
  const order =
    "token" in ref
      ? await findOrderByToken(ref.token)
      : (await findAuthorisedOrder(ref.reference))?.order;
  if (!order) return { ok: false, message: "We could not find that order." };
  // Paying from a private link: remember the link on this device so the return journey can show the order.
  if ("token" in ref) await rememberOrderToken(order.reference, ref.token);
  let url: string;
  try {
    url = (await startPayment(order.id, amount)).redirectUrl;
  } catch (err) {
    if (err instanceof PaymentError) return { ok: false, message: err.message };
    throw err;
  }
  redirect(url);
}
