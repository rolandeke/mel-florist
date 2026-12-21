import "server-only";
import { and, asc, eq, inArray, lt, or, sql } from "drizzle-orm";
import { getDb, schema as s, type DbOrTx } from "@/db/client";
import { getEnv, type AppEnv } from "@/config/env";
import { siteConfig } from "@/config/site";
import { sendWithResend } from "@/lib/email/resend";
import type { NotificationTemplate } from "./service";

/** Tries per email before it is marked failed; each later run retries a queued one. */
export const MAX_EMAIL_ATTEMPTS = 5;
/** An email left "sending" this long (the process stopped mid-send) is tried again. */
const STUCK_AFTER_MS = 10 * 60 * 1000;
const BATCH = 20;

const SUBJECTS: Record<NotificationTemplate, string> = {
  order_placed: "Order {ref} received",
  payment_received: "Payment received for order {ref}",
  order_confirmed: "Order {ref} is confirmed",
  order_ready: "Order {ref} is ready",
  out_for_delivery: "Order {ref} is on its way",
  order_completed: "Thank you — order {ref}",
  order_cancelled: "Order {ref} has been cancelled",
  balance_reminder: "Balance to pay for order {ref}",
  quotation_sent: "Your quotation {ref} is ready",
  refund_update: "Refund update for order {ref}",
};

/** True when real emails may be sent: live mode with a Resend key and a sender. Demo never sends. */
export function emailConfigured(env: AppEnv = getEnv()): boolean {
  return env.isLive && Boolean(env.RESEND_API_KEY && env.EMAIL_FROM);
}

const escape = (v: string) =>
  v.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );

/**
 * The email for one notification. Built from the stored one-line preview (which never holds card
 * messages or addresses), the reference and the customer's first name; tracking links carry no
 * secret, so the customer looks the order up with its reference and phone number.
 */
export function renderEmail(input: {
  template: NotificationTemplate;
  reference: string;
  firstName: string;
  preview: string;
  appUrl: string;
}): { subject: string; text: string; html: string } {
  const subject = `${SUBJECTS[input.template].replace("{ref}", input.reference)} — ${siteConfig.shortName}`;
  const isQuote = input.template === "quotation_sent";
  const link = isQuote ? null : `${input.appUrl.replace(/\/$/, "")}/track-order`;
  const nextStep = isQuote
    ? "Open the link you were given when you sent your request to see the quotation, or reply to this email."
    : `Track your order at ${link} with reference ${input.reference} and your phone number.`;
  const whatsapp = `WhatsApp ${siteConfig.phoneDisplay}`;
  const address = `${siteConfig.address.street}, ${siteConfig.address.landmark}, ${siteConfig.address.city}`;
  const text = [
    `Hello ${input.firstName},`,
    "",
    input.preview,
    "",
    nextStep,
    "",
    `Questions? ${whatsapp}.`,
    "",
    `${siteConfig.name}`,
    address,
  ].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#FCF9F5;font-family:Arial,Helvetica,sans-serif;color:#292426">
<div style="max-width:560px;margin:0 auto;padding:32px 24px">
<p style="font-family:Georgia,serif;font-size:22px;color:#780F2B;margin:0 0 24px">${escape(siteConfig.name)}</p>
<p style="font-size:16px;line-height:1.5;margin:0 0 16px">Hello ${escape(input.firstName)},</p>
<p style="font-size:16px;line-height:1.5;margin:0 0 16px">${escape(input.preview)}</p>
${
  link
    ? `<p style="margin:24px 0"><a href="${escape(link)}" style="display:inline-block;background:#780F2B;color:#ffffff;text-decoration:none;padding:12px 20px;font-size:15px">Track order ${escape(input.reference)}</a></p>
<p style="font-size:14px;line-height:1.5;color:#5c5456;margin:0 0 16px">Use reference ${escape(input.reference)} and your phone number.</p>`
    : `<p style="font-size:16px;line-height:1.5;margin:0 0 16px">${escape(nextStep)}</p>`
}
<p style="font-size:14px;line-height:1.5;color:#5c5456;margin:24px 0 0">Questions? ${escape(whatsapp)}.<br>${escape(address)}</p>
</div></body></html>`;
  return { subject, text, html };
}

type Recipient = { email: string; firstName: string; reference: string } | null;

/** The address to write to, at send time: the purchaser's, only if they agreed to emails. */
async function recipientFor(
  db: DbOrTx,
  row: { orderId: string | null; customRequestId: string | null },
): Promise<Recipient> {
  const pick = async (
    purchaser: { name: string; email?: string | null },
    customerId: string | null,
    reference: string,
  ): Promise<Recipient> => {
    const email = purchaser.email?.trim();
    if (!email) return null;
    if (customerId) {
      const [c] = await db
        .select({ notifyEmail: s.customers.notifyEmail })
        .from(s.customers)
        .where(eq(s.customers.id, customerId))
        .limit(1);
      if (c && !c.notifyEmail) return null;
    }
    return { email, firstName: purchaser.name.split(/\s+/)[0] || purchaser.name, reference };
  };
  if (row.orderId) {
    const [o] = await db
      .select({
        purchaser: s.orders.purchaser,
        customerId: s.orders.customerId,
        reference: s.orders.reference,
      })
      .from(s.orders)
      .where(eq(s.orders.id, row.orderId))
      .limit(1);
    return o ? pick(o.purchaser, o.customerId, o.reference) : null;
  }
  if (row.customRequestId) {
    const [r] = await db
      .select({
        purchaser: s.customRequests.purchaser,
        customerId: s.customRequests.customerId,
        reference: s.customRequests.reference,
      })
      .from(s.customRequests)
      .where(eq(s.customRequests.id, row.customRequestId))
      .limit(1);
    return r ? pick(r.purchaser, r.customerId, r.reference) : null;
  }
  return null;
}

export interface DeliveryOptions {
  db?: DbOrTx;
  env?: AppEnv;
  now?: Date;
  fetchImpl?: typeof fetch;
}

/**
 * Sends queued customer emails through Resend, oldest first. Each email is claimed before sending,
 * so two runs never send it twice, and its notification id is the Idempotency-Key, so a retry after
 * a lost response is not sent again. Network errors, 429 and 5xx are retried on later runs, up to
 * MAX_EMAIL_ATTEMPTS; other errors fail at once and are shown in the dashboard. Never throws.
 */
export async function deliverQueuedEmails(opts: DeliveryOptions = {}): Promise<{
  sent: number;
  failed: number;
  skipped: number;
}> {
  const env = opts.env ?? getEnv();
  const result = { sent: 0, failed: 0, skipped: 0 };
  if (!emailConfigured(env)) return result;
  const db = opts.db ?? (await getDb());
  const now = opts.now ?? new Date();
  try {
    const due = await db
      .select({ id: s.notifications.id })
      .from(s.notifications)
      .where(
        and(
          eq(s.notifications.channel, "email"),
          or(
            eq(s.notifications.status, "queued"),
            and(
              eq(s.notifications.status, "sending"),
              lt(s.notifications.createdAt, new Date(now.getTime() - STUCK_AFTER_MS)),
            ),
          ),
        ),
      )
      .orderBy(asc(s.notifications.createdAt))
      .limit(BATCH);
    for (const { id } of due) {
      const [row] = await db
        .update(s.notifications)
        .set({ status: "sending", attempts: sql`${s.notifications.attempts} + 1` })
        .where(
          and(eq(s.notifications.id, id), inArray(s.notifications.status, ["queued", "sending"])),
        )
        .returning();
      if (!row) continue;
      const to = await recipientFor(db, row);
      if (!to) {
        await db
          .update(s.notifications)
          .set({ status: "skipped", lastError: "No email address, or the customer opted out." })
          .where(eq(s.notifications.id, id));
        result.skipped += 1;
        continue;
      }
      const email = renderEmail({
        template: row.template as NotificationTemplate,
        reference: to.reference,
        firstName: to.firstName,
        preview: row.preview,
        appUrl: env.NEXT_PUBLIC_APP_URL,
      });
      const sent = await sendWithResend(
        env.RESEND_API_KEY!,
        {
          from: env.EMAIL_FROM!,
          to: to.email,
          replyTo: env.EMAIL_REPLY_TO ?? null,
          idempotencyKey: `mels-notification-${row.id}`,
          ...email,
        },
        opts.fetchImpl,
      );
      if (sent.ok) {
        await db
          .update(s.notifications)
          .set({ status: "sent", sentAt: now, providerMessageId: sent.id, lastError: null })
          .where(eq(s.notifications.id, id));
        result.sent += 1;
      } else {
        const giveUp = !sent.retryable || row.attempts >= MAX_EMAIL_ATTEMPTS;
        await db
          .update(s.notifications)
          .set({ status: giveUp ? "failed" : "queued", lastError: sent.error })
          .where(eq(s.notifications.id, id));
        if (giveUp) result.failed += 1;
      }
    }
  } catch (err) {
    console.warn("Email delivery run stopped early:", err instanceof Error ? err.name : "error");
  }
  return result;
}

const state = globalThis as unknown as { __melsEmailRun?: Promise<unknown> };

/**
 * Runs a delivery after the current response has been sent (Next's `after`), so a slow email
 * provider never delays the customer. Outside a request (scripts, tests) it does nothing; queued
 * emails then go out on the next run.
 */
export async function scheduleEmailDelivery(): Promise<void> {
  if (!emailConfigured()) return;
  try {
    const { after } = await import("next/server");
    after(async () => {
      if (state.__melsEmailRun) await state.__melsEmailRun.catch(() => undefined);
      state.__melsEmailRun = deliverQueuedEmails();
      await state.__melsEmailRun;
      state.__melsEmailRun = undefined;
    });
  } catch {
    /* Not inside a request. */
  }
}
