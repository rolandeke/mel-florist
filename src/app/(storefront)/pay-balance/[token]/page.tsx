import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { fulfilmentLine, OrderMoney } from "@/components/checkout/order-recap";
import { PaymentChooser } from "@/components/checkout/payment-chooser";
import { getEnv } from "@/config/env";
import { findOrderByToken } from "@/features/orders/services/access";
import { netPaid, outstanding } from "@/features/orders/services/core";
import { paymentWindow } from "@/features/payments/services/payments";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = {
  title: "Pay remaining balance",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** A new payment attempt against the existing order — never a new order. */
export default async function PayBalancePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const order = await findOrderByToken(token);
  if (!order) notFound();
  if (["CANCELLED", "DECLINED", "EXPIRED"].includes(order.status) || outstanding(order) === 0)
    redirect(`/track-order/${token}`);
  const window = paymentWindow(order);
  if (window.purpose === "initial") redirect(`/track-order/${token}`);

  return (
    <div className="container-page py-8 lg:py-14">
      <p className="eyebrow mb-2">Order {order.reference}</p>
      <h1 className="text-section mb-2">Pay your remaining balance</h1>
      <p className="text-muted mb-8 max-w-2xl">
        You have paid {formatMoney(netPaid(order))} so far. The remaining{" "}
        {formatMoney(window.outstanding)} is paid in one payment. If a payment does not go through,
        what you have already paid stays safely on your order.
      </p>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-16">
        <PaymentChooser
          target={{ token }}
          options={[
            {
              choice: "full",
              amount: window.outstanding,
              remainingAfter: 0,
              label: "Pay the remaining balance",
            },
          ]}
          customRange={null}
          balanceNote=""
          demo={getEnv().isDemo}
        />
        <aside aria-label="Order summary" className="lg:sticky lg:top-28 lg:self-start">
          <div className="border-border bg-surface rounded-md border p-5 sm:p-6">
            <h2 className="text-title mb-1">Your order</h2>
            <p className="text-muted mb-4 text-sm">{fulfilmentLine(order)}</p>
            <OrderMoney order={order} />
            <Link href={`/track-order/${token}`} className="link-underline mt-4 text-sm">
              Back to tracking
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
