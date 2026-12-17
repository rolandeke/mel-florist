import Link from "next/link";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/ui/badge";
import type { OrderRow } from "@/features/orders/services/core";
import { outstanding } from "@/features/orders/services/core";
import { formatBusinessDate } from "@/features/scheduling/domain";
import { formatMoney } from "@/lib/money";

export function OrderList({ orders }: { orders: OrderRow[] }) {
  if (!orders.length) {
    return (
      <p className="text-muted">
        You have no orders yet.{" "}
        <Link href="/shop" className="text-primary underline underline-offset-4">
          Browse the bouquets
        </Link>
        .
      </p>
    );
  }
  return (
    <ul className="divide-border border-border divide-y border-y">
      {orders.map((o) => (
        <li key={o.id}>
          <Link
            href={`/account/orders/${o.id}`}
            className="hover:bg-blush-soft/40 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4"
          >
            <span>
              <span className="font-display text-wine text-xl">{o.reference}</span>
              <span className="text-muted block text-sm">
                {o.fulfilment === "delivery" ? "Delivery" : "Collection"} ·{" "}
                {formatBusinessDate(o.fulfilmentDate, "short")} · for {o.recipient.name}
              </span>
            </span>
            <span className="flex flex-wrap items-center gap-2">
              <OrderStatusBadge status={o.status} />
              <PaymentStatusBadge status={o.paymentStatus} />
              <span className="ml-2 text-right tabular-nums">
                {formatMoney(o.total)}
                {outstanding(o) > 0 && !["CANCELLED", "DECLINED", "EXPIRED"].includes(o.status) && (
                  <span className="text-warning block text-sm">
                    {formatMoney(outstanding(o))} to pay
                  </span>
                )}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
