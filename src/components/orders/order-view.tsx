import Link from "next/link";
import { Check, MessageCircle } from "lucide-react";
import { fulfilmentLine, OrderMoney } from "@/components/checkout/order-recap";
import { whatsappLink } from "@/components/layout/nav";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Notice } from "@/components/ui/misc";
import { Photo } from "@/components/ui/photo";
import type { OrderStatus } from "@/features/orders/domain/types";
import type { OrderDetail } from "@/features/orders/services/access";
import {
  CUSTOMER_COPY,
  netPaid,
  outstanding,
  type OrderRow,
} from "@/features/orders/services/core";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils/cn";

const time = (d: Date) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(d);

function stages(order: OrderRow): { labels: string[]; reached: number } {
  const delivery = order.fulfilment === "delivery";
  const labels = delivery
    ? [
        "Payment received",
        "Order confirmed",
        "Being arranged",
        "Ready for dispatch",
        "Out for delivery",
        "Delivered",
      ]
    : [
        "Payment received",
        "Order confirmed",
        "Being arranged",
        "Ready for collection",
        "Collected",
      ];
  const rank: Partial<Record<OrderStatus, number>> = {
    AWAITING_PAYMENT: -1,
    AWAITING_CONFIRMATION: 0,
    CONFIRMED: 1,
    PREPARING: 2,
    READY_FOR_PICKUP: 3,
    READY_FOR_DISPATCH: 3,
    OUT_FOR_DELIVERY: 4,
    DELIVERED: labels.length - 1,
    COLLECTED: labels.length - 1,
    COMPLETED: labels.length - 1,
  };
  return { labels, reached: rank[order.status as OrderStatus] ?? -1 };
}

interface Props {
  order: OrderRow;
  detail: OrderDetail;
  /** Private tracking token, when this viewer holds one. */
  token: string | null;
  /** False on the tracking page itself, where a link to it would be redundant. */
  showTrackingLink?: boolean;
  whatsappNumber: string;
  /** Authorised URL of the finished-bouquet photograph for this viewer. */
  photoUrl?: string | null;
  heading: React.ReactNode;
  children?: React.ReactNode;
}

/** The customer's view of one order: confirmation page, tracking page and account. */
export function OrderView({
  order,
  detail,
  token,
  showTrackingLink = true,
  whatsappNumber,
  photoUrl,
  heading,
  children,
}: Props) {
  const closed = ["CANCELLED", "DECLINED", "EXPIRED"].includes(order.status);
  const due = outstanding(order);
  const paid = netPaid(order);
  const minimumMet = paid >= order.minimumDue;
  const { labels, reached } = stages(order);
  const visibleHistory = detail.history.filter((h) => h.customerVisible);
  const pendingAttempt = detail.attempts.some(
    (a) => a.status === "PENDING" || a.status === "CREATED",
  );
  const payHref = !minimumMet
    ? `/checkout/payment?order=${order.reference}`
    : token
      ? `/pay-balance/${token}`
      : null;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-16">
      <div className="min-w-0">
        {heading}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <OrderStatusBadge status={order.status} />
          <PaymentStatusBadge status={order.paymentStatus} />
        </div>
        <p className="mt-3 text-lg">{CUSTOMER_COPY[order.status as OrderStatus] ?? ""}</p>
        {order.status === "DECLINED" && order.declineReason && (
          <p className="text-muted mt-1">Reason: {order.declineReason}</p>
        )}

        {children}

        {!closed && due > 0 && (
          <div className="border-accent bg-warning-surface/50 mt-6 rounded-md border p-5">
            <p className="font-display text-wine text-2xl">
              {minimumMet
                ? `Balance to pay: ${formatMoney(due)}`
                : `Pay ${formatMoney(Math.min(order.minimumDue - paid, due))} to secure your order`}
            </p>
            <p className="text-foreground/80 mt-1 text-[0.95rem]">
              {minimumMet
                ? order.fulfilment === "delivery"
                  ? "The balance must be paid before your order goes out for delivery."
                  : order.policySnapshot.config.allowBalanceAtPickup
                    ? "Pay online now, or settle at the shop when you collect."
                    : "The balance must be paid before collection."
                : "The shop cannot confirm or begin your order until the minimum payment is verified."}
              {order.balanceDueAt &&
                minimumMet &&
                ` Due by ${time(order.balanceDueAt)} (Freetown time).`}
              {!minimumMet &&
                order.paymentExpiresAt &&
                ` Held until ${time(order.paymentExpiresAt)} (Freetown time).`}
            </p>
            {pendingAttempt && (
              <p className="text-warning mt-2 text-sm">
                A payment is still being confirmed. If you have already approved it, there is no
                need to pay again.
              </p>
            )}
            {payHref && (
              <Link href={payHref} className={buttonClasses() + " mt-4"}>
                {minimumMet ? "Pay remaining balance" : "Continue to payment"}
              </Link>
            )}
          </div>
        )}

        {!closed && (
          <section aria-labelledby="progress-heading" className="mt-10">
            <h2 id="progress-heading" className="text-title">
              Progress
            </h2>
            <ol className="mt-5">
              {labels.map((label, i) => {
                const done = i <= reached;
                const next = i === reached + 1;
                return (
                  <li
                    key={label}
                    className="relative flex gap-4 pb-6 last:pb-0"
                    aria-current={i === reached ? "step" : undefined}
                  >
                    {i < labels.length - 1 && (
                      <span
                        className={cn(
                          "absolute top-7 left-[0.8rem] h-[calc(100%-1.75rem)] w-px",
                          i < reached ? "bg-primary" : "bg-border-strong",
                        )}
                        aria-hidden
                      />
                    )}
                    <span
                      className={cn(
                        "relative flex size-[1.65rem] shrink-0 items-center justify-center rounded-full border",
                        done
                          ? "border-primary bg-primary text-primary-foreground"
                          : next
                            ? "border-primary bg-blush"
                            : "border-border-strong bg-surface",
                      )}
                      aria-hidden
                    >
                      {done && <Check className="size-3.5" />}
                    </span>
                    <span
                      className={cn(
                        "pt-0.5",
                        done ? "text-wine font-medium" : next ? "text-foreground" : "text-muted",
                      )}
                    >
                      {label}
                      <span className="sr-only">
                        {done ? " — done" : next ? " — next" : " — not yet"}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        {order.completedPhoto && photoUrl && (
          <section aria-labelledby="photo-heading" className="mt-10">
            <h2 id="photo-heading" className="text-title">
              Your finished bouquet
            </h2>
            {/* Served through an authorised route, never from public storage. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photoUrl}
              alt={`The finished arrangement for order ${order.reference}`}
              className="border-border mt-4 w-full max-w-sm rounded-md border"
              loading="lazy"
            />
          </section>
        )}

        <section aria-labelledby="items-heading" className="mt-10">
          <h2 id="items-heading" className="text-title">
            What you ordered
          </h2>
          <ul className="divide-border border-border mt-4 divide-y border-y">
            {detail.items.map((item) => (
              <li key={item.id} className="flex gap-4 py-4">
                <Photo src={item.image} alt="" className="w-20 shrink-0 rounded-sm" sizes="80px" />
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-3">
                    <p className="font-display text-wine text-xl italic">
                      {item.name}
                      {item.quantity > 1 && (
                        <span className="text-muted font-sans text-sm not-italic">
                          {" "}
                          × {item.quantity}
                        </span>
                      )}
                    </p>
                    <p className="shrink-0 tabular-nums">{formatMoney(item.lineTotal)}</p>
                  </div>
                  <p className="text-muted text-sm">
                    {[
                      item.variantName,
                      item.customisation.wrap?.name && `${item.customisation.wrap.name} wrap`,
                      item.customisation.ribbon?.name && `${item.customisation.ribbon.name} ribbon`,
                      ...item.extras.map(
                        (e) => `${e.name}${e.quantity > 1 ? ` × ${e.quantity}` : ""}`,
                      ),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {item.customisation.stems && item.customisation.stems.length > 0 && (
                    <p className="text-muted text-sm">
                      {item.customisation.stems
                        .map((st) => `${st.quantity} ${st.colour} ${st.flower}`)
                        .join(", ")}
                    </p>
                  )}
                  {item.card && (
                    <p className="border-accent bg-blush-soft/60 font-display mt-2 rounded-sm border-l-2 px-3 py-2 text-lg italic">
                      “{item.card.message}”
                      {!item.card.anonymous && item.card.senderName
                        ? ` — ${item.card.senderName}`
                        : ""}
                    </p>
                  )}
                  {item.customisation.notes && (
                    <p className="mt-1 text-sm">Note: {item.customisation.notes}</p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>

        {visibleHistory.length > 0 && (
          <section aria-labelledby="history-heading" className="mt-10">
            <h2 id="history-heading" className="text-title">
              Updates
            </h2>
            <ol className="mt-4 space-y-3">
              {[...visibleHistory].reverse().map((h) => (
                <li key={h.id} className="border-border flex flex-col border-l-2 pl-4">
                  <span>{h.message}</span>
                  <time dateTime={h.createdAt.toISOString()} className="text-muted text-sm">
                    {time(h.createdAt)}
                  </time>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>

      <aside className="space-y-5 lg:sticky lg:top-28 lg:self-start">
        <div className="border-border bg-surface rounded-md border p-5 sm:p-6">
          <h2 className="text-title mb-1">Order {order.reference}</h2>
          <p className="mb-1 text-[0.95rem]">{fulfilmentLine(order)}</p>
          <p className="text-muted mb-4 text-sm">
            For {order.recipient.name}
            {order.fulfilment === "delivery" && order.recipient.address
              ? ` · ${order.recipient.address}`
              : ""}
          </p>
          <OrderMoney order={order} />
          {detail.refunds.length > 0 && (
            <Notice tone="info" className="mt-4">
              {detail.refunds
                .map(
                  (r) =>
                    `Refund of ${formatMoney(r.amount)}: ${r.status.toLowerCase().replace(/_/g, " ")}`,
                )
                .join(". ")}
              .
            </Notice>
          )}
        </div>
        {token && showTrackingLink && (
          <div className="border-border bg-surface rounded-md border p-5 text-[0.95rem]">
            <h2 className="font-display text-wine text-xl">Your private tracking link</h2>
            <p className="text-muted mt-1">
              Keep this link safe — anyone who has it can see this order. No account is needed.
            </p>
            <Link href={`/track-order/${token}`} className="link-underline mt-2 break-all">
              Open tracking page
            </Link>
          </div>
        )}
        <a
          href={whatsappLink(
            whatsappNumber,
            `Hello Mels’ Florist, I have a question about order ${order.reference}.`,
          )}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClasses({ variant: "outline", block: true })}
        >
          <MessageCircle className="size-4" aria-hidden /> Contact the florist
        </a>
        <p className="text-muted text-center text-sm">
          Need to change or cancel? Message the shop with your order number.{" "}
          <Link href="/refund-policy" className="text-primary underline underline-offset-4">
            Refund policy
          </Link>
        </p>
      </aside>
    </div>
  );
}
