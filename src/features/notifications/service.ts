import "server-only";
import { getEnv } from "@/config/env";
import { schema as s, type DbOrTx } from "@/db/client";
import { loadSettings } from "@/features/settings/service";
import { maskEmail, maskPhone } from "@/lib/security/tokens";
import { emailConfigured, scheduleEmailDelivery } from "./email";

export type NotificationTemplate =
  | "order_placed"
  | "payment_received"
  | "order_confirmed"
  | "order_ready"
  | "out_for_delivery"
  | "order_completed"
  | "order_cancelled"
  | "balance_reminder"
  | "quotation_sent"
  | "refund_update";

/**
 * Records a customer notification. WhatsApp messages are recorded, not sent: no WhatsApp channel is
 * integrated, and the admin screen shows what would have gone out. When the customer gave an email
 * address, an email copy is recorded too: in live mode with Resend set up it is queued and sent
 * after the request (see ./email), in demo mode it is only simulated. Recipients are stored masked
 * (the address is looked up again at send time) and previews never contain card messages or
 * addresses.
 */
export async function recordNotification(
  db: DbOrTx,
  input: {
    template: NotificationTemplate;
    orderId?: string | null;
    customRequestId?: string | null;
    phone: string;
    email?: string | null;
    preview: string;
  },
): Promise<void> {
  const preview = input.preview.slice(0, 240);
  await db.insert(s.notifications).values({
    channel: "whatsapp",
    template: input.template,
    orderId: input.orderId ?? null,
    customRequestId: input.customRequestId ?? null,
    recipientMasked: maskPhone(input.phone),
    status: "simulated",
    preview,
  });
  const email = input.email?.trim();
  if (!email) return;
  const env = getEnv();
  // `db` may be a transaction: settings are read on it (see loadSettings).
  const { notifications } = await loadSettings(db);
  const decision = env.isDemo
    ? { status: "simulated" as const, why: null }
    : !emailConfigured(env)
      ? {
          status: "skipped" as const,
          why: "Email sending is not set up (RESEND_API_KEY, EMAIL_FROM).",
        }
      : !notifications.email
        ? { status: "skipped" as const, why: "Email updates are switched off in Settings." }
        : notifications.simulate
          ? { status: "simulated" as const, why: null }
          : { status: "queued" as const, why: null };
  await db.insert(s.notifications).values({
    channel: "email",
    template: input.template,
    orderId: input.orderId ?? null,
    customRequestId: input.customRequestId ?? null,
    recipientMasked: maskEmail(email),
    status: decision.status,
    lastError: decision.why,
    preview,
  });
  if (decision.status === "queued") await scheduleEmailDelivery();
}
