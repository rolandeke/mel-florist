import type { OrderRow } from "@/features/orders/services/core";
import { netPaid, outstanding } from "@/features/orders/services/core";
import { formatBusinessDate } from "@/features/scheduling/domain";
import { formatMoney } from "@/lib/money";

/** Money summary of a stored order. Reads the order's own immutable snapshot. */
export function OrderMoney({
  order,
  hidePrices = false,
}: {
  order: OrderRow;
  hidePrices?: boolean;
}) {
  if (hidePrices) return null;
  const paid = netPaid(order);
  const due = outstanding(order);
  const row = "flex justify-between gap-4";
  return (
    <dl className="space-y-2 text-[0.95rem]">
      <div className={row}>
        <dt>Subtotal</dt>
        <dd className="tabular-nums">{formatMoney(order.subtotal)}</dd>
      </div>
      {order.discount > 0 && (
        <div className={`${row} text-success`}>
          <dt>Discount{order.promoCode ? ` (${order.promoCode})` : ""}</dt>
          <dd className="tabular-nums">− {formatMoney(order.discount)}</dd>
        </div>
      )}
      <div className={row}>
        <dt>
          {order.fulfilment === "delivery"
            ? `Delivery${order.zoneName ? ` to ${order.zoneName}` : ""}`
            : "Collection from the shop"}
        </dt>
        <dd className="tabular-nums">
          {order.fulfilment === "delivery" ? formatMoney(order.deliveryFee) : "Free"}
        </dd>
      </div>
      <div className={`${row} border-border border-t pt-3 text-lg font-semibold`}>
        <dt>Order total</dt>
        <dd className="tabular-nums">{formatMoney(order.total)}</dd>
      </div>
      <div className={row}>
        <dt>Paid so far</dt>
        <dd className="tabular-nums">{formatMoney(paid)}</dd>
      </div>
      {order.amountRefunded > 0 && (
        <div className={`${row} text-muted text-sm`}>
          <dt>Refunded</dt>
          <dd className="tabular-nums">{formatMoney(order.amountRefunded)}</dd>
        </div>
      )}
      <div className={`${row} bg-blush-soft text-wine rounded-md px-3.5 py-3 font-medium`}>
        <dt>{due > 0 ? "Balance to pay" : "Paid in full"}</dt>
        <dd className="tabular-nums">{formatMoney(due)}</dd>
      </div>
    </dl>
  );
}

export function fulfilmentLine(
  order: Pick<OrderRow, "fulfilment" | "fulfilmentDate" | "slotLabel" | "zoneName">,
): string {
  const when = `${formatBusinessDate(order.fulfilmentDate)}${order.slotLabel ? `, ${order.slotLabel}` : ""}`;
  return order.fulfilment === "delivery"
    ? `Delivery${order.zoneName ? ` to ${order.zoneName}` : ""} · ${when}`
    : `Collection from the shop · ${when}`;
}
