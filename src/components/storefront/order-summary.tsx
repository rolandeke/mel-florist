import type { Quote } from "@/features/checkout/quote";
import { formatMoney } from "@/lib/money";

/** Totals block driven entirely by the server quote. */
export function QuoteTotals({
  quote,
  showDelivery = true,
}: {
  quote: Quote;
  showDelivery?: boolean;
}) {
  const balance = quote.total - quote.deposit.minimumDue;
  return (
    <dl className="space-y-2 text-[0.95rem]">
      <div className="flex justify-between">
        <dt>Subtotal</dt>
        <dd className="tabular-nums">{formatMoney(quote.subtotal)}</dd>
      </div>
      {quote.discount > 0 && (
        <div className="text-success flex justify-between">
          <dt>Discount{quote.promo?.ok ? ` (${quote.promo.code})` : ""}</dt>
          <dd className="tabular-nums">− {formatMoney(quote.discount)}</dd>
        </div>
      )}
      {showDelivery && (
        <div className="flex justify-between">
          <dt>
            {quote.fulfilment === "delivery"
              ? `Delivery${quote.zone ? ` to ${quote.zone.name}` : ""}`
              : "Collection from the shop"}
          </dt>
          <dd className="tabular-nums">
            {quote.fulfilment === "delivery"
              ? quote.zone
                ? formatMoney(quote.deliveryFee)
                : "Choose an area"
              : "Free"}
          </dd>
        </div>
      )}
      <div className="border-border flex justify-between border-t pt-3 text-lg font-semibold">
        <dt>Order total</dt>
        <dd className="tabular-nums">{formatMoney(quote.total)}</dd>
      </div>
      <div className="bg-blush-soft mt-2 rounded-md px-3.5 py-3">
        <div className="text-wine flex justify-between font-medium">
          <dt>Minimum payment today</dt>
          <dd className="whitespace-nowrap tabular-nums">
            {formatMoney(quote.deposit.minimumDue)}
          </dd>
        </div>
        <div className="text-muted mt-1 flex justify-between text-sm">
          <dt>
            {balance > 0
              ? "Balance if you pay the minimum"
              : "Full payment is required for this order"}
          </dt>
          {balance > 0 && <dd className="tabular-nums">{formatMoney(balance)}</dd>}
        </div>
      </div>
    </dl>
  );
}
