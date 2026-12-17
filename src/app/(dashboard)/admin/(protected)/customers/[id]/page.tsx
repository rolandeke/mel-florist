import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDate, formatDateTime, fulfilmentLabel } from "@/components/admin/ops/format";
import { DataTable, PageHeader, Panel, Stat, type Column } from "@/components/admin/ui";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/ui/badge";
import { getCustomer } from "@/features/admin/ops-queries";
import { netPaid, outstanding, type OrderRow } from "@/features/orders/services/core";
import { formatBusinessDate } from "@/features/scheduling/domain";
import { can } from "@/lib/auth/permissions";
import { requireAdminPage } from "@/lib/auth/session";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: "Customer" };

const OPEN = [
  "AWAITING_CONFIRMATION",
  "CONFIRMED",
  "PREPARING",
  "READY_FOR_PICKUP",
  "READY_FOR_DISPATCH",
  "OUT_FOR_DELIVERY",
];

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-1.5">
      <dt className="text-muted shrink-0 text-sm">{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}

export default async function AdminCustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdminPage("customers.view");
  const { id } = await params;
  const data = await getCustomer(id);
  if (!data) notFound();
  const { customer, orders, addresses, requests } = data;
  const seeOrders = can(session.role, "orders.view");
  const seeRequests = can(session.role, "requests.manage");

  const paid = orders.reduce((sum, o) => sum + netPaid(o), 0);
  const owed = orders
    .filter((o) => OPEN.includes(o.status))
    .reduce((sum, o) => sum + outstanding(o), 0);
  const channels = [
    customer.notifyWhatsapp ? "WhatsApp" : null,
    customer.notifyEmail ? "Email" : null,
    customer.notifySms ? "SMS" : null,
  ].filter(Boolean);

  const columns: Column<OrderRow>[] = [
    {
      key: "order",
      header: "Order",
      primary: true,
      cell: (o) =>
        seeOrders ? (
          <Link
            href={`/admin/orders/${o.id}`}
            className="text-primary inline-flex min-h-11 items-center font-semibold underline-offset-4 hover:underline md:min-h-0"
          >
            {o.reference}
          </Link>
        ) : (
          <span className="font-semibold">{o.reference}</span>
        ),
    },
    { key: "placed", header: "Placed", cell: (o) => formatDateTime(o.createdAt) },
    {
      key: "fulfilment",
      header: "Fulfilment",
      cell: (o) =>
        `${fulfilmentLabel(o.fulfilment)} · ${formatBusinessDate(o.fulfilmentDate, "short")}`,
    },
    { key: "for", header: "Recipient", cell: (o) => o.recipient.name },
    { key: "total", header: "Order value", align: "right", cell: (o) => formatMoney(o.total) },
    { key: "paid", header: "Net paid", align: "right", cell: (o) => formatMoney(netPaid(o)) },
    { key: "status", header: "Status", cell: (o) => <OrderStatusBadge status={o.status} /> },
    {
      key: "payment",
      header: "Payment",
      cell: (o) => <PaymentStatusBadge status={o.paymentStatus} />,
    },
  ];

  return (
    <>
      <PageHeader
        title={customer.name}
        description={`Customer since ${formatDate(customer.createdAt)} · ${customer.userId ? "registered account" : "guest"}`}
        back={{ href: "/admin/customers", label: "All customers" }}
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label="Orders" value={orders.length} />
        <Stat label="Net paid" value={formatMoney(paid)} hint="Verified payments less refunds" />
        <Stat
          label="Outstanding on open orders"
          value={formatMoney(owed)}
          tone={owed > 0 ? "attention" : "neutral"}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="grid min-w-0 content-start gap-6">
          <Panel title="Contact">
            <dl>
              <Row label="Phone">{customer.phone}</Row>
              <Row label="WhatsApp">{customer.whatsapp ?? "—"}</Row>
              <Row label="Email">
                <span className="break-all">{customer.email ?? "—"}</span>
              </Row>
              <Row label="Order updates by">{channels.join(", ") || "None agreed"}</Row>
              <Row label="Marketing">{customer.marketingOptIn ? "Opted in" : "Not opted in"}</Row>
            </dl>
            {customer.notes && (
              <p className="border-border mt-3 border-t pt-3 text-sm whitespace-pre-line">
                {customer.notes}
              </p>
            )}
          </Panel>

          <Panel title="Saved addresses">
            {addresses.length === 0 ? (
              <p className="text-muted">No saved addresses.</p>
            ) : (
              <ul className="divide-border -my-3 divide-y">
                {addresses.map((address) => (
                  <li key={address.id} className="py-3">
                    <p className="font-medium">{address.label}</p>
                    <p className="text-sm">
                      {address.recipientName}
                      {address.phone ? ` · ${address.phone}` : ""}
                    </p>
                    <p className="text-muted text-sm">
                      {address.address}
                      {address.landmark ? ` (${address.landmark})` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {requests.length > 0 && (
            <Panel title="Custom requests">
              <ul className="space-y-2">
                {requests.map((request) => (
                  <li key={request.id} className="flex items-center justify-between gap-3">
                    {seeRequests ? (
                      <Link
                        href={`/admin/custom-orders/${request.id}`}
                        className="text-primary inline-flex min-h-11 items-center font-medium underline underline-offset-4"
                      >
                        {request.reference}
                      </Link>
                    ) : (
                      <span className="font-medium">{request.reference}</span>
                    )}
                    <span className="text-muted text-sm">
                      {request.status} · {formatDate(request.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>

        <Panel title="Order history" padded={false} className="min-w-0 self-start">
          <DataTable
            columns={columns}
            rows={orders}
            rowKey={(o) => o.id}
            caption={`Orders placed by ${customer.name}`}
            empty="This customer has not placed an order yet."
          />
        </Panel>
      </div>
    </>
  );
}
