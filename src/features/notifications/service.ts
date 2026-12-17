import "server-only";
import { schema as s, type DbOrTx } from "@/db/client";
import { maskPhone } from "@/lib/security/tokens";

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
 * Notifications are recorded, not sent. No WhatsApp, SMS or email leaves the
 * application until a channel is integrated and switched on; the admin screen
 * shows what would have gone out. Recipients are stored masked and previews
 * never contain card messages or addresses.
 */
export async function recordNotification(
  db: DbOrTx,
  input: {
    template: NotificationTemplate;
    orderId?: string | null;
    phone: string;
    preview: string;
  },
): Promise<void> {
  await db.insert(s.notifications).values({
    channel: "whatsapp",
    template: input.template,
    orderId: input.orderId ?? null,
    recipientMasked: maskPhone(input.phone),
    status: "simulated",
    preview: input.preview.slice(0, 240),
  });
}
