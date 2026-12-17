import type { Metadata } from "next";
import Link from "next/link";
import { formatDateTime } from "@/components/admin/ops/format";
import {
  isOpenRefund,
  RefundResolve,
  refundStatusLabel,
} from "@/components/admin/ops/refund-resolve";
import { DataTable, PageHeader, Panel, type Column } from "@/components/admin/ui";
import { Badge, OrderStatusBadge } from "@/components/ui/badge";
import { Notice } from "@/components/ui/misc";
import { getEnv } from "@/config/env";
import { listRefunds } from "@/features/admin/ops-queries";
import { requireAdminPage } from "@/lib/auth/session";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: "Refunds" };

type RefundRow = Awaited<ReturnType<typeof listRefunds>>[number];

const orderLink = (row: RefundRow) => (
  <Link
    href={`/admin/orders/${row.refund.orderId}`}
    className="text-primary inline-flex min-h-11 items-center font-semibold underline-offset-4 hover:underline md:min-h-0"
  >
    {row.orderReference}
  </Link>
);

export default async function AdminRefundsPage() {
  await requireAdminPage("refunds.manage");
  const simulated = getEnv().PAYMENT_MODE === "mock";
  const rows = await listRefunds();
  const open = rows.filter((r) => isOpenRefund(r.refund.status));
  const resolved = rows.filter((r) => !isOpenRefund(r.refund.status));

  const columns: Column<RefundRow>[] = [
    { key: "order", header: "Order", primary: true, cell: orderLink },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      cell: (r) => formatMoney(r.refund.amount),
    },
    { key: "reason", header: "Reason", cell: (r) => r.refund.reason },
    {
      key: "status",
      header: "Outcome",
      cell: (r) => (
        <Badge tone={r.refund.status === "completed" ? "success" : "neutral"}>
          {refundStatusLabel(r.refund.status)}
        </Badge>
      ),
    },
    {
      key: "how",
      header: "Sent by",
      cell: (r) => [r.refund.method, r.refund.reference].filter(Boolean).join(" · ") || "—",
    },
    { key: "reviewed", header: "Reviewed by", cell: (r) => r.refund.reviewedBy ?? "—" },
    { key: "date", header: "Updated", cell: (r) => formatDateTime(r.refund.updatedAt) },
  ];

  return (
    <>
      <PageHeader
        title="Refunds"
        description="Refund requests waiting for a decision, and those already resolved. Declined or cancelled paid orders open a request automatically."
      />

      {simulated ? (
        <Notice tone="info" className="mb-6">
          Demonstration: approving a refund simulates the transfer. No money moves.
        </Notice>
      ) : (
        <Notice tone="info" className="mb-6">
          Send the refund from the Monime dashboard first, then record how it was sent and its
          reference here.
        </Notice>
      )}

      <Panel title={`Awaiting a decision (${open.length})`} className="mb-6">
        {open.length === 0 ? (
          <p className="text-muted">No refund requests are waiting.</p>
        ) : (
          <ul className="divide-border -my-5 divide-y">
            {open.map((row) => {
              const held = row.amountPaid - row.amountRefunded;
              return (
                <li key={row.refund.id} className="grid gap-4 py-5 lg:grid-cols-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {orderLink(row)}
                      <OrderStatusBadge status={row.orderStatus} />
                    </div>
                    <p className="font-display text-wine text-3xl tabular-nums">
                      {formatMoney(row.refund.amount)}
                    </p>
                    <p>{row.refund.reason}</p>
                    <p className="text-muted mt-1 text-sm">
                      {row.purchaser.name} · {formatMoney(held)} currently held for this order
                    </p>
                    <p className="text-muted text-xs">
                      Requested {formatDateTime(row.refund.createdAt)}
                      {row.refund.requestedBy ? ` by ${row.refund.requestedBy}` : ""}
                    </p>
                  </div>
                  <RefundResolve refundId={row.refund.id} simulated={simulated} />
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      <Panel title="Resolved" padded={false}>
        <DataTable
          columns={columns}
          rows={resolved}
          rowKey={(r) => r.refund.id}
          caption="Resolved refund requests"
          empty="No refunds have been resolved yet."
        />
      </Panel>
    </>
  );
}
