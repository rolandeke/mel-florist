import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/action-form";
import { formatDateTime } from "@/components/admin/settings/format";
import { DataTable, PageHeader, Panel, type Column } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/field";
import { Notice } from "@/components/ui/misc";
import { getEnv } from "@/config/env";
import { emailConfigured } from "@/features/notifications/email";
import { saveNotificationsAction } from "@/features/admin/settings-actions";
import { getRecentNotifications } from "@/features/admin/settings-queries";
import { getSettings } from "@/features/settings/service";
import { requireAdminPage } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Notifications" };

type Row = Awaited<ReturnType<typeof getRecentNotifications>>[number];

const CHANNEL = { whatsapp: "WhatsApp", email: "Email", sms: "SMS" };
const STATUS: Record<
  Row["status"],
  { label: string; tone: "neutral" | "success" | "warning" | "error" | "info" }
> = {
  simulated: { label: "Simulated — not sent", tone: "info" },
  queued: { label: "Queued", tone: "warning" },
  sending: { label: "Sending", tone: "warning" },
  sent: { label: "Sent", tone: "success" },
  failed: { label: "Failed", tone: "error" },
  skipped: { label: "Skipped", tone: "neutral" },
};

export default async function NotificationSettingsPage() {
  await requireAdminPage("settings.manage");
  const env = getEnv();
  const demo = env.isDemo;
  const emailReady = emailConfigured(env);
  const [{ notifications }, log] = await Promise.all([getSettings(), getRecentNotifications()]);

  const columns: Column<Row>[] = [
    {
      key: "template",
      header: "Message",
      primary: true,
      cell: (r) => (
        <span>
          <span className="block">{r.template.replace(/_/g, " ")}</span>
          {r.preview && <span className="text-muted block text-sm font-normal">{r.preview}</span>}
          {r.lastError && r.status !== "sent" && (
            <span className="text-muted block text-xs font-normal">{r.lastError}</span>
          )}
        </span>
      ),
    },
    { key: "channel", header: "Channel", cell: (r) => CHANNEL[r.channel] },
    { key: "to", header: "To", cell: (r) => r.recipientMasked },
    { key: "order", header: "Order", cell: (r) => r.orderReference ?? "—" },
    {
      key: "status",
      header: "Status",
      cell: (r) => <Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge>,
    },
    { key: "at", header: "When", cell: (r) => formatDateTime(r.createdAt) },
  ];

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Order updates for customers: payment received, order confirmed, ready, on its way."
        back={{ href: "/admin/settings", label: "Settings" }}
      />

      {demo && (
        <Notice title="Messages are simulated in this demonstration" className="mb-6">
          Nothing is sent to anyone. No WhatsApp message, email or SMS leaves the system; each
          message is written to the log below so you can see what a customer would receive.
        </Notice>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Panel title="Channels">
          <ActionForm
            action={saveNotificationsAction}
            submitLabel="Save preferences"
            className="space-y-2"
          >
            <Checkbox
              id="whatsapp"
              name="whatsapp"
              defaultChecked={notifications.whatsapp}
              label="WhatsApp updates"
              description="Sent only to customers who agreed to WhatsApp messages."
            />
            <Checkbox
              id="email"
              name="email"
              defaultChecked={notifications.email}
              label="Email updates"
              description={
                demo
                  ? "Sent only to customers who gave an email address."
                  : emailReady
                    ? "Sent through Resend to customers who gave an email address and did not opt out."
                    : "Not set up yet: add RESEND_API_KEY and EMAIL_FROM to the site's settings."
              }
            />
            <Checkbox
              id="sms"
              name="sms"
              defaultChecked={notifications.sms}
              label="SMS updates"
              description="Sent only to customers who agreed to text messages."
            />
            <Checkbox
              id="simulate"
              name="simulate"
              defaultChecked={demo ? true : notifications.simulate}
              disabled={demo}
              label="Simulate instead of sending"
              description={
                demo
                  ? "Always on in the demonstration."
                  : "When on, messages are logged but not delivered."
              }
            />
            <p className="text-muted pb-2 text-sm">
              Email is delivered once it is set up and switched on here, with simulation off.
              WhatsApp and SMS record your preference only: no provider is connected for them yet.
            </p>
          </ActionForm>
        </Panel>

        <Panel title="Recent messages" padded={false}>
          <DataTable
            columns={columns}
            rows={log}
            rowKey={(r) => r.id}
            empty="No messages have been logged yet."
            caption="Most recent customer notifications"
          />
        </Panel>
      </div>
    </>
  );
}
