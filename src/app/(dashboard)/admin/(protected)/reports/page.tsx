import type { Metadata } from "next";
import Link from "next/link";
import { BarTable, DailyBars } from "@/components/admin/settings/bars";
import { PageHeader, Panel, Stat } from "@/components/admin/ui";
import { Button, buttonClasses } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { getReport, resolveRange } from "@/features/admin/settings-queries";
import { ORDER_STATUS_LABELS, type OrderStatus } from "@/features/orders/domain/types";
import { addDays, businessDate, formatBusinessDate } from "@/features/scheduling/domain";
import { requireAdminPage } from "@/lib/auth/session";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: "Reports" };

const PROVIDER_LABEL = {
  mock: "Demonstration payments (simulated)",
  monime: "Monime",
  offline: "Recorded offline (cash, mobile money, bank)",
};
const PURPOSE_LABEL = {
  initial: "Initial payments (deposits and pay-in-full)",
  balance: "Balance payments",
  additional: "Additional payments",
  offline: "Recorded offline",
};

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  await requireAdminPage("reports.view");
  const params = await searchParams;
  const range = resolveRange(params.from, params.to);
  const report = await getReport(range);
  const today = businessDate(new Date());
  const query = `from=${range.from}&to=${range.to}`;
  const presets = [
    { label: "Last 7 days", from: addDays(today, -6) },
    { label: "Last 30 days", from: addDays(today, -29) },
    { label: "Last 90 days", from: addDays(today, -89) },
  ];
  const orders = report.orders;
  const activeDays = report.days.filter((d) => d.received > 0 || d.refunded > 0);

  return (
    <>
      <PageHeader
        title="Reports"
        description={`${formatBusinessDate(range.from)} to ${formatBusinessDate(range.to)}. Every figure is calculated from recorded orders and payments.`}
        actions={
          <a
            href={`/admin/reports/export?${query}`}
            className={buttonClasses({ variant: "outline", size: "sm" })}
          >
            Download CSV
          </a>
        }
      />

      <form
        method="get"
        className="border-border bg-surface mb-6 flex flex-wrap items-end gap-3 rounded-lg border p-4"
      >
        <Field label="From" htmlFor="from">
          <Input id="from" name="from" type="date" defaultValue={range.from} max={today} />
        </Field>
        <Field label="To" htmlFor="to">
          <Input id="to" name="to" type="date" defaultValue={range.to} max={today} />
        </Field>
        <Button type="submit" variant="outline">
          Show
        </Button>
        <div className="flex flex-wrap gap-x-4">
          {presets.map((p) => (
            <Link
              key={p.label}
              href={`/admin/reports?from=${p.from}&to=${today}`}
              className="text-primary inline-flex min-h-11 items-center underline underline-offset-4"
            >
              {p.label}
            </Link>
          ))}
        </div>
      </form>

      <section aria-labelledby="orders-heading" className="mb-8">
        <h2 id="orders-heading" className="font-display text-2xl italic">
          Orders placed
        </h2>
        <p className="text-muted mb-3 max-w-3xl text-sm">
          The value of orders customers placed in this period. This is not money received: an order
          counts here in full even if only a deposit has been paid. Cancelled, declined and expired
          orders are left out.
        </p>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Orders placed" value={orders.orders} />
          <Stat
            label="Order value placed"
            value={formatMoney(orders.value)}
            hint={`Includes ${formatMoney(orders.deliveryFees)} delivery fees, after ${formatMoney(orders.discounts)} discounts`}
          />
          <Stat
            label="Outstanding balances"
            value={formatMoney(orders.outstanding)}
            hint="Still owed today on the orders placed in this period"
            tone={orders.outstanding > 0 ? "attention" : "neutral"}
          />
          <Stat
            label="Average order value"
            value={orders.orders > 0 ? formatMoney(Math.round(orders.value / orders.orders)) : "—"}
          />
        </div>
      </section>

      <section aria-labelledby="money-heading" className="mb-8">
        <h2 id="money-heading" className="font-display text-2xl italic">
          Money collected
        </h2>
        <p className="text-muted mb-3 max-w-3xl text-sm">
          Verified payments and refunds recorded in this period, whenever the order was placed.
        </p>
        <div className="grid gap-4 sm:grid-cols-3">
          <Stat
            label="Payments received"
            value={formatMoney(report.received.amount)}
            hint={`${report.received.count} ${report.received.count === 1 ? "payment" : "payments"}`}
          />
          <Stat
            label="Refunds"
            value={formatMoney(report.refunded.amount)}
            hint={`${report.refunded.count} ${report.refunded.count === 1 ? "refund" : "refunds"}`}
          />
          <Stat
            label="Net collections"
            value={formatMoney(report.net)}
            hint="Payments received minus refunds"
          />
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Payments received by day" className="xl:col-span-2">
          {activeDays.length === 0 ? (
            <p className="text-muted py-6 text-center">No payments were recorded in this period.</p>
          ) : (
            <>
              <DailyBars
                days={report.days.map((d) => ({ day: d.day, value: d.received }))}
                label={`Payments received each day from ${formatBusinessDate(range.from)} to ${formatBusinessDate(range.to)}. The figures are in the table that follows.`}
              />
              <div className="text-muted mt-1 flex justify-between text-xs">
                <span>{formatBusinessDate(range.from, "short")}</span>
                <span>{formatBusinessDate(range.to, "short")}</span>
              </div>
              <details className="mt-3">
                <summary className="text-primary inline-flex min-h-11 cursor-pointer items-center underline underline-offset-4">
                  Daily figures as a table
                </summary>
                <div className="overflow-x-auto">
                  <table className="mt-2 w-full text-left text-[0.93rem]">
                    <caption className="sr-only">Payments received and refunds by day</caption>
                    <thead>
                      <tr className="text-muted text-xs tracking-wide uppercase">
                        <th scope="col" className="pb-2 font-medium">
                          Day
                        </th>
                        <th scope="col" className="pb-2 text-right font-medium">
                          Received
                        </th>
                        <th scope="col" className="pb-2 text-right font-medium">
                          Refunded
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeDays.map((d) => (
                        <tr key={d.day} className="border-border border-t">
                          <th scope="row" className="py-2 font-normal">
                            {formatBusinessDate(d.day, "short")}
                          </th>
                          <td className="py-2 text-right tabular-nums">
                            {formatMoney(d.received)}
                          </td>
                          <td className="py-2 text-right tabular-nums">
                            {formatMoney(d.refunded)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </>
          )}
        </Panel>

        <Panel title="Deposits and balance payments">
          <BarTable
            caption="Payments received by purpose"
            labelHeader="Payment"
            valueHeader="Received"
            empty="No payments were recorded in this period."
            rows={(Object.keys(PURPOSE_LABEL) as (keyof typeof PURPOSE_LABEL)[])
              .filter((k) => report.purposes[k] > 0)
              .map((k) => ({
                key: k,
                label: PURPOSE_LABEL[k],
                value: report.purposes[k],
                display: formatMoney(report.purposes[k]),
              }))}
          />
        </Panel>

        <Panel title="Collections by provider">
          <BarTable
            caption="Payments received by provider"
            labelHeader="Provider"
            detailHeader="Refunded"
            valueHeader="Received"
            tone="green"
            empty="No payments were recorded in this period."
            rows={(Object.keys(PROVIDER_LABEL) as (keyof typeof PROVIDER_LABEL)[])
              .filter((k) => report.providers[k] > 0 || report.providerRefunds[k] > 0)
              .map((k) => ({
                key: k,
                label: PROVIDER_LABEL[k],
                value: report.providers[k],
                display: formatMoney(report.providers[k]),
                detail: formatMoney(report.providerRefunds[k]),
              }))}
          />
        </Panel>

        <Panel title="Orders by status">
          <BarTable
            caption="Orders placed in this period by current status"
            labelHeader="Status"
            detailHeader="Order value"
            valueHeader="Orders"
            empty="No orders were placed in this period."
            rows={report.byStatus.map((r) => ({
              key: r.status,
              label: ORDER_STATUS_LABELS[r.status as OrderStatus] ?? r.status,
              value: r.orders,
              display: String(r.orders),
              detail: formatMoney(r.value),
            }))}
          />
          <p className="text-muted mt-3 text-sm">
            Includes cancelled, declined and expired orders so nothing is hidden.
          </p>
        </Panel>

        <Panel title="Delivery and collection">
          <BarTable
            caption="Orders by fulfilment method"
            labelHeader="Method"
            detailHeader="Order value"
            valueHeader="Orders"
            tone="gold"
            empty="No orders were placed in this period."
            rows={report.byFulfilment.map((r) => ({
              key: r.fulfilment,
              label: r.fulfilment === "delivery" ? "Delivery" : "Collection from the shop",
              value: r.orders,
              display: String(r.orders),
              detail: formatMoney(r.value),
            }))}
          />
        </Panel>

        <Panel title="Most ordered" className="xl:col-span-2">
          <BarTable
            caption="Most ordered products by quantity"
            labelHeader="Product"
            detailHeader="Order value"
            valueHeader="Quantity"
            empty="No products were ordered in this period."
            rows={report.topProducts.map((r) => ({
              key: r.name,
              label: r.name,
              value: r.quantity,
              display: String(r.quantity),
              detail: formatMoney(r.value),
            }))}
          />
        </Panel>
      </div>
    </>
  );
}
