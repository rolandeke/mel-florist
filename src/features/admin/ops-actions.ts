"use server";

import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getEnv } from "@/config/env";
import { getDb, schema as s } from "@/db/client";
import { sendQuotation } from "@/features/custom-orders/service";
import { recordNotification } from "@/features/notifications/service";
import { ACTIVE_STATUSES } from "@/features/orders/domain/state-machine";
import { ORDER_STATUS_LABELS, type OrderStatus } from "@/features/orders/domain/types";
import { addHistory, audit, lockOrder, outstanding } from "@/features/orders/services/core";
import { expireOverdueOrders, transitionOrder } from "@/features/orders/services/transitions";
import {
  recordOfflinePayment,
  requestRefund,
  resolveRefund,
  simulateMockOutcome,
} from "@/features/payments/services/payments";
import type { Permission } from "@/lib/auth/permissions";
import type { Session } from "@/lib/auth/session";
import { formatMoney, parseMoneyInput } from "@/lib/money";
import { guarded, UserError, type ActionState } from "./guard";
import { UPLOAD_ROOT } from "./ops-queries";

/**
 * Server actions for the operations half of the shop manager. Each one checks
 * its permission through `guarded`, validates the form with Zod and then calls
 * the domain services — status, deposit and payment rules live there, inside
 * transactions, and are never re-implemented or bypassed here.
 */

type Result = Promise<NonNullable<ActionState>>;

const staffOf = (session: Session) => ({
  userId: session.userId,
  name: session.name,
  role: session.role,
});
const refresh = () => revalidatePath("/admin", "layout");
const text = (max: number) => z.string().trim().max(max);
const idSchema = z.string().trim().min(1, "Something was missing from the form.").max(80);

function moneyField(raw: unknown, label: string): number {
  const amount = typeof raw === "string" ? parseMoneyInput(raw.trim()) : null;
  if (amount === null || amount <= 0)
    throw new UserError(`Enter ${label} in leones, for example 250 or 250.50.`);
  return amount;
}

/* ───────────────────────── Order status ───────────────────────── */

/** Targets a member of staff may request. The state machine decides whether each is allowed. */
const STAFF_TARGETS = [
  "AWAITING_CONFIRMATION",
  "CONFIRMED",
  "DECLINED",
  "PREPARING",
  "READY_FOR_PICKUP",
  "READY_FOR_DISPATCH",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "COLLECTED",
  "COMPLETED",
  "CANCELLED",
] as const satisfies readonly OrderStatus[];

const transitionSchema = z.object({
  orderId: idSchema,
  to: z.enum(STAFF_TARGETS),
  reason: text(300).default(""),
});

export async function transitionOrderAction(_prev: ActionState, formData: FormData): Result {
  const target = formData.get("to");
  const permission: Permission = target === "CANCELLED" ? "orders.cancel" : "orders.update";
  return guarded(permission, async (session) => {
    const input = transitionSchema.parse({
      orderId: formData.get("orderId"),
      to: target,
      reason: formData.get("reason") ?? "",
    });
    const result = await transitionOrder(
      input.orderId,
      input.to,
      { type: "staff", user: staffOf(session) },
      { reason: input.reason || undefined },
    );
    if (!result.ok) throw new UserError(result.message);
    refresh();
    return `Order updated: ${ORDER_STATUS_LABELS[input.to].toLowerCase()}.`;
  });
}

/* ───────────────────────── Balance request ───────────────────────── */

export async function requestBalanceAction(_prev: ActionState, formData: FormData): Result {
  return guarded("orders.update", async (session) => {
    const orderId = idSchema.parse(formData.get("orderId"));
    const db = await getDb();
    const owed = await db.transaction(async (tx) => {
      const order = await lockOrder(tx, { id: orderId });
      if (!order) throw new UserError("Order not found.");
      if (!ACTIVE_STATUSES.includes(order.status as OrderStatus))
        throw new UserError("A balance can only be requested on an open, secured order.");
      const due = outstanding(order);
      if (due <= 0) throw new UserError("This order has no outstanding balance.");
      await recordNotification(tx, {
        template: "balance_reminder",
        orderId: order.id,
        phone: order.purchaser.phone,
        preview: `Order ${order.reference}: ${formatMoney(due)} is still to pay. Open your order tracking link and choose "Pay remaining balance".`,
      });
      await addHistory(tx, {
        orderId: order.id,
        kind: "payment",
        message: `Balance of ${formatMoney(due)} requested from the customer.`,
        customerVisible: false,
        actorType: "staff",
        actorName: session.name,
      });
      await audit(tx, {
        actor: staffOf(session),
        action: "payment.balance_requested",
        entityType: "order",
        entityId: order.id,
        summary: `Balance of ${formatMoney(due)} requested for ${order.reference}.`,
      });
      return due;
    });
    refresh();
    return getEnv().isDemo
      ? `Reminder for ${formatMoney(owed)} recorded (simulated — no message was sent).`
      : `Reminder for ${formatMoney(owed)} recorded.`;
  });
}

/* ───────────────────────── Offline payments & refunds ───────────────────────── */

const offlineSchema = z.object({
  orderId: idSchema,
  method: z.enum(["offline_cash", "offline_bank", "offline_mobile_money"], {
    message: "Choose how the payment was received.",
  }),
  reason: text(300).min(5, "Please enter a reason for recording this payment."),
});

export async function recordOfflinePaymentAction(_prev: ActionState, formData: FormData): Result {
  return guarded("payments.record_offline", async (session) => {
    const input = offlineSchema.parse({
      orderId: formData.get("orderId"),
      method: formData.get("method"),
      reason: formData.get("reason") ?? "",
    });
    const amount = moneyField(formData.get("amount"), "the amount received");
    await recordOfflinePayment({ ...input, amount, staff: staffOf(session) });
    refresh();
    return `Offline payment of ${formatMoney(amount)} recorded.`;
  });
}

const refundRequestSchema = z.object({
  orderId: idSchema,
  reason: text(300).min(5, "Please explain why the refund is being requested."),
});

export async function requestRefundAction(_prev: ActionState, formData: FormData): Result {
  return guarded("refunds.manage", async (session) => {
    const input = refundRequestSchema.parse({
      orderId: formData.get("orderId"),
      reason: formData.get("reason") ?? "",
    });
    const amount = moneyField(formData.get("amount"), "the refund amount");
    await requestRefund({ ...input, amount, staff: staffOf(session) });
    refresh();
    return `Refund of ${formatMoney(amount)} opened for review.`;
  });
}

const refundResolveSchema = z.object({
  refundId: idSchema,
  decision: z.enum(["complete", "reject"]),
  method: text(80).default(""),
  reference: text(80).default(""),
});

export async function resolveRefundAction(_prev: ActionState, formData: FormData): Result {
  return guarded("refunds.manage", async (session) => {
    const input = refundResolveSchema.parse({
      refundId: formData.get("refundId"),
      decision: formData.get("decision"),
      method: formData.get("method") ?? "",
      reference: formData.get("reference") ?? "",
    });
    await resolveRefund({
      refundId: input.refundId,
      decision: input.decision,
      method: input.method || undefined,
      reference: input.reference || undefined,
      staff: staffOf(session),
    });
    refresh();
    return input.decision === "complete"
      ? "Refund marked as completed."
      : "Refund request declined.";
  });
}

/* ───────────────────────── Quotations ───────────────────────── */

export async function sendQuotationAction(_prev: ActionState, formData: FormData): Result {
  return guarded("requests.manage", async (session) => {
    const requestId = idSchema.parse(formData.get("requestId"));
    const note = text(500).parse(formData.get("note") ?? "");
    const validDays = z.coerce
      .number()
      .int()
      .min(1, "A quotation must be valid for at least one day.")
      .max(30, "A quotation can be valid for at most 30 days.")
      .parse(formData.get("validDays") ?? 7);

    const descriptions = formData.getAll("description");
    const amounts = formData.getAll("amount");
    const items: { description: string; amount: number }[] = [];
    descriptions.forEach((raw, index) => {
      const description = typeof raw === "string" ? raw.trim() : "";
      const rawAmount = amounts[index];
      const amountText = typeof rawAmount === "string" ? rawAmount.trim() : "";
      if (!description && !amountText) return;
      if (!description) throw new UserError(`Line ${index + 1} needs a description.`);
      if (description.length > 120)
        throw new UserError(`Line ${index + 1}: keep the description under 120 characters.`);
      items.push({ description, amount: moneyField(amountText, `a price for line ${index + 1}`) });
    });
    if (!items.length) throw new UserError("Add at least one priced line to the quotation.");

    const db = await getDb();
    const [request] = await db
      .select({ status: s.customRequests.status })
      .from(s.customRequests)
      .where(eq(s.customRequests.id, requestId))
      .limit(1);
    if (!request) throw new UserError("Request not found.");
    if (request.status !== "new" && request.status !== "quoted")
      throw new UserError("This request can no longer be quoted.");

    await sendQuotation({ requestId, items, note, validDays, staff: staffOf(session) });
    refresh();
    const total = items.reduce((sum, item) => sum + item.amount, 0);
    return `Quotation of ${formatMoney(total)} sent.`;
  });
}

/* ───────────────────────── Completed-bouquet photograph ───────────────────────── */

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/** Identifies the format from the file's own bytes; the browser-supplied type is not trusted. */
function sniffImage(bytes: Uint8Array): "jpeg" | "png" | "webp" | null {
  const at = (i: number) => bytes[i] ?? -1;
  if (at(0) === 0xff && at(1) === 0xd8 && at(2) === 0xff) return "jpeg";
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (png.every((b, i) => at(i) === b)) return "png";
  const ascii = (from: number, word: string) =>
    [...word].every((ch, i) => at(from + i) === ch.charCodeAt(0));
  if (ascii(0, "RIFF") && ascii(8, "WEBP")) return "webp";
  return null;
}

export async function uploadCompletedPhotoAction(_prev: ActionState, formData: FormData): Result {
  return guarded("orders.update", async (session) => {
    const orderId = idSchema.parse(formData.get("orderId"));
    const file = formData.get("photo");
    if (!(file instanceof File) || file.size === 0)
      throw new UserError("Choose a photograph to upload.");
    if (file.size > MAX_UPLOAD_BYTES)
      throw new UserError("The photograph must be 5 MB or smaller.");
    const input = Buffer.from(await file.arrayBuffer());
    if (!sniffImage(input)) throw new UserError("Upload a JPEG, PNG or WebP photograph.");

    // Re-encoding drops metadata (including location) and anything that is not image data.
    let output: Buffer;
    try {
      const { default: sharp } = await import("sharp");
      output = await sharp(input, { limitInputPixels: 40_000_000 })
        .rotate()
        .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer();
    } catch {
      throw new UserError("That file could not be read as a photograph.");
    }

    const key = `completed/${randomUUID()}.webp`;
    const db = await getDb();
    const [exists] = await db
      .select({ id: s.orders.id })
      .from(s.orders)
      .where(eq(s.orders.id, orderId))
      .limit(1);
    if (!exists) throw new UserError("Order not found.");
    await mkdir(path.join(UPLOAD_ROOT, "completed"), { recursive: true });
    await writeFile(path.join(UPLOAD_ROOT, key), output, { mode: 0o600 });

    await db.transaction(async (tx) => {
      const order = await lockOrder(tx, { id: orderId });
      if (!order) throw new UserError("Order not found.");
      await tx.update(s.orders).set({ completedPhoto: key }).where(eq(s.orders.id, order.id));
      await addHistory(tx, {
        orderId: order.id,
        kind: "note",
        message: "A photograph of the finished arrangement was added.",
        customerVisible: true,
        actorType: "staff",
        actorName: session.name,
      });
      await audit(tx, {
        actor: staffOf(session),
        action: "order.photo_uploaded",
        entityType: "order",
        entityId: order.id,
        summary: `Completed-arrangement photograph added to ${order.reference}.`,
      });
    });
    refresh();
    return "Photograph saved.";
  });
}

/* ───────────────────────── Demo controls ───────────────────────── */

/** Mirrors scripts/database/guard.ts: destructive demo tools only ever touch the embedded demo database. */
function assertDemo(): void {
  const env = getEnv();
  if (!env.isDemo || env.DATABASE_URL || process.env.VERCEL_ENV === "production")
    throw new UserError("Demo controls are not available in this environment.");
}

export async function demoResetAction(_prev: ActionState, _formData: FormData): Result {
  return guarded("demo.control", async () => {
    assertDemo();
    const db = await getDb();
    const { resetAndSeed } = await import("@/db/seeds");
    await resetAndSeed(db, new Date());
    refresh();
    revalidatePath("/", "layout");
    return "Demo data was reset and reseeded.";
  });
}

const simulateSchema = z.object({
  sessionId: z.string().trim().min(1).max(120),
  outcome: z.enum([
    "success",
    "failed",
    "cancelled",
    "expired",
    "pending",
    "underpaid",
    "duplicate",
  ]),
});

export async function demoSimulatePaymentAction(_prev: ActionState, formData: FormData): Result {
  return guarded("demo.control", async () => {
    assertDemo();
    const input = simulateSchema.parse({
      sessionId: formData.get("sessionId"),
      outcome: formData.get("outcome"),
    });
    const result = await simulateMockOutcome(input.sessionId, input.outcome);
    refresh();
    const where = result.orderReference ? ` for ${result.orderReference}` : "";
    return `Simulated "${input.outcome}"${where}: ${result.outcome}. ${result.note}`;
  });
}

export async function demoExpireAction(_prev: ActionState, _formData: FormData): Result {
  return guarded("demo.control", async () => {
    assertDemo();
    const expired = await expireOverdueOrders(new Date());
    refresh();
    return expired === 0
      ? "No unpaid orders were past their payment window."
      : `${expired} unpaid order${expired === 1 ? "" : "s"} expired and the reserved stock was released.`;
  });
}
