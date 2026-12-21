import "server-only";
import { eq, sql } from "drizzle-orm";
import { getDb, schema as s, type Tx } from "@/db/client";
import { claimPromotion } from "@/features/promotions/service";
import type { PolicySnapshot } from "@/features/deposits/domain/types";
import { OutOfStockError, reserveStock } from "@/features/inventory/service";
import { recordNotification } from "@/features/notifications/service";
import { addHistory } from "@/features/orders/services/core";
import { validateSlot } from "@/features/scheduling/domain";
import { loadSchedulingContext } from "@/features/scheduling/service";
import { formatMoney } from "@/lib/money";
import { generateAccessToken, hashToken } from "@/lib/security/tokens";
import { quoteCart, type Quote } from "./quote";
import { checkoutSchema, type CheckoutInput } from "./schema";

export type PlaceOrderResult =
  | { ok: true; orderId: string; reference: string; token: string }
  | { ok: false; message: string; fieldErrors?: Record<string, string>; quote?: Quote };

const TOKEN_DAYS = 90;

export async function nextReference(tx: Tx, prefix: "MF" | "CR"): Promise<string> {
  const table = prefix === "MF" ? s.orders : s.customRequests;
  const [row] = await tx
    .select({
      max: sql<number>`coalesce(max(cast(substring(${table.reference} from '[0-9]+$') as integer)), 0)`,
    })
    .from(table);
  const floor = prefix === "MF" ? 1000 : 200;
  return `${prefix}-${Math.max(row?.max ?? 0, floor) + 1}`;
}

/** Finds a customer by phone (digits only) or creates one. Guests never need an account. */
export async function upsertCustomer(
  tx: Tx,
  p: { name: string; phone: string; whatsapp?: string | null; email?: string | null },
  userId?: string | null,
): Promise<string> {
  if (userId) {
    const [mine] = await tx
      .select()
      .from(s.customers)
      .where(eq(s.customers.userId, userId))
      .limit(1);
    if (mine) return mine.id;
  }
  const digits = p.phone.replace(/\D/g, "");
  const [existing] = await tx
    .select()
    .from(s.customers)
    .where(
      sql`regexp_replace(${s.customers.phone}, '[^0-9]', '', 'g') = ${digits} and ${s.customers.userId} is null`,
    )
    .limit(1);
  if (existing) return existing.id;
  const [created] = await tx
    .insert(s.customers)
    .values({
      userId: userId ?? null,
      name: p.name,
      phone: p.phone,
      whatsapp: p.whatsapp || null,
      email: p.email || null,
      notifyEmail: Boolean(p.email),
    })
    .returning({ id: s.customers.id });
  return created!.id;
}

/**
 * Turns a bag into an order awaiting payment. Prices, stock, schedule and the
 * deposit are all recomputed here; stock is reserved in the same transaction.
 * No payment is taken at this point and the order cannot be confirmed yet.
 */
const promoError = (message: string): Record<string, string> => ({ promoCode: message });

export async function placeOrder(
  raw: CheckoutInput,
  opts: { userId?: string | null } = {},
): Promise<PlaceOrderResult> {
  const parsed = checkoutSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[issue.path.join(".")] ??= issue.message;
    return { ok: false, message: "Please check the highlighted details.", fieldErrors };
  }
  const input = parsed.data;
  if (input.fulfilment === "delivery") {
    const fieldErrors: Record<string, string> = {};
    if (!input.zoneSlug) fieldErrors.zoneSlug = "Choose a delivery area.";
    if (input.recipient.address.length < 4)
      fieldErrors["recipient.address"] = "Enter the delivery address.";
    if (!input.recipient.phone)
      fieldErrors["recipient.phone"] = "A phone number helps our rider find the recipient.";
    if (Object.keys(fieldErrors).length)
      return { ok: false, message: "Please complete the delivery details.", fieldErrors };
  }

  const db = await getDb();
  const now = new Date();
  try {
    return await db.transaction(async (tx) => {
      const quote = await quoteCart(input, tx, now);
      if (!quote.valid) {
        return {
          ok: false as const,
          message: "Some items in your bag need attention before you can continue.",
          quote,
        };
      }
      if (quote.lines.some((l) => l.notices.length)) {
        // A price changed since the customer last saw it: show the new figures, never apply silently.
        return {
          ok: false as const,
          message: "A price in your bag has changed. Please review the updated total.",
          quote,
        };
      }
      if (input.promoCode && !quote.promo?.ok) {
        // The customer expected a discount: never place the order at a different total silently.
        const message = quote.promo?.message ?? "This code is not valid.";
        return { ok: false as const, message, fieldErrors: promoError(message), quote };
      }
      const ctx = await loadSchedulingContext({ db: tx, now, zoneSameDay: quote.zone?.sameDay });
      const slot = validateSlot(ctx, input.fulfilment, input.date, input.slotId, quote.leadHours);
      if (!slot.ok)
        return { ok: false as const, message: slot.message, fieldErrors: { slotId: slot.message } };

      if (quote.promo?.ok && !(await claimPromotion(tx, quote.promo.code, now))) {
        const message = "This code has just been fully redeemed. Remove it to continue.";
        return { ok: false as const, message, fieldErrors: promoError(message) };
      }
      const reference = await nextReference(tx, "MF");
      const token = generateAccessToken();
      const customerId = await upsertCustomer(tx, input.purchaser, opts.userId);
      const expiresAt = new Date(now.getTime() + quote.policy.paymentExpiryMinutes * 60_000);
      const fulfilAt = Date.parse(`${input.date}T00:00:00Z`) + slot.slot.startMinutes * 60_000;
      const snapshot: PolicySnapshot = {
        policyVersion: quote.policyVersion,
        config: quote.policy,
        lines: quote.deposit.lines,
        deliveryDueNow: quote.deposit.deliveryDueNow,
        floorApplied: quote.deposit.floorApplied,
        minimumDue: quote.deposit.minimumDue,
        total: quote.total,
        headlinePercent: quote.deposit.headlinePercent,
        sameDay: quote.sameDay,
        capturedAt: now.toISOString(),
      };

      const [order] = await tx
        .insert(s.orders)
        .values({
          reference,
          customerId,
          status: "AWAITING_PAYMENT",
          paymentStatus: "UNPAID",
          fulfilment: input.fulfilment,
          deliveryType:
            input.fulfilment === "delivery"
              ? input.express
                ? "express"
                : quote.sameDay
                  ? "same_day"
                  : "scheduled"
              : null,
          fulfilmentDate: input.date,
          slotId: slot.slot.id,
          slotLabel: slot.slot.label,
          zoneId: quote.zone?.id ?? null,
          zoneName: quote.zone?.name ?? null,
          purchaser: {
            name: input.purchaser.name,
            phone: input.purchaser.phone,
            whatsapp: input.purchaser.whatsapp || null,
            email: input.purchaser.email || null,
          },
          recipient: {
            name: input.recipient.name,
            phone: input.recipient.phone || null,
            address: input.fulfilment === "delivery" ? input.recipient.address : null,
            area: quote.zone?.name ?? null,
            landmark: input.recipient.landmark || null,
            instructions: input.recipient.instructions || null,
            locationPin: input.recipient.locationPin || null,
          },
          preferences: input.preferences,
          subtotal: quote.subtotal,
          discount: quote.discount,
          promoCode: quote.promo?.ok ? quote.promo.code : null,
          deliveryFee: quote.deliveryFee,
          total: quote.total,
          minimumDue: quote.deposit.minimumDue,
          policySnapshot: snapshot,
          accessTokenHash: hashToken(token),
          accessTokenExpiresAt: new Date(now.getTime() + TOKEN_DAYS * 86_400_000),
          paymentExpiresAt: expiresAt,
          balanceDueAt: new Date(fulfilAt - quote.policy.balanceDueHoursBefore * 3_600_000),
          isCustom: quote.lines.some((l) => l.kind === "custom"),
          termsAcceptedAt: now,
        })
        .returning({ id: s.orders.id });
      const orderId = order!.id;

      await tx.insert(s.orderItems).values(
        quote.lines.map((l, i) => ({
          orderId,
          productId: l.productId,
          variantId: l.variantId,
          kind: l.kind,
          name: l.name,
          variantName: l.variantName,
          image: l.image,
          unitPrice: l.unitPrice,
          quantity: l.quantity,
          lineTotal: l.lineTotal,
          lineDiscount: l.discount,
          depositPercent: l.depositPercent,
          depositRule: l.depositRule,
          customisation: l.customisation,
          extras: l.extras,
          card: l.card,
          sortOrder: i,
        })),
      );

      const needs: Record<string, number> = {};
      for (const l of quote.lines)
        for (const [sku, q] of Object.entries(l.needs)) needs[sku] = (needs[sku] ?? 0) + q;
      await reserveStock(tx, orderId, needs, expiresAt);

      await addHistory(tx, {
        orderId,
        from: null,
        to: "AWAITING_PAYMENT",
        message: "Order placed. Awaiting the initial payment.",
        customerVisible: true,
        actorType: "customer",
        actorName: input.purchaser.name,
      });
      await recordNotification(tx, {
        template: "order_placed",
        orderId,
        phone: input.purchaser.phone,
        email: input.purchaser.email || null,
        preview: `Order ${reference} received. A minimum payment of ${formatMoney(quote.deposit.minimumDue)} secures it.`,
      });
      return { ok: true as const, orderId, reference, token };
    });
  } catch (err) {
    if (err instanceof OutOfStockError) return { ok: false, message: err.message };
    throw err;
  }
}
