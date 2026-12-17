import type { Metadata } from "next";
import Link from "next/link";
import {
  formatDateTime,
  fulfilmentLabel,
  isDateParam,
  pageParam,
  param,
} from "@/components/admin/ops/format";
import { Pagination } from "@/components/admin/ops/pagination";
import { DataTable, PageHeader, Panel, type Column } from "@/components/admin/ui";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { listOrders, PAGE_SIZE } from "@/features/admin/ops-queries";
import {
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUSES,
  PAYMENT_STATUS_LABELS,
} from "@/features/orders/domain/types";
import { outstanding, type OrderRow } from "@/features/orders/services/core";
import { formatBusinessDate } from "@/features/scheduling/domain";
import { requireAdminPage } from "@/lib/auth/session";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: "Orders" };

const STATUS_OPTIONS = ORDER_STATUSES.filter((status) => status !== "DRAFT");

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage("orders.view");
  const sp = await searchParams;
  const status = param(sp.status);
  const payment = param(sp.payment);
  const date = param(sp.date);
  const method = param(sp.method);
  const filters = {
    q: param(sp.q),
    status: STATUS_OPTIONS.some((v) => v === status) ? status : "",
    payment: PAYMENT_STATUSES.some((v) => v === payment) ? payment : "",
    date: isDateParam(date) ? date : "",
    method: method === "collection" || method === "delivery" ? method : "",
    page: pageParam(sp.page),
  };
  const { rows, total } = await listOrders(filters);
  const filtered = Boolean(
    filters.q || filters.status || filters.payment || filters.date || filters.method,
  );

  const columns: Column<OrderRow>[] = [
    {
      key: "order",
      header: "Order",
      primary: true,
      cell: (o) => (
        <Link
          href={`/admin/orders/${o.id}`}
          className="text-primary inline-flex min-h-11 items-center font-semibold underline-offset-4 hover:underline md:min-h-0"
        >
          {o.reference}
        </Link>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      cell: (o) => (
        <>
          {o.purchaser.name}
          <span className="text-muted block text-xs">{o.purchaser.phone}</span>
        </>
      ),
    },
    {
      key: "fulfilment",
      header: "Fulfilment",
      cell: (o) => (
        <>
          {fulfilmentLabel(o.fulfilment)}
          <span className="text-muted block text-xs">
            {formatBusinessDate(o.fulfilmentDate, "short")}
            {o.slotLabel ? ` · ${o.slotLabel}` : ""}
          </span>
        </>
      ),
    },
    { key: "total", header: "Order value", align: "right", cell: (o) => formatMoney(o.total) },
    {
      key: "owed",
      header: "Still to pay",
      align: "right",
      cell: (o) => formatMoney(outstanding(o)),
    },
    { key: "status", header: "Status", cell: (o) => <OrderStatusBadge status={o.status} /> },
    {
      key: "payment",
      header: "Payment",
      cell: (o) => <PaymentStatusBadge status={o.paymentStatus} />,
    },
    { key: "placed", header: "Placed", cell: (o) => formatDateTime(o.createdAt) },
  ];

  return (
    <>
      <PageHeader
        title="Orders"
        description="Search and filter every order. Open one to confirm it, move it along or take a payment."
      />

      <Panel className="mb-6">
        <form method="get" action="/admin/orders" role="search" aria-label="Filter orders">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Field label="Search" htmlFor="orders-q" className="sm:col-span-2 lg:col-span-1">
              <Input
                id="orders-q"
                name="q"
                type="search"
                defaultValue={filters.q}
                maxLength={80}
                placeholder="Reference, name or phone"
              />
            </Field>
            <Field label="Status" htmlFor="orders-status">
              <Select id="orders-status" name="status" defaultValue={filters.status}>
                <option value="">Any status</option>
                {STATUS_OPTIONS.map((value) => (
                  <option key={value} value={value}>
                    {ORDER_STATUS_LABELS[value]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Payment status" htmlFor="orders-payment">
              <Select id="orders-payment" name="payment" defaultValue={filters.payment}>
                <option value="">Any payment status</option>
                {PAYMENT_STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {PAYMENT_STATUS_LABELS[value]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Fulfilment date" htmlFor="orders-date">
              <Input id="orders-date" name="date" type="date" defaultValue={filters.date} />
            </Field>
            <Field label="Fulfilment method" htmlFor="orders-method">
              <Select id="orders-method" name="method" defaultValue={filters.method}>
                <option value="">Collection or delivery</option>
                <option value="collection">Collection</option>
                <option value="delivery">Delivery</option>
              </Select>
            </Field>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button type="submit" size="sm">
              Apply filters
            </Button>
            {filtered && (
              <Link
                href="/admin/orders"
                className={buttonClasses({ variant: "ghost", size: "sm" })}
              >
                Clear
              </Link>
            )}
          </div>
        </form>
      </Panel>

      <Panel padded={false}>
        <p className="text-muted border-border border-b px-4 py-3 text-sm" role="status">
          {total} order{total === 1 ? "" : "s"}
          {filtered ? " match these filters" : ""}
        </p>
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(o) => o.id}
          caption="Orders"
          empty={filtered ? "No orders match these filters." : "No orders have been placed yet."}
        />
        <Pagination
          base="/admin/orders"
          params={{
            q: filters.q,
            status: filters.status,
            payment: filters.payment,
            date: filters.date,
            method: filters.method,
          }}
          page={filters.page}
          total={total}
          pageSize={PAGE_SIZE}
        />
      </Panel>
    </>
  );
}
