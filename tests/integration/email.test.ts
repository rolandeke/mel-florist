import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { schema as s } from "@/db/client";
import { getEnv, type AppEnv } from "@/config/env";
import { deliverQueuedEmails, renderEmail } from "@/features/notifications/email";
import { recordNotification } from "@/features/notifications/service";
import { RESEND_ENDPOINT } from "@/lib/email/resend";
import { NOW, installTestDatabase } from "./helpers/db";

const { db } = installTestDatabase();

const liveEnv = (): AppEnv => ({
  ...getEnv(),
  APP_MODE: "live",
  isLive: true,
  isDemo: false,
  RESEND_API_KEY: "re_test_key",
  EMAIL_FROM: "Mels' Florist <orders@shop.example>",
  EMAIL_REPLY_TO: "hello@shop.example",
  NEXT_PUBLIC_APP_URL: "https://shop.example",
});

type Call = { url: string; headers: Record<string, string>; body: Record<string, unknown> };
function fakeResend(responses: (() => Response)[]) {
  const calls: Call[] = [];
  const fetchImpl = (async (url: string, init: RequestInit) => {
    calls.push({
      url,
      headers: init.headers as Record<string, string>,
      body: JSON.parse(String(init.body)),
    });
    const next = responses.shift();
    if (!next) throw new Error("no response");
    return next();
  }) as unknown as typeof fetch;
  return { calls, fetchImpl };
}
const json = (status: number, body: unknown) => () =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

async function queueFor(reference: string) {
  const [order] = await db().select().from(s.orders).where(eq(s.orders.reference, reference));
  const [row] = await db()
    .insert(s.notifications)
    .values({
      channel: "email",
      template: "order_confirmed",
      orderId: order!.id,
      recipientMasked: "c•••@demo.melsflorist.test",
      status: "queued",
      preview: `Order ${reference}: confirmed. We will start preparing it.`,
    })
    .returning();
  return { order: order!, id: row!.id };
}
const statusOf = async (id: string) =>
  (await db().select().from(s.notifications).where(eq(s.notifications.id, id)))[0]!;

describe("customer emails", () => {
  it("are only simulated in demo mode", async () => {
    const [order] = await db().select().from(s.orders).where(eq(s.orders.reference, "MF-1024"));
    await recordNotification(db(), {
      template: "order_ready",
      orderId: order!.id,
      phone: order!.purchaser.phone,
      email: "customer@demo.melsflorist.test",
      preview: "Ready for collection.",
    });
    const rows = await db()
      .select()
      .from(s.notifications)
      .where(eq(s.notifications.template, "order_ready"));
    const email = rows.find((r) => r.channel === "email");
    expect(email).toMatchObject({
      status: "simulated",
      recipientMasked: "c•••@demo.melsflorist.test",
    });
    // Nothing is delivered from a demo environment, whatever is queued.
    expect(await deliverQueuedEmails({ db: db() })).toEqual({ sent: 0, failed: 0, skipped: 0 });
  });

  it("are sent through Resend with the shop's sender, reply-to and an idempotency key", async () => {
    const { order, id } = await queueFor("MF-1024");
    const resend = fakeResend([json(200, { id: "msg_1" })]);
    const result = await deliverQueuedEmails({
      db: db(),
      env: liveEnv(),
      now: NOW,
      fetchImpl: resend.fetchImpl,
    });
    expect(result).toEqual({ sent: 1, failed: 0, skipped: 0 });
    const [call] = resend.calls;
    expect(call?.url).toBe(RESEND_ENDPOINT);
    expect(call?.headers.Authorization).toBe("Bearer re_test_key");
    expect(call?.headers["User-Agent"]).toBeTruthy();
    expect(call?.headers["Idempotency-Key"]).toBe(`mels-notification-${id}`);
    expect(call?.body).toMatchObject({
      from: "Mels' Florist <orders@shop.example>",
      to: [order.purchaser.email],
      reply_to: "hello@shop.example",
      subject: "Order MF-1024 is confirmed — Mels’ Florist",
    });
    expect(String(call?.body.text)).toContain("https://shop.example/track-order");
    expect(await statusOf(id)).toMatchObject({
      status: "sent",
      providerMessageId: "msg_1",
      attempts: 1,
    });
  });

  it("retries a temporary failure and gives up on a permanent one, without storing addresses", async () => {
    const { id } = await queueFor("MF-1024");
    const first = fakeResend([json(503, { name: "service_unavailable", message: "Try later" })]);
    await deliverQueuedEmails({ db: db(), env: liveEnv(), now: NOW, fetchImpl: first.fetchImpl });
    expect(await statusOf(id)).toMatchObject({ status: "queued", attempts: 1 });

    const second = fakeResend([
      json(403, {
        name: "validation_error",
        message: "You can only send testing emails to your own email address (owner@example.com).",
      }),
    ]);
    await deliverQueuedEmails({ db: db(), env: liveEnv(), now: NOW, fetchImpl: second.fetchImpl });
    const row = await statusOf(id);
    expect(row).toMatchObject({ status: "failed", attempts: 2 });
    expect(row.lastError).toContain("Resend 403 validation_error");
    expect(row.lastError).not.toContain("@");
    // The same notification id is the idempotency key on every try.
    expect(second.calls[0]?.headers["Idempotency-Key"]).toBe(
      first.calls[0]?.headers["Idempotency-Key"],
    );
  });

  it("skips customers without an address or who opted out", async () => {
    const { order, id } = await queueFor("MF-1024");
    await db()
      .update(s.customers)
      .set({ notifyEmail: false })
      .where(eq(s.customers.id, order.customerId!));
    const resend = fakeResend([]);
    const result = await deliverQueuedEmails({
      db: db(),
      env: liveEnv(),
      now: NOW,
      fetchImpl: resend.fetchImpl,
    });
    expect(result.skipped).toBe(1);
    expect(resend.calls).toHaveLength(0);
    expect(await statusOf(id)).toMatchObject({ status: "skipped" });
  });

  it("escapes what goes into the HTML", () => {
    const email = renderEmail({
      template: "order_placed",
      reference: "MF-2001",
      firstName: "<b>Ama</b>",
      preview: "Order MF-2001 received & noted.",
      appUrl: "https://shop.example/",
    });
    expect(email.html).toContain("&lt;b&gt;Ama&lt;/b&gt;");
    expect(email.html).toContain("received &amp; noted");
    expect(email.text).toContain("https://shop.example/track-order");
  });
});
