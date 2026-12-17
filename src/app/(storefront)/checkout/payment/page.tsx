import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { fulfilmentLine, OrderMoney } from "@/components/checkout/order-recap";
import { PaymentChooser } from "@/components/checkout/payment-chooser";
import { Notice } from "@/components/ui/misc";
import { getEnv } from "@/config/env";
import { buildPaymentOptions } from "@/features/deposits/domain/calculate";
import { findAuthorisedOrder } from "@/features/orders/services/access";
import { netPaid, outstanding } from "@/features/orders/services/core";
import { paymentWindow } from "@/features/payments/services/payments";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: "Payment", robots: { index: false, follow: false } };

const NOTES: Record<string, string> = {
  failed: "That payment did not go through, and nothing was taken. You can try again below.",
  cancelled:
    "The payment was cancelled. Your order is still held while the payment window is open.",
  pending:
    "Your payment is still being confirmed by the provider. This page will show it as soon as it is verified.",
};

export default async function PaymentPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string; note?: string }>;
}) {
  const { order: reference, note } = await searchParams;
  const found = reference ? await findAuthorisedOrder(reference) : null;
  if (!found) notFound();
  const { order } = found;

  if (["CANCELLED", "DECLINED", "EXPIRED"].includes(order.status) || outstanding(order) === 0)
    redirect(`/order-confirmation/${order.reference}`);
  const window = paymentWindow(order);
  // Once the minimum is met, any remaining balance is settled from the order page.
  if (window.purpose === "balance" && netPaid(order) > 0)
    redirect(`/order-confirmation/${order.reference}`);

  const snapshot = order.policySnapshot;
  const { options, customRange } = buildPaymentOptions(
    {
      remainingRequired: window.minimum,
      outstanding: window.outstanding,
      headlinePercent: snapshot.headlinePercent,
    },
    snapshot.config,
  );
  const balanceNote =
    order.fulfilment === "delivery"
      ? "to be paid before delivery"
      : snapshot.config.allowBalanceAtPickup
        ? "to be paid before or at collection"
        : "to be paid before collection";
  const expires = order.paymentExpiresAt;
  const demo = getEnv().isDemo;

  return (
    <div className="container-page py-8 lg:py-14">
      <p className="eyebrow mb-2">Order {order.reference}</p>
      <h1 className="text-section mb-2">Secure your order</h1>
      <p className="text-muted mb-8 max-w-2xl">
        A minimum payment of{" "}
        <strong className="text-foreground">{formatMoney(window.minimum)}</strong> is needed before
        the shop can confirm and start on your flowers.
        {snapshot.sameDay && " Same-day orders are paid in line with our same-day policy."}
      </p>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-16">
        <div>
          {note && NOTES[note] && (
            <Notice tone={note === "pending" ? "info" : "warning"} className="mb-6">
              {NOTES[note]}
            </Notice>
          )}
          <PaymentChooser
            target={{ reference: order.reference }}
            options={options}
            customRange={customRange}
            balanceNote={balanceNote}
            demo={demo}
          />
          {expires && (
            <p className="text-muted mt-6 text-sm">
              We are holding your flowers until{" "}
              <time dateTime={expires.toISOString()}>
                {new Intl.DateTimeFormat("en-GB", {
                  timeZone: "UTC",
                  // Name the day when the hold runs past today, so "6:38 am" is never ambiguous.
                  ...(expires.toISOString().slice(0, 10) === new Date().toISOString().slice(0, 10)
                    ? {}
                    : { weekday: "long" }),
                  hour: "numeric",
                  minute: "2-digit",
                  hour12: true,
                }).format(expires)}{" "}
                (Freetown time)
              </time>
              . After that an unpaid order is released automatically.
            </p>
          )}
        </div>
        <aside aria-label="Order summary" className="lg:sticky lg:top-28 lg:self-start">
          <div className="border-border bg-surface rounded-md border p-5 sm:p-6">
            <h2 className="text-title mb-1">Your order</h2>
            <p className="text-muted mb-4 text-sm">{fulfilmentLine(order)}</p>
            <OrderMoney order={order} />
            <Link
              href={`/order-confirmation/${order.reference}`}
              className="link-underline mt-4 text-sm"
            >
              View order details
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
