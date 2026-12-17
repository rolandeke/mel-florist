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
      <div className="bg-blush-soft text-wine mt-2 mb-0! flex justify-between rounded-t-md px-3.5 pt-3 font-medium">
        <dt>Minimum payment today</dt>
        <dd className="whitespace-nowrap tabular-nums">{formatMoney(quote.deposit.minimumDue)}</dd>
      </div>
      {balance > 0 ? (
        <div className="bg-blush-soft text-muted flex justify-between rounded-b-md px-3.5 pt-1 pb-3 text-sm">
          <dt>Balance if you pay the minimum</dt>
          <dd className="tabular-nums">{formatMoney(balance)}</dd>
        </div>
      ) : (
        <div className="bg-blush-soft text-muted rounded-b-md px-3.5 pt-1 pb-3 text-sm">
          <dt className="sr-only">Balance</dt>
          <dd>Full payment is required for this order</dd>
        </div>
      )}
    </dl>
  );
}
