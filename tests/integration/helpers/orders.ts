import { and, eq, sql } from "drizzle-orm";
import { schema as s, type Database } from "@/db/client";
import { placeOrder } from "@/features/checkout/place-order";
import type { CartLine, CheckoutInput } from "@/features/checkout/schema";
import type { ActorInfo } from "@/features/orders/services/transitions";
import { handleProviderEvent, startPayment } from "@/features/payments/services/payments";
import type { ProviderEvent } from "@/features/payments/domain/process-event";
import { FUTURE_DATE } from "./db";

/** Seeded slot ids: slot_1–3 are delivery windows, slot_4–11 hourly collection times. */
export const DELIVERY_MORNING = "slot_1";
export const DELIVERY_AFTERNOON = "slot_2";
export const COLLECTION_10AM = "slot_4";
export const COLLECTION_3PM = "slot_9";

export const OWNER = { userId: "user_owner", name: "Mel (demo owner)", role: "owner" };
export const STAFF: ActorInfo = { type: "staff", user: OWNER };
export const SYSTEM: ActorInfo = { type: "system" };
export const CUSTOMER: ActorInfo = { type: "customer" };

/** Pure Affection (Classic) with chocolates and a free message card: NLe 550 + 150 + 0 = NLe 700. */
export const specLine = (over: Partial<Extract<CartLine, { kind: "product" }>> = {}): CartLine => ({
  kind: "product",
  id: "line-1",
  productSlug: "pure-affection",
  variantId: "var_pure-affection_classic",
  quantity: 1,
  extras: [
    { slug: "chocolates", quantity: 1 },
    { slug: "message-card", quantity: 1 },
  ],
  card: { message: "Happy birthday!", recipientName: "Mariama", senderName: "K." },
  ...over,
});

let phoneCounter = 0;
/** Each order gets its own fictional purchaser so tests never share a customer record. */
const nextPhone = () => `+232 00 777 ${String(++phoneCounter).padStart(3, "0")}`;

/**
 * The specification's worked example (§20.3): NLe 700 of merchandise delivered
 * to Wilkinson Road for NLe 50 — total NLe 750, minimum initial payment NLe 400.
 */
export function deliveryCheckout(over: Partial<CheckoutInput> = {}): CheckoutInput {
  return {
    lines: [specLine()],
    fulfilment: "delivery",
    zoneSlug: "wilkinson-road",
    date: FUTURE_DATE,
    slotId: DELIVERY_MORNING,
    purchaser: { name: "Test Purchaser", phone: nextPhone() },
    recipient: {
      name: "Test Recipient",
      phone: "+232 00 888 001",
      address: "12 Example Street, Wilkinson Road",
    },
    preferences: {},
    termsAccepted: true,
    ...over,
  };
}

/** The same bag collected from the shop: total NLe 700, minimum initial payment NLe 350. */
export function collectionCheckout(over: Partial<CheckoutInput> = {}): CheckoutInput {
  return {
    lines: [specLine()],
    fulfilment: "collection",
    date: FUTURE_DATE,
    slotId: COLLECTION_10AM,
    purchaser: { name: "Test Purchaser", phone: nextPhone() },
    recipient: { name: "Test Recipient" },
    preferences: {},
    termsAccepted: true,
    ...over,
  };
}

export interface PlacedOrder {
  orderId: string;
  reference: string;
  token: string;
}

export async function place(input: CheckoutInput): Promise<PlacedOrder> {
  const result = await placeOrder(input);
  if (!result.ok) throw new Error(`Expected the order to be placed: ${result.message}`);
  return { orderId: result.orderId, reference: result.reference, token: result.token };
}

export async function getOrder(db: Database, orderId: string) {
  const [order] = await db.select().from(s.orders).where(eq(s.orders.id, orderId)).limit(1);
  if (!order) throw new Error(`Order ${orderId} not found.`);
  return order;
}

export async function getAttempt(db: Database, reference: string) {
  const [attempt] = await db
    .select()
    .from(s.paymentAttempts)
    .where(eq(s.paymentAttempts.reference, reference))
    .limit(1);
  if (!attempt) throw new Error(`Payment attempt ${reference} not found.`);
  return attempt;
}

/**
 * The payment ledger for an order: payments before refunds, larger amounts first.
 * (The test clock is frozen, so rows cannot be told apart by their timestamps.)
 */
export async function ledger(db: Database, orderId: string) {
  const rows = await db
    .select({
      type: s.paymentTransactions.type,
      method: s.paymentTransactions.method,
      amount: s.paymentTransactions.amount,
    })
    .from(s.paymentTransactions)
    .where(eq(s.paymentTransactions.orderId, orderId));
  return rows.sort((a, b) => a.type.localeCompare(b.type) || b.amount - a.amount);
}

export async function reservations(db: Database, orderId: string) {
  const rows = await db
    .select({
      sku: s.inventoryItems.sku,
      quantity: s.inventoryReservations.quantity,
      status: s.inventoryReservations.status,
    })
    .from(s.inventoryReservations)
    .innerJoin(s.inventoryItems, eq(s.inventoryItems.id, s.inventoryReservations.itemId))
    .where(eq(s.inventoryReservations.orderId, orderId));
  return rows.sort((a, b) => a.sku.localeCompare(b.sku));
}

export async function stock(db: Database, sku: string) {
  const [item] = await db
    .select({
      onHand: s.inventoryItems.onHand,
      reserved: s.inventoryItems.reserved,
      committed: s.inventoryItems.committed,
    })
    .from(s.inventoryItems)
    .where(eq(s.inventoryItems.sku, sku))
    .limit(1);
  if (!item) throw new Error(`No inventory item ${sku}.`);
  return item;
}

export async function setStock(
  db: Database,
  sku: string,
  values: { onHand: number; reserved?: number; committed?: number },
): Promise<void> {
  await db
    .update(s.inventoryItems)
    .set({ reserved: 0, committed: 0, ...values })
    .where(eq(s.inventoryItems.sku, sku));
}

/**
 * Lifts the demonstration's deliberately tight stock and slot capacity so
 * tests about payments and statuses are not limited by them.
 */
export async function liftLimits(db: Database): Promise<void> {
  await db.update(s.inventoryItems).set({ onHand: sql`${s.inventoryItems.onHand} + 100000` });
  await db.update(s.deliverySlots).set({ capacity: 100000 });
}

let eventCounter = 0;
export const nextEventId = () => `test_evt_${++eventCounter}`;

/** Starts a payment and returns the open attempt (with its mock session id). */
export async function openAttempt(db: Database, orderId: string, amount: number) {
  const started = await startPayment(orderId, amount);
  const attempt = await getAttempt(db, started.attemptReference);
  if (!attempt.providerSessionId) throw new Error("The attempt has no provider session.");
  return { ...attempt, sessionId: attempt.providerSessionId };
}

export function successEvent(
  attempt: { sessionId: string; amount: number },
  over: Partial<ProviderEvent> = {},
): ProviderEvent {
  return {
    provider: "mock",
    eventId: nextEventId(),
    type: "succeeded",
    sessionId: attempt.sessionId,
    amount: attempt.amount,
    currency: "SLE",
    ...over,
  };
}

/** Pays `amount` through the real pipeline: attempt → provider session → verified success event. */
export async function pay(db: Database, orderId: string, amount: number): Promise<void> {
  const attempt = await openAttempt(db, orderId, amount);
  const result = await handleProviderEvent(successEvent(attempt));
  if (result.outcome !== "applied") throw new Error(`Payment was not applied: ${result.note}`);
}

export async function openRefunds(db: Database, orderId: string) {
  return db
    .select()
    .from(s.refunds)
    .where(and(eq(s.refunds.orderId, orderId), eq(s.refunds.status, "requested")));
}
