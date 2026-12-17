import type { Metadata } from "next";
import Link from "next/link";
import { CollectionsChart } from "@/components/admin/ops/collections-chart";
import { formatDateTime, fulfilmentLabel, param } from "@/components/admin/ops/format";
import { DataTable, Panel, Stat, type Column } from "@/components/admin/ui";
import { Badge, OrderStatusBadge, PaymentStatusBadge } from "@/components/ui/badge";
import { ArrowLink, Notice } from "@/components/ui/misc";
import { getOverview, type Overview } from "@/features/admin/ops-queries";
import { outstanding } from "@/features/orders/services/core";
import { formatBusinessDate } from "@/features/scheduling/domain";
import { can } from "@/lib/auth/permissions";
import { requireAdminPage } from "@/lib/auth/session";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: "Overview" };

type RecentOrder = Overview["recent"][number];

function greeting(now: Date): string {
  const hour = now.getUTCHours();
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

export default async function AdminOverviewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireAdminPage("dashboard.view");
  const denied = param((await searchParams).denied) === "1";
  const now = new Date();
  const data = await getOverview(now);
  const { counts, money } = data;
  const firstName = session.name.split(/[\s(]/)[0] || session.name;
  const seeOrders = can(session.role, "orders.view");
  const seePayments = can(session.role, "payments.view");
  const seeInventory = can(session.role, "inventory.manage");

  const recentColumns: Column<RecentOrder>[] = [
    {
      key: "order",
      header: "Order",
      primary: true,
      cell: (o) =>
        seeOrders ? (
          <Link
            href={`/admin/orders/${o.id}`}
            className="text-primary font-semibold underline-offset-4 hover:underline"
          >
            {o.reference}
          </Link>
        ) : (
          <span className="font-semibold">{o.reference}</span>
        ),
    },
    {
      key: "items",
      header: "Arrangement",
      cell: (o) => (
        <span className="font-display text-lg italic">
          {o.itemNames[0] ?? "—"}
          {o.itemNames.length > 1 && (
            <span className="text-muted font-sans text-xs not-italic">
              {" "}
              +{o.itemNames.length - 1} more
            </span>
          )}
        </span>
      ),
    },
    { key: "customer", header: "Customer", cell: (o) => o.purchaser.name },
    {
      key: "value",
      header: "Order value",
      align: "right",
      cell: (o) => formatMoney(o.total),
    },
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
  ];

  return (
    <>
      <div className="mb-7">
        <h1 className="display-italic text-4xl leading-tight sm:text-[2.75rem]">
          {greeting(now)}, {firstName}
        </h1>
        <p className="text-muted mt-1">
          Here is what is happening at the shop on {formatBusinessDate(data.today)}.
        </p>
      </div>

      {denied && (
        <Notice tone="warning" className="mb-6">
          Your account does not have access to that page.
        </Notice>
      )}

      <section aria-labelledby="today-heading" className="mb-8">
        <h2 id="today-heading" className="font-display mb-3 text-3xl italic">
          Today
        </h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          <Stat
            label="New orders today"
            value={counts.newToday}
            href={seeOrders ? "/admin/orders" : undefined}
          />
          <Stat
            label="Awaiting initial payment"
            value={counts.awaitingPayment}
            hint="Not secured — no payment verified yet"
            href={seeOrders ? "/admin/orders?status=AWAITING_PAYMENT" : undefined}
          />
          <Stat
            label="Awaiting confirmation"
            value={counts.awaitingConfirmation}
            hint="Paid and waiting for you"
            tone={counts.awaitingConfirmation > 0 ? "attention" : "neutral"}
            href={seeOrders ? "/admin/orders?status=AWAITING_CONFIRMATION" : undefined}
          />
          <Stat
            label="Preparing"
            value={counts.preparing}
            href={seeOrders ? "/admin/orders?status=PREPARING" : undefined}
          />
          <Stat
            label="Ready"
            value={counts.ready}
            hint={`${counts.readyForPickup} for pickup · ${counts.readyForDispatch} for dispatch`}
            href={can(session.role, "deliveries.manage") ? "/admin/deliveries" : undefined}
          />
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Stat
            label="Payments collected today"
            value={formatMoney(money.receivedToday)}
            hint={
              money.refundedToday > 0
                ? `Verified payments. ${formatMoney(money.refundedToday)} refunded today.`
                : "Verified payments received today, before refunds"
            }
            href={seePayments ? "/admin/payments" : undefined}
          />
          <Stat
            label="Outstanding balances"
            value={formatMoney(money.outstanding)}
            hint={`Still to collect on ${money.outstandingOrders} open order${money.outstandingOrders === 1 ? "" : "s"} — not yet received`}
            href={seeOrders ? "/admin/orders?payment=DEPOSIT_PAID" : undefined}
          />
        </div>
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-6">
          <Panel
            title="Recent orders"
            padded={false}
            action={seeOrders ? <ArrowLink href="/admin/orders">View all orders</ArrowLink> : null}
          >
            <DataTable
              columns={recentColumns}
              rows={data.recent}
              rowKey={(o) => o.id}
              caption="Most recent orders"
              empty="No orders have been placed yet."
            />
          </Panel>

          <Panel title="Collections, last 7 days">
            <dl className="mb-5 grid grid-cols-2 gap-x-4 gap-y-3 lg:grid-cols-4">
              <div>
                <dt className="text-muted text-xs">Payments received</dt>
                <dd className="font-display text-wine text-2xl tabular-nums">
                  {formatMoney(money.weekReceived)}
                </dd>
              </div>
              <div>
                <dt className="text-muted text-xs">Refunds</dt>
                <dd className="font-display text-wine text-2xl tabular-nums">
                  {formatMoney(money.weekRefunded)}
                </dd>
              </div>
              <div>
                <dt className="text-muted text-xs">Net collections</dt>
                <dd className="font-display text-wine text-2xl tabular-nums">
                  {formatMoney(money.weekNet)}
                </dd>
              </div>
              <div>
                <dt className="text-muted text-xs">Value of orders placed</dt>
                <dd className="font-display text-muted text-2xl tabular-nums">
                  {formatMoney(money.weekOrderValue)}
                </dd>
              </div>
            </dl>
            <CollectionsChart days={data.days} />
            <p className="text-muted mt-4 text-xs">
              Collections are verified payments in the ledger. The value of orders placed (
              {money.weekOrderCount} in this period) includes unpaid, cancelled and expired orders
              and is not money received.
            </p>
          </Panel>
        </div>

        <div className="grid min-w-0 content-start gap-6">
          <Panel
            title="Coming up"
            action={
              can(session.role, "deliveries.manage") ? (
                <ArrowLink href="/admin/deliveries">Schedule</ArrowLink>
              ) : null
            }
          >
            {data.upcoming.length === 0 ? (
              <p className="text-muted">No confirmed or in-progress orders are scheduled.</p>
            ) : (
              <ul className="divide-border -my-3 divide-y">
                {data.upcoming.map((o) => (
                  <li key={o.id} className="flex items-start justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="font-medium">
                        {seeOrders ? (
                          <Link
                            href={`/admin/orders/${o.id}`}
                            className="text-primary underline-offset-4 hover:underline"
                          >
                            {o.reference}
                          </Link>
                        ) : (
                          o.reference
                        )}{" "}
                        <span className="text-muted font-normal">
                          · {fulfilmentLabel(o.fulfilment)}
                        </span>
                      </p>
                      <p className="text-muted text-sm">
                        {o.fulfilmentDate === data.today
                          ? "Today"
                          : formatBusinessDate(o.fulfilmentDate, "short")}
                        {o.slotLabel ? ` · ${o.slotLabel}` : ""}
                      </p>
                    </div>
                    <OrderStatusBadge status={o.status} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel
            title="Low stock"
            action={
              seeInventory ? <ArrowLink href="/admin/inventory">View inventory</ArrowLink> : null
            }
          >
            {data.lowStock.length === 0 ? (
              <p className="text-muted">Nothing is running low.</p>
            ) : (
              <ul className="divide-border -my-3 divide-y">
                {data.lowStock.map((item) => {
                  const free = item.onHand - item.reserved - item.committed;
                  return (
                    <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="font-medium">{item.name}</p>
                        <p className="text-muted text-sm">
                          {item.tracked
                            ? `${free} ${item.unit} free of ${item.onHand} on hand`
                            : "Availability only — quantities not tracked"}
                        </p>
                      </div>
                      <Badge tone={item.available ? "warning" : "error"}>
                        {item.available ? "Low stock" : "Unavailable"}
                      </Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          <Panel title="Popular arrangements">
            {data.popular.length === 0 ? (
              <p className="text-muted">No paid orders in the last 30 days yet.</p>
            ) : (
              <>
                <ol className="divide-border -my-3 divide-y">
                  {data.popular.map((p) => (
                    <li key={p.name} className="flex items-baseline justify-between gap-3 py-3">
                      <span className="font-display text-xl italic">{p.name}</span>
                      <span className="text-muted shrink-0 text-sm tabular-nums">
                        {p.quantity} sold · {p.orders} order{p.orders === 1 ? "" : "s"}
                      </span>
                    </li>
                  ))}
                </ol>
                <p className="text-muted mt-5 text-xs">
                  Paid orders from the last 30 days. Last updated {formatDateTime(now)}.
                </p>
              </>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
