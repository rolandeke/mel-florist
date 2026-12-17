import type { Metadata } from "next";
import Link from "next/link";
import { fulfilmentLabel } from "@/components/admin/ops/format";
import { PageHeader, Panel, Stat } from "@/components/admin/ui";
import { Badge, OrderStatusBadge } from "@/components/ui/badge";
import { ArrowLink } from "@/components/ui/misc";
import { getSchedule } from "@/features/admin/ops-queries";
import { outstanding } from "@/features/orders/services/core";
import { formatBusinessDate } from "@/features/scheduling/domain";
import { can } from "@/lib/auth/permissions";
import { requireAdminPage } from "@/lib/auth/session";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: "Deliveries & collections" };

export default async function AdminDeliveriesPage() {
  const session = await requireAdminPage("deliveries.manage");
  const schedule = await getSchedule(new Date());
  const seeOrders = can(session.role, "orders.view");
  const all = schedule.days.flatMap((day) => day.slots.flatMap((slot) => slot.orders));
  const todayOrders = all.filter((o) => o.fulfilmentDate === schedule.today);

  return (
    <>
      <PageHeader
        title="Deliveries & collections"
        description="Paid orders scheduled for today and the next six days, by time. Orders still awaiting their initial payment are not shown."
        actions={
          can(session.role, "settings.manage") ? (
            <ArrowLink href="/admin/settings/delivery">Zones, fees and time slots</ArrowLink>
          ) : null
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Deliveries today"
          value={todayOrders.filter((o) => o.fulfilment === "delivery").length}
        />
        <Stat
          label="Collections today"
          value={todayOrders.filter((o) => o.fulfilment === "collection").length}
        />
        <Stat
          label="Deliveries this week"
          value={all.filter((o) => o.fulfilment === "delivery").length}
        />
        <Stat
          label="Collections this week"
          value={all.filter((o) => o.fulfilment === "collection").length}
        />
      </div>

      <div className="grid gap-6">
        {schedule.days.map((day) => {
          const isToday = day.date === schedule.today;
          return (
            <Panel
              key={day.date}
              title={
                isToday ? `Today · ${formatBusinessDate(day.date)}` : formatBusinessDate(day.date)
              }
            >
              {day.slots.length === 0 ? (
                <p className="text-muted">Nothing scheduled.</p>
              ) : (
                <div className="grid gap-5">
                  {day.slots.map((slot) => (
                    <section key={slot.label} aria-label={`${slot.label}, ${day.date}`}>
                      <h3 className="eyebrow mb-2">{slot.label}</h3>
                      <ul className="divide-border border-border divide-y rounded-md border">
                        {slot.orders.map((o) => {
                          const owed = outstanding(o);
                          return (
                            <li
                              key={o.id}
                              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3"
                            >
                              <div className="min-w-0">
                                <p className="font-medium">
                                  {seeOrders ? (
                                    <Link
                                      href={`/admin/orders/${o.id}`}
                                      className="text-primary inline-flex min-h-11 items-center underline-offset-4 hover:underline sm:min-h-0"
                                    >
                                      {o.reference}
                                    </Link>
                                  ) : (
                                    o.reference
                                  )}
                                  <span className="text-muted font-normal">
                                    {" "}
                                    · for {o.recipient.name}
                                  </span>
                                </p>
                                <p className="text-muted text-sm">
                                  {o.fulfilment === "delivery"
                                    ? [o.zoneName ?? o.recipient.area, o.recipient.address]
                                        .filter(Boolean)
                                        .join(" · ") || "Address to be confirmed"
                                    : `Collected by ${o.purchaser.name}`}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge tone={o.fulfilment === "delivery" ? "brand" : "info"}>
                                  {fulfilmentLabel(o.fulfilment)}
                                </Badge>
                                {o.deliveryType === "same_day" && (
                                  <Badge tone="warning">Same day</Badge>
                                )}
                                {o.deliveryType === "express" && (
                                  <Badge tone="warning">Express</Badge>
                                )}
                                <OrderStatusBadge status={o.status} />
                                {owed > 0 && (
                                  <Badge tone="warning">Balance {formatMoney(owed)}</Badge>
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  ))}
                </div>
              )}
            </Panel>
          );
        })}
      </div>
    </>
  );
}
