import type { Metadata } from "next";
import Link from "next/link";
import {
  ATTEMPT_STATUS_LABELS,
  formatDateTime,
  isDateParam,
  isOfflineMethod,
  methodLabel,
  pageParam,
  param,
  PURPOSE_LABELS,
} from "@/components/admin/ops/format";
import { Pagination } from "@/components/admin/ops/pagination";
import { DataTable, PageHeader, Panel, Stat, type Column } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import {
  getPaymentsNeedingAttention,
  listPayments,
  listUnsettledAttempts,
  PAGE_SIZE,
} from "@/features/admin/ops-queries";
import { can } from "@/lib/auth/permissions";
import { requireAdminPage } from "@/lib/auth/session";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: "Payments" };

type PaymentRow = Awaited<ReturnType<typeof listPayments>>["rows"][number];
type AttemptRow = Awaited<ReturnType<typeof listUnsettledAttempts>>[number];

export default async function AdminPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireAdminPage("payments.view");
  const sp = await searchParams;
  const provider = param(sp.provider);
  const type = param(sp.type);
  const from = param(sp.from);
  const to = param(sp.to);
  const filters = {
    q: param(sp.q),
    provider: ["mock", "monime", "offline"].includes(provider) ? provider : "",
    type: type === "payment" || type === "refund" ? type : "",
    from: isDateParam(from) ? from : "",
    to: isDateParam(to) ? to : "",
    page: pageParam(sp.page),
  };
  const filtered = Boolean(
    filters.q || filters.provider || filters.type || filters.from || filters.to,
  );
  const [ledger, attempts, attention] = await Promise.all([
    listPayments(filters),
    listUnsettledAttempts(),
    getPaymentsNeedingAttention(),
  ]);
  const seeOrders = can(session.role, "orders.view");
  const orderLink = (id: string | null, reference: string | null) =>
    !reference ? (
      "—"
    ) : seeOrders && id ? (
      <Link
        href={`/admin/orders/${id}`}
        className="text-primary inline-flex min-h-11 items-center font-semibold underline-offset-4 hover:underline md:min-h-0"
      >
        {reference}
      </Link>
    ) : (
      <span className="font-semibold">{reference}</span>
    );

  const columns: Column<PaymentRow>[] = [
    {
      key: "order",
      header: "Order",
      primary: true,
      cell: (r) => orderLink(r.orderId, r.orderReference),
    },
    {
      key: "reference",
      header: "Payment reference",
      cell: (r) => (
        <span className="break-all">{r.attemptReference ?? r.txn.providerRef ?? "—"}</span>
      ),
    },
    {
      key: "kind",
      header: "Type",
      cell: (r) =>
        r.txn.type === "refund"
          ? "Refund"
          : r.purpose
            ? (PURPOSE_LABELS[r.purpose] ?? r.purpose)
            : isOfflineMethod(r.txn.method)
              ? "Offline payment"
              : "Payment",
    },
    {
      key: "required",
      header: "Required initial payment",
      align: "right",
      cell: (r) => formatMoney(r.minimumDue),
    },
    {
      key: "amount",
      header: "Amount received",
      align: "right",
      cell: (r) =>
        r.txn.type === "refund" ? `−${formatMoney(r.txn.amount)}` : formatMoney(r.txn.amount),
    },
    {
      key: "balance",
      header: "Remaining balance",
      align: "right",
      cell: (r) => formatMoney(Math.max(r.orderTotal - (r.amountPaid - r.amountRefunded), 0)),
    },
    {
      key: "provider",
      header: "Provider",
      cell: (r) => (
        <Badge tone={isOfflineMethod(r.txn.method) ? "warning" : "neutral"}>
          {methodLabel(r.txn.method)}
        </Badge>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (r) =>
        r.txn.type === "refund" ? (
          <Badge tone="neutral">Refunded</Badge>
        ) : (
          <Badge tone="success">
            {isOfflineMethod(r.txn.method) ? "Recorded by staff" : "Verified"}
          </Badge>
        ),
    },
    { key: "date", header: "Date", cell: (r) => formatDateTime(r.txn.createdAt) },
  ];

  const attemptColumns: Column<AttemptRow>[] = [
    {
      key: "order",
      header: "Order",
      primary: true,
      cell: (r) => orderLink(r.orderId, r.orderReference),
    },
    {
      key: "reference",
      header: "Payment reference",
      cell: (r) => <span className="break-all">{r.attempt.reference}</span>,
    },
    {
      key: "kind",
      header: "Type",
      cell: (r) => PURPOSE_LABELS[r.attempt.purpose] ?? r.attempt.purpose,
    },
    {
      key: "amount",
      header: "Amount requested",
      align: "right",
      cell: (r) => formatMoney(r.attempt.amount),
    },
    { key: "provider", header: "Provider", cell: (r) => methodLabel(r.attempt.provider) },
    {
      key: "status",
      header: "Status",
      cell: (r) => (
        <>
          <Badge
            tone={
              r.attempt.status === "FAILED"
                ? "error"
                : r.attempt.status === "PENDING" || r.attempt.status === "CREATED"
                  ? "warning"
                  : "neutral"
            }
          >
            {ATTEMPT_STATUS_LABELS[r.attempt.status] ?? r.attempt.status}
          </Badge>
          {r.attempt.failureReason && (
            <span className="text-muted mt-1 block text-xs">{r.attempt.failureReason}</span>
          )}
        </>
      ),
    },
    { key: "date", header: "Started", cell: (r) => formatDateTime(r.attempt.createdAt) },
  ];

  const attentionCount = attention.orders.length + attention.events.length;

  return (
    <>
      <PageHeader
        title="Payments"
        description="The ledger of verified money in and out. Only entries here count as received; a started or returned checkout does not."
      />

      <Panel title="Needs attention" className={attentionCount > 0 ? "border-accent mb-6" : "mb-6"}>
        {attentionCount === 0 ? (
          <p className="text-muted">No payment discrepancies are waiting for review.</p>
        ) : (
          <div className="grid gap-5">
            {attention.orders.length > 0 && (
              <div>
                <h3 className="eyebrow mb-2">Orders flagged for review</h3>
                <ul className="divide-border border-border divide-y rounded-md border">
                  {attention.orders.map((o) => (
                    <li key={o.id} className="px-4 py-3">
                      <p>{orderLink(o.id, o.reference)}</p>
                      <p className="text-sm">
                        {o.reviewNote ?? "A payment on this order was flagged."}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {attention.events.length > 0 && (
              <div>
                <h3 className="eyebrow mb-2">Flagged or rejected provider events</h3>
                <ul className="divide-border border-border divide-y rounded-md border">
                  {attention.events.map((row) => (
                    <li key={row.event.id} className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {orderLink(row.orderId, row.orderReference)}
                        <Badge tone={row.event.outcome === "rejected" ? "error" : "warning"}>
                          {row.event.outcome === "rejected" ? "Rejected" : "Flagged"}
                        </Badge>
                        <span className="text-muted text-xs">
                          {methodLabel(row.event.provider)} · {row.event.type} ·{" "}
                          {formatDateTime(row.event.receivedAt)}
                        </span>
                      </div>
                      <p className="text-sm">{row.event.note ?? "No detail was recorded."}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Panel>

      <Panel className="mb-6">
        <form method="get" action="/admin/payments" role="search" aria-label="Filter payments">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Field label="Order reference" htmlFor="pay-q">
              <Input
                id="pay-q"
                name="q"
                type="search"
                defaultValue={filters.q}
                maxLength={40}
                placeholder="e.g. MF-1024"
              />
            </Field>
            <Field label="Provider" htmlFor="pay-provider">
              <Select id="pay-provider" name="provider" defaultValue={filters.provider}>
                <option value="">Any provider</option>
                <option value="monime">Monime</option>
                <option value="mock">Mock provider (demo)</option>
                <option value="offline">Offline (recorded by staff)</option>
              </Select>
            </Field>
            <Field label="Entry type" htmlFor="pay-type">
              <Select id="pay-type" name="type" defaultValue={filters.type}>
                <option value="">Payments and refunds</option>
                <option value="payment">Payments only</option>
                <option value="refund">Refunds only</option>
              </Select>
            </Field>
            <Field label="From" htmlFor="pay-from">
              <Input id="pay-from" name="from" type="date" defaultValue={filters.from} />
            </Field>
            <Field label="To" htmlFor="pay-to">
              <Input id="pay-to" name="to" type="date" defaultValue={filters.to} />
            </Field>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button type="submit" size="sm">
              Apply filters
            </Button>
            {filtered && (
              <Link
                href="/admin/payments"
                className={buttonClasses({ variant: "ghost", size: "sm" })}
              >
                Clear
              </Link>
            )}
          </div>
        </form>
      </Panel>

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Stat
          label={filtered ? "Payments received (filtered)" : "Payments received (all time)"}
          value={formatMoney(ledger.received)}
        />
        <Stat label="Refunds" value={formatMoney(ledger.refunded)} />
        <Stat
          label="Net collections"
          value={formatMoney(ledger.received - ledger.refunded)}
          hint="Payments received less refunds"
        />
      </div>

      <Panel title="Ledger" padded={false} className="mb-6">
        <DataTable
          columns={columns}
          rows={ledger.rows}
          rowKey={(r) => r.txn.id}
          caption="Verified payments and refunds"
          empty={filtered ? "No ledger entries match these filters." : "No payments yet."}
        />
        <Pagination
          base="/admin/payments"
          params={{
            q: filters.q,
            provider: filters.provider,
            type: filters.type,
            from: filters.from,
            to: filters.to,
          }}
          page={filters.page}
          total={ledger.total}
          pageSize={PAGE_SIZE}
        />
        <p className="text-muted border-border border-t px-4 py-3 text-xs">
          “Required initial payment” and “Remaining balance” describe the order as it stands now.
        </p>
      </Panel>

      <Panel title="Attempts that did not complete" padded={false}>
        <DataTable
          columns={attemptColumns}
          rows={attempts}
          rowKey={(r) => r.attempt.id}
          caption="Most recent payment attempts that are pending, failed, cancelled or expired"
          empty="Every payment attempt so far has completed."
        />
        <p className="text-muted border-border border-t px-4 py-3 text-xs">
          The 15 most recent. None of these amounts has been received.
        </p>
      </Panel>
    </>
  );
}
