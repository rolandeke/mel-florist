import "server-only";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db/client";
import { phoneSchema } from "@/features/checkout/schema";
import { nextReference, upsertCustomer } from "@/features/checkout/place-order";
import { calculateDeposit } from "@/features/deposits/domain/calculate";
import type { PolicySnapshot } from "@/features/deposits/domain/types";
import { recordNotification } from "@/features/notifications/service";
import { addHistory, audit, OrderError } from "@/features/orders/services/core";
import { getActivePolicy } from "@/features/settings/service";
import { addDays, businessDate } from "@/features/scheduling/domain";
import { formatMoney } from "@/lib/money";
import { generateAccessToken, hashToken } from "@/lib/security/tokens";

export const customRequestSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(80),
  phone: phoneSchema,
  email: z
    .union([z.string().trim().email("Enter a valid email address.").max(120), z.literal("")])
    .default(""),
  occasion: z.string().trim().max(60).default(""),
  recipientType: z.string().trim().max(60).default(""),
  colours: z.array(z.string().max(30)).max(8).default([]),
  preferredFlowers: z.array(z.string().max(40)).max(8).default([]),
  avoid: z.string().trim().max(200).default(""),
  /** Whole NLe. */
  budget: z.coerce.number().int().min(100, "Tell us a budget of at least NLe 100.").max(100000),
  fulfilment: z.enum(["collection", "delivery"]).default("collection"),
  fulfilmentDate: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal("")]).default(""),
  instructions: z.string().trim().max(800).default(""),
  source: z.enum(["florists_choice", "builder"]).default("florists_choice"),
  builder: z.record(z.string(), z.unknown()).nullable().default(null),
});
export type CustomRequestInput = z.input<typeof customRequestSchema>;

export async function createCustomRequest(
  raw: CustomRequestInput,
  referenceImage: string | null,
  userId?: string | null,
) {
  const input = customRequestSchema.parse(raw);
  const db = await getDb();
  const token = generateAccessToken();
  const reference = await db.transaction(async (tx) => {
    const ref = await nextReference(tx, "CR");
    const purchaser = {
      name: input.name,
      phone: input.phone,
      whatsapp: input.phone,
      email: input.email || null,
    };
    const customerId = await upsertCustomer(tx, purchaser, userId);
    await tx.insert(s.customRequests).values({
      reference: ref,
      customerId,
      purchaser,
      source: input.source,
      occasion: input.occasion || null,
      recipientType: input.recipientType || null,
      colours: input.colours,
      preferredFlowers: input.preferredFlowers,
      avoid: input.avoid || null,
      budget: input.budget * 100,
      fulfilment: input.fulfilment,
      fulfilmentDate: input.fulfilmentDate || null,
      instructions: input.instructions || null,
      referenceImage,
      builder: input.builder,
      status: "new",
      accessTokenHash: hashToken(token),
    });
    return ref;
  });
  return { reference, token };
}

export async function findRequestByToken(token: string) {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return null;
  const db = await getDb();
  const [request] = await db
    .select()
    .from(s.customRequests)
    .where(eq(s.customRequests.accessTokenHash, hashToken(token)))
    .limit(1);
  if (!request) return null;
  const quotes = await db
    .select()
    .from(s.quotations)
    .where(eq(s.quotations.requestId, request.id))
    .orderBy(s.quotations.createdAt);
  return { request, quotation: quotes.at(-1) ?? null };
}

type Staff = { userId: string; name: string; role: string };

export async function sendQuotation(input: {
  requestId: string;
  items: { description: string; amount: number }[];
  note: string;
  validDays: number;
  staff: Staff;
}) {
  const items = input.items.filter(
    (i) => i.description.trim() && Number.isSafeInteger(i.amount) && i.amount > 0,
  );
  if (!items.length) throw new OrderError("Add at least one priced line to the quotation.");
  const db = await getDb();
  await db.transaction(async (tx) => {
    const [request] = await tx
      .select()
      .from(s.customRequests)
      .where(eq(s.customRequests.id, input.requestId))
      .limit(1)
      .for("update");
    if (!request || !["new", "quoted"].includes(request.status))
      throw new OrderError("This request can no longer be quoted.");
    await tx
      .update(s.quotations)
      .set({ status: "expired" })
      .where(and(eq(s.quotations.requestId, request.id), eq(s.quotations.status, "sent")));
    const total = items.reduce((sum, i) => sum + i.amount, 0);
    await tx.insert(s.quotations).values({
      requestId: request.id,
      items: items.map((i) => ({
        description: i.description.trim().slice(0, 120),
        amount: i.amount,
      })),
      total,
      note: input.note.trim().slice(0, 500) || null,
      status: "sent",
      validUntil: addDays(businessDate(new Date()), Math.min(Math.max(input.validDays, 1), 30)),
      createdBy: input.staff.name,
    });
    await tx
      .update(s.customRequests)
      .set({ status: "quoted" })
      .where(eq(s.customRequests.id, request.id));
    await recordNotification(tx, {
      template: "quotation_sent",
      customRequestId: request.id,
      phone: request.purchaser.phone,
      email: request.purchaser.email,
      preview: `Your quotation for request ${request.reference} is ready: ${formatMoney(total)}.`,
    });
    await audit(tx, {
      actor: input.staff,
      action: "quotation.sent",
      entityType: "custom_request",
      entityId: request.id,
      summary: `Quotation of ${formatMoney(total)} sent for ${request.reference}.`,
    });
  });
}

/**
 * The customer's answer to a quotation. Accepting creates an order awaiting
 * payment at the custom-bouquet deposit rate — nothing is charged for a
 * quotation that has not been accepted.
 */
export async function respondToQuotation(
  token: string,
  decision: "accept" | "decline",
): Promise<
  { ok: true; orderReference?: string; orderToken?: string } | { ok: false; message: string }
> {
  const db = await getDb();
  const now = new Date();
  return db.transaction(async (tx) => {
    const [request] = await tx
      .select()
      .from(s.customRequests)
      .where(eq(s.customRequests.accessTokenHash, hashToken(token)))
      .limit(1)
      .for("update");
    if (!request) return { ok: false as const, message: "Request not found." };
    const [quote] = await tx
      .select()
      .from(s.quotations)
      .where(and(eq(s.quotations.requestId, request.id), eq(s.quotations.status, "sent")))
      .limit(1);
    if (!quote) return { ok: false as const, message: "There is no open quotation to respond to." };
    if (quote.validUntil && quote.validUntil < businessDate(now)) {
      await tx.update(s.quotations).set({ status: "expired" }).where(eq(s.quotations.id, quote.id));
      return {
        ok: false as const,
        message: "This quotation has expired. Please ask us for an updated one.",
      };
    }
    if (decision === "decline") {
      await tx
        .update(s.quotations)
        .set({ status: "declined", respondedAt: now })
        .where(eq(s.quotations.id, quote.id));
      await tx
        .update(s.customRequests)
        .set({ status: "declined" })
        .where(eq(s.customRequests.id, request.id));
      return { ok: true as const };
    }

    const policy = await getActivePolicy(tx);
    const label = "Bespoke bouquet";
    const deposit = calculateDeposit({
      lines: [{ key: "1", label, amount: quote.total, isCustom: true }],
      deliveryFee: 0,
      sameDay: false,
      policy: policy.config,
    });
    const snapshot: PolicySnapshot = {
      policyVersion: policy.version,
      config: policy.config,
      lines: deposit.lines,
      deliveryDueNow: 0,
      floorApplied: deposit.floorApplied,
      minimumDue: deposit.minimumDue,
      total: deposit.total,
      headlinePercent: deposit.headlinePercent,
      sameDay: false,
      capturedAt: now.toISOString(),
    };
    const reference = await nextReference(tx, "MF");
    const orderToken = generateAccessToken();
    const date =
      request.fulfilmentDate && request.fulfilmentDate >= businessDate(now)
        ? request.fulfilmentDate
        : addDays(businessDate(now), 2);
    const [order] = await tx
      .insert(s.orders)
      .values({
        reference,
        customerId: request.customerId,
        status: "AWAITING_PAYMENT",
        paymentStatus: "UNPAID",
        fulfilment: "collection",
        fulfilmentDate: date,
        slotLabel: "Time to be agreed with the shop",
        purchaser: request.purchaser,
        recipient: { name: request.purchaser.name },
        preferences: {
          hidePrices: false,
          unsignedCard: false,
          senderPrivate: false,
          contactPurchaserFirst: true,
        },
        subtotal: quote.total,
        total: quote.total,
        minimumDue: deposit.minimumDue,
        policySnapshot: snapshot,
        accessTokenHash: hashToken(orderToken),
        accessTokenExpiresAt: new Date(now.getTime() + 90 * 86_400_000),
        // Accepted quotations get a longer window than a shop checkout.
        paymentExpiresAt: new Date(now.getTime() + 24 * 3_600_000),
        isCustom: true,
        quotationId: quote.id,
        termsAcceptedAt: now,
      })
      .returning({ id: s.orders.id });
    await tx.insert(s.orderItems).values({
      orderId: order!.id,
      kind: "custom",
      name: label,
      variantName: `Request ${request.reference}`,
      unitPrice: quote.total,
      quantity: 1,
      lineTotal: quote.total,
      depositPercent: deposit.lines[0]!.percent,
      depositRule: deposit.lines[0]!.rule,
      customisation: {
        notes: quote.items.map((i) => `${i.description} — ${formatMoney(i.amount)}`).join("; "),
      },
    });
    await tx
      .update(s.quotations)
      .set({ status: "accepted", respondedAt: now, orderId: order!.id })
      .where(eq(s.quotations.id, quote.id));
    await tx
      .update(s.customRequests)
      .set({ status: "accepted" })
      .where(eq(s.customRequests.id, request.id));
    await addHistory(tx, {
      orderId: order!.id,
      to: "AWAITING_PAYMENT",
      message: "Quotation accepted. Awaiting the initial payment.",
      customerVisible: true,
      actorType: "customer",
      actorName: request.purchaser.name,
    });
    return { ok: true as const, orderReference: reference, orderToken };
  });
}
