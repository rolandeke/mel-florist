import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/admin/action-form";
import {
  ATTEMPT_STATUS_LABELS,
  DEPOSIT_RULE_LABELS,
  formatDateTime,
  fulfilmentLabel,
  isOfflineMethod,
  methodLabel,
  PURPOSE_LABELS,
  TRANSITION_LABELS,
} from "@/components/admin/ops/format";
import { PrintButton } from "@/components/admin/ops/print-button";
import {
  isOpenRefund,
  RefundResolve,
  refundStatusLabel,
} from "@/components/admin/ops/refund-resolve";
import { DataTable, PageHeader, Panel, type Column } from "@/components/admin/ui";
import { Badge, OrderStatusBadge, PaymentStatusBadge } from "@/components/ui/badge";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/misc";
import { getEnv } from "@/config/env";
import {
  recordOfflinePaymentAction,
  requestBalanceAction,
  requestRefundAction,
  transitionOrderAction,
  uploadCompletedPhotoAction,
} from "@/features/admin/ops-actions";
import { getOrderForAdmin } from "@/features/admin/ops-queries";
import { ACTIVE_STATUSES, availableTransitions } from "@/features/orders/domain/state-machine";
import { ORDER_STATUSES, type OrderStatus } from "@/features/orders/domain/types";
import { netPaid, outstanding } from "@/features/orders/services/core";
import { formatBusinessDate } from "@/features/scheduling/domain";
import { can } from "@/lib/auth/permissions";
import { requireAdminPage } from "@/lib/auth/session";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: "Order" };

type Detail = NonNullable<Awaited<ReturnType<typeof getOrderForAdmin>>>;

const PHOTO_STATUSES: OrderStatus[] = [
  "PREPARING",
  "READY_FOR_PICKUP",
  "READY_FOR_DISPATCH",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "COLLECTED",
  "COMPLETED",
];

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-1.5">
      <dt className="text-muted shrink-0 text-sm">{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireAdminPage("orders.view");
  const { id } = await params;
  const data = await getOrderForAdmin(id);
  if (!data) notFound();
  const { order, items, history, attempts, transactions, refunds, notifications } = data;
  const env = getEnv();
  const simulated = env.PAYMENT_MODE === "mock";

  const status = ORDER_STATUSES.find((value) => value === order.status);
  const paid = netPaid(order);
  const owed = outstanding(order);
  const stillRequired = Math.max(order.minimumDue - paid, 0);
  const policy = order.policySnapshot;

  const canUpdate = can(session.role, "orders.update");
  const canCancel = can(session.role, "orders.cancel");
  const canOffline = can(session.role, "payments.record_offline");
  const canRefund = can(session.role, "refunds.manage");
  const seePayments = can(session.role, "payments.view");

  // Buttons come from the state machine; the server re-checks every one when it is pressed.
  const transitions = status
    ? availableTransitions(status, "staff", {
        fulfilment: order.fulfilment,
        total: order.total,
        minimumDue: order.minimumDue,
        netPaid: paid,
        balanceRequiredBeforeDispatch: policy.config.balanceRequiredBeforeDispatch,
      }).filter((t) => (t.to === "CANCELLED" ? canCancel : canUpdate))
    : [];
  const forward = transitions.filter((t) => t.to !== "CANCELLED" && t.to !== "DECLINED");
  const stopping = transitions.filter((t) => t.to === "CANCELLED" || t.to === "DECLINED");

  const active = status ? ACTIVE_STATUSES.includes(status) : false;
  const closedForPayment = ["CANCELLED", "DECLINED", "COMPLETED"].includes(order.status);
  const showBalanceRequest = canUpdate && active && owed > 0;
  const showOffline = canOffline && owed > 0 && !closedForPayment;
  const openRefundTotal = refunds
    .filter((r) => isOpenRefund(r.status))
    .reduce((sum, r) => sum + r.amount, 0);
  const refundable = Math.max(paid - openRefundTotal, 0);
  const photoAllowed = canUpdate && status ? PHOTO_STATUSES.includes(status) : false;
  const hasStoredPhoto = Boolean(order.completedPhoto?.startsWith("completed/"));

  const transactionColumns: Column<Detail["transactions"][number]>[] = [
    {
      key: "kind",
      header: "Entry",
      primary: true,
      cell: (t) => (t.type === "refund" ? "Refund" : "Payment received"),
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      cell: (t) => (t.type === "refund" ? `−${formatMoney(t.amount)}` : formatMoney(t.amount)),
    },
    {
      key: "method",
      header: "Provider",
      cell: (t) => (
        <Badge tone={isOfflineMethod(t.method) ? "warning" : "neutral"}>
          {methodLabel(t.method)}
        </Badge>
      ),
    },
    {
      key: "note",
      header: "Reference / note",
      cell: (t) => (
        <span className="break-all">
          {[t.providerRef, t.note, t.recordedBy ? `by ${t.recordedBy}` : null]
            .filter(Boolean)
            .join(" · ") || "—"}
        </span>
      ),
    },
    { key: "date", header: "Date", cell: (t) => formatDateTime(t.createdAt) },
  ];

  const attemptColumns: Column<Detail["attempts"][number]>[] = [
    {
      key: "reference",
      header: "Payment reference",
      primary: true,
      cell: (a) => <span className="break-all">{a.reference}</span>,
    },
    { key: "purpose", header: "Type", cell: (a) => PURPOSE_LABELS[a.purpose] ?? a.purpose },
    { key: "amount", header: "Amount", align: "right", cell: (a) => formatMoney(a.amount) },
    { key: "provider", header: "Provider", cell: (a) => methodLabel(a.provider) },
    {
      key: "status",
      header: "Status",
      cell: (a) => (
        <>
          <Badge
            tone={
              a.status === "SUCCEEDED" ? "success" : a.status === "FAILED" ? "error" : "neutral"
            }
          >
            {ATTEMPT_STATUS_LABELS[a.status] ?? a.status}
          </Badge>
          {a.failureReason && (
            <span className="text-muted mt-1 block text-xs">{a.failureReason}</span>
          )}
        </>
      ),
    },
    { key: "date", header: "Started", cell: (a) => formatDateTime(a.createdAt) },
  ];

  return (
    <>
      <p className="font-display text-wine mb-4 hidden text-2xl print:block">
        Mels’ Florist Enterprise — order summary
      </p>
      <PageHeader
        title={`Order ${order.reference}`}
        description={`Placed ${formatDateTime(order.createdAt)} · ${fulfilmentLabel(order.fulfilment)} on ${formatBusinessDate(order.fulfilmentDate)}${order.slotLabel ? `, ${order.slotLabel}` : ""}`}
        back={{ href: "/admin/orders", label: "All orders" }}
        actions={<PrintButton />}
      />

      <div className="mb-6 flex flex-wrap items-center gap-2">
        <OrderStatusBadge status={order.status} />
        <PaymentStatusBadge status={order.paymentStatus} />
        {order.isCustom && <Badge tone="info">Bespoke order</Badge>}
        {order.deliveryType === "same_day" && <Badge tone="warning">Same day</Badge>}
        {order.deliveryType === "express" && <Badge tone="warning">Express</Badge>}
      </div>

      {order.flaggedForReview && (
        <Notice tone="warning" title="Needs attention" className="mb-6">
          {order.reviewNote ?? "A payment on this order was flagged for review."}
        </Notice>
      )}
      {order.declineReason && (order.status === "DECLINED" || order.status === "CANCELLED") && (
        <Notice tone="info" title="Reason given to the customer" className="mb-6">
          {order.declineReason}
        </Notice>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] print:block print:space-y-6">
        <div className="grid min-w-0 content-start gap-6">
          <Panel title="Items">
            <ul className="divide-border -my-4 divide-y">
              {items.map((item) => (
                <li key={item.id} className="py-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-display text-2xl italic">{item.name}</p>
                      <p className="text-muted text-sm">
                        {[item.variantName, `Quantity ${item.quantity}`]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <p className="shrink-0 font-medium tabular-nums">
                      {formatMoney(item.lineTotal)}
                    </p>
                  </div>
                  <dl className="mt-2 text-sm">
                    <Row label="Unit price">{formatMoney(item.unitPrice)}</Row>
                    {item.customisation.wrap && (
                      <Row label="Wrap">
                        {item.customisation.wrap.name}
                        {item.customisation.wrap.priceDelta > 0 &&
                          ` (+${formatMoney(item.customisation.wrap.priceDelta)})`}
                      </Row>
                    )}
                    {item.customisation.ribbon && (
                      <Row label="Ribbon">{item.customisation.ribbon.name}</Row>
                    )}
                    {item.customisation.stems && item.customisation.stems.length > 0 && (
                      <Row label="Stems">
                        <ul>
                          {item.customisation.stems.map((stem) => (
                            <li key={`${stem.flower}-${stem.colour}`}>
                              {stem.quantity} × {stem.colour} {stem.flower}
                            </li>
                          ))}
                        </ul>
                      </Row>
                    )}
                    {item.extras.length > 0 && (
                      <Row label="Extras">
                        <ul>
                          {item.extras.map((extra) => (
                            <li key={extra.id}>
                              {extra.quantity} × {extra.name} ({formatMoney(extra.unitPrice)} each)
                            </li>
                          ))}
                        </ul>
                      </Row>
                    )}
                    {item.customisation.notes && (
                      <Row label="Notes">
                        <span className="whitespace-pre-line">{item.customisation.notes}</span>
                      </Row>
                    )}
                    {item.lineDiscount > 0 && (
                      <Row label="Discount on this line">−{formatMoney(item.lineDiscount)}</Row>
                    )}
                  </dl>
                  {item.card && (
                    <div className="border-border bg-blush-soft/50 mt-3 rounded-md border p-4">
                      <p className="eyebrow mb-2">Greeting card · {item.card.design}</p>
                      {item.card.recipientName && (
                        <p className="text-sm">To: {item.card.recipientName}</p>
                      )}
                      <p className="font-display my-1 text-xl whitespace-pre-line italic">
                        {item.card.message || "(No message)"}
                      </p>
                      <p className="text-sm">
                        {item.card.anonymous
                          ? "Unsigned — do not write the sender’s name"
                          : `From: ${item.card.senderName || "—"}`}
                      </p>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            <dl className="border-border mt-5 border-t pt-3">
              <Row label="Subtotal">{formatMoney(order.subtotal)}</Row>
              {order.discount > 0 && (
                <Row label={order.promoCode ? `Discount (${order.promoCode})` : "Discount"}>
                  −{formatMoney(order.discount)}
                </Row>
              )}
              {order.fulfilment === "delivery" && (
                <Row label="Delivery fee">{formatMoney(order.deliveryFee)}</Row>
              )}
              <Row label="Order total">
                <span className="font-semibold">{formatMoney(order.total)}</span>
              </Row>
            </dl>
          </Panel>

          <div className="grid gap-6 md:grid-cols-2 print:grid-cols-2">
            <Panel title="Purchaser">
              <dl>
                <Row label="Name">
                  {can(session.role, "customers.view") ? (
                    <Link
                      href={`/admin/customers/${order.customerId}`}
                      className="text-primary underline underline-offset-4"
                    >
                      {order.purchaser.name}
                    </Link>
                  ) : (
                    order.purchaser.name
                  )}
                </Row>
                <Row label="Phone">{order.purchaser.phone}</Row>
                {order.purchaser.whatsapp && <Row label="WhatsApp">{order.purchaser.whatsapp}</Row>}
                {order.purchaser.email && (
                  <Row label="Email">
                    <span className="break-all">{order.purchaser.email}</span>
                  </Row>
                )}
              </dl>
            </Panel>

            <Panel title={order.fulfilment === "delivery" ? "Recipient & delivery" : "Recipient"}>
              <dl>
                <Row label="Name">{order.recipient.name}</Row>
                {order.recipient.phone && <Row label="Phone">{order.recipient.phone}</Row>}
                {order.fulfilment === "delivery" && (
                  <>
                    <Row label="Area">{order.zoneName ?? order.recipient.area ?? "—"}</Row>
                    <Row label="Address">{order.recipient.address ?? "—"}</Row>
                    {order.recipient.landmark && (
                      <Row label="Landmark">{order.recipient.landmark}</Row>
                    )}
                  </>
                )}
                {order.recipient.instructions && (
                  <Row label="Instructions">
                    <span className="whitespace-pre-line">{order.recipient.instructions}</span>
                  </Row>
                )}
              </dl>
            </Panel>
          </div>

          <div className="grid gap-6 md:grid-cols-2 print:grid-cols-2">
            <Panel title="Fulfilment">
              <dl>
                <Row label="Method">{fulfilmentLabel(order.fulfilment)}</Row>
                <Row label="Date">{formatBusinessDate(order.fulfilmentDate)}</Row>
                <Row label="Time">{order.slotLabel || "To be agreed"}</Row>
                {order.deliveryType && (
                  <Row label="Service">
                    {order.deliveryType === "same_day"
                      ? "Same day"
                      : order.deliveryType === "express"
                        ? "Express"
                        : "Scheduled"}
                  </Row>
                )}
                {order.balanceDueAt && owed > 0 && (
                  <Row label="Balance due by">{formatDateTime(order.balanceDueAt)}</Row>
                )}
              </dl>
            </Panel>

            <Panel title="Surprise preferences">
              <ul className="space-y-1.5 text-[0.95rem]">
                <li>
                  {order.preferences.contactPurchaserFirst
                    ? "Contact the purchaser first — not the recipient."
                    : "The recipient may be contacted directly."}
                </li>
                <li>
                  {order.preferences.hidePrices
                    ? "Do not include prices with the flowers."
                    : "Prices may be included."}
                </li>
                <li>
                  {order.preferences.senderPrivate
                    ? "Keep the sender’s identity private."
                    : "The sender may be named."}
                </li>
                <li>
                  {order.preferences.unsignedCard
                    ? "Leave the card unsigned."
                    : "The card may be signed."}
                </li>
              </ul>
            </Panel>
          </div>

          {seePayments && (
            <>
              <Panel title="Payments ledger" padded={false}>
                <DataTable
                  columns={transactionColumns}
                  rows={transactions}
                  rowKey={(t) => t.id}
                  caption="Verified payments and refunds for this order"
                  empty="No verified payment has been received for this order."
                />
              </Panel>
              <Panel title="Payment attempts" padded={false} className="print:hidden">
                <DataTable
                  columns={attemptColumns}
                  rows={attempts}
                  rowKey={(a) => a.id}
                  caption="Payment attempts for this order"
                  empty="The customer has not started a payment yet."
                />
              </Panel>
            </>
          )}

          <Panel title="Activity">
            {history.length === 0 ? (
              <p className="text-muted">No activity has been recorded.</p>
            ) : (
              <ol className="border-border-strong ml-1.5 space-y-4 border-l pl-5">
                {history.map((entry) => (
                  <li key={entry.id} className="relative">
                    <span
                      className="bg-primary absolute top-2 -left-[1.5rem] size-2 rounded-full"
                      aria-hidden
                    />
                    <p>{entry.message}</p>
                    <p className="text-muted text-xs">
                      {formatDateTime(entry.createdAt)} ·{" "}
                      {entry.actorName ??
                        (entry.actorType === "system"
                          ? "System"
                          : entry.actorType === "customer"
                            ? "Customer"
                            : "Staff")}
                      {entry.customerVisible ? " · shown to the customer" : " · internal"}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>

        <div className="grid min-w-0 content-start gap-6">
          {status && (
            <Panel title="Next steps" className="no-print">
              {order.status === "AWAITING_PAYMENT" && (
                <Notice tone="warning" className="mb-4">
                  Waiting for the customer’s initial payment of {formatMoney(stillRequired)}. The
                  order cannot be confirmed until that payment has been verified.
                </Notice>
              )}
              {transitions.length === 0 && (
                <p className="text-muted">
                  {canUpdate
                    ? "No further steps are available for this order."
                    : "Your account can view this order but not change it."}
                </p>
              )}
              <div className="grid gap-3">
                {forward.map((t) =>
                  t.allowed ? (
                    <ActionForm
                      key={t.to}
                      action={transitionOrderAction}
                      submitLabel={TRANSITION_LABELS[t.to] ?? t.to}
                      submitProps={{ block: true }}
                    >
                      <input type="hidden" name="orderId" value={order.id} />
                      <input type="hidden" name="to" value={t.to} />
                    </ActionForm>
                  ) : (
                    <div
                      key={t.to}
                      className="border-border-strong rounded-md border border-dashed px-4 py-3 text-sm"
                    >
                      <p className="font-medium">
                        {TRANSITION_LABELS[t.to] ?? t.to} — not available yet
                      </p>
                      <p className="text-muted">{t.reason}</p>
                    </div>
                  ),
                )}
                {stopping.map((t) => (
                  <details key={t.to} className="border-border rounded-md border">
                    <summary className="text-primary flex min-h-11 cursor-pointer items-center px-4 text-sm font-medium">
                      {TRANSITION_LABELS[t.to] ?? t.to}…
                    </summary>
                    <ActionForm
                      action={transitionOrderAction}
                      className="grid gap-3 px-4 pb-4"
                      submitLabel={TRANSITION_LABELS[t.to] ?? t.to}
                      submitProps={{ variant: "danger", size: "sm" }}
                    >
                      <input type="hidden" name="orderId" value={order.id} />
                      <input type="hidden" name="to" value={t.to} />
                      <Field
                        label="Reason"
                        htmlFor={`reason-${t.to}`}
                        hint={
                          paid > 0
                            ? `The customer will see this. A refund review for ${formatMoney(paid)} opens automatically.`
                            : "The customer will see this."
                        }
                      >
                        <Textarea
                          id={`reason-${t.to}`}
                          name="reason"
                          required
                          maxLength={300}
                          className="min-h-20"
                        />
                      </Field>
                    </ActionForm>
                  </details>
                ))}
              </div>
            </Panel>
          )}

          <Panel title="Payment summary">
            <dl>
              <Row label="Order total">{formatMoney(order.total)}</Row>
              <Row label={`Required initial payment (${policy.headlinePercent}%)`}>
                {formatMoney(order.minimumDue)}
              </Row>
              <Row label="Payments received">{formatMoney(order.amountPaid)}</Row>
              <Row label="Refunded">{formatMoney(order.amountRefunded)}</Row>
              <Row label="Net paid">{formatMoney(paid)}</Row>
              <Row label="Outstanding balance">
                <span className="font-semibold">{formatMoney(owed)}</span>
              </Row>
            </dl>
            {stillRequired > 0 && !closedForPayment && order.status !== "EXPIRED" && (
              <Notice tone="warning" className="mt-3">
                {formatMoney(stillRequired)} of the required initial payment has not been received.
              </Notice>
            )}
            <details className="mt-4 text-sm print:hidden">
              <summary className="text-primary flex min-h-11 cursor-pointer items-center font-medium">
                Policy applied to this order (version {policy.policyVersion})
              </summary>
              <ul className="mt-1 space-y-1.5">
                {policy.lines.map((line) => (
                  <li key={line.key} className="flex justify-between gap-4">
                    <span>
                      {line.label}
                      <span className="text-muted">
                        {" "}
                        · {line.percent}% {DEPOSIT_RULE_LABELS[line.rule] ?? line.rule}
                      </span>
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {formatMoney(line.requiredDeposit)}
                    </span>
                  </li>
                ))}
                {policy.deliveryDueNow > 0 && (
                  <li className="flex justify-between gap-4">
                    <span>Delivery fee due upfront</span>
                    <span className="shrink-0 tabular-nums">
                      {formatMoney(policy.deliveryDueNow)}
                    </span>
                  </li>
                )}
              </ul>
              <p className="text-muted mt-2">
                {policy.floorApplied ? "The minimum deposit floor was applied. " : ""}
                {policy.config.balanceRequiredBeforeDispatch
                  ? "The balance must be settled before dispatch. "
                  : "Dispatch is allowed once the initial payment is met. "}
                Captured when the order was placed; later policy changes do not affect it.
              </p>
            </details>
          </Panel>

          {showBalanceRequest && (
            <Panel title="Request the balance" className="no-print">
              <p className="mb-3 text-[0.95rem]">
                {formatMoney(owed)} is still to pay. The customer opens their private order tracking
                link (sent when they ordered, or from Track order on the shop) and chooses{" "}
                <strong>Pay remaining balance</strong>. That starts a new payment on this same
                order.
              </p>
              <ActionForm
                action={requestBalanceAction}
                submitLabel="Send balance reminder"
                submitProps={{ variant: "outline", size: "sm" }}
              >
                <input type="hidden" name="orderId" value={order.id} />
              </ActionForm>
              <p className="text-muted mt-2 text-xs">
                {env.isDemo
                  ? "Demonstration: the reminder is recorded as a simulated WhatsApp message; nothing is sent."
                  : "The reminder is recorded in the notification log."}
              </p>
              {notifications.some((n) => n.template === "balance_reminder") && (
                <ul className="text-muted mt-3 space-y-1 text-xs">
                  {notifications
                    .filter((n) => n.template === "balance_reminder")
                    .map((n) => (
                      <li key={n.id}>
                        {formatDateTime(n.createdAt)} · {n.status} · to {n.recipientMasked}
                      </li>
                    ))}
                </ul>
              )}
            </Panel>
          )}

          {showOffline && (
            <Panel title="Record an offline payment" className="no-print">
              <p className="text-muted mb-3 text-sm">
                For money taken at the shop. It is recorded as offline — never as a provider payment
                — with your name and reason in the audit log. Up to {formatMoney(owed)}.
              </p>
              <ActionForm
                action={recordOfflinePaymentAction}
                className="grid gap-3"
                submitLabel="Record offline payment"
                submitProps={{ size: "sm" }}
              >
                <input type="hidden" name="orderId" value={order.id} />
                <Field label="Amount received (NLe)" htmlFor="offline-amount">
                  <Input
                    id="offline-amount"
                    name="amount"
                    inputMode="decimal"
                    required
                    autoComplete="off"
                    placeholder="e.g. 250"
                  />
                </Field>
                <Field label="How it was received" htmlFor="offline-method">
                  <Select id="offline-method" name="method" defaultValue="offline_cash" required>
                    <option value="offline_cash">Cash</option>
                    <option value="offline_bank">Bank transfer</option>
                    <option value="offline_mobile_money">Mobile money sent directly</option>
                  </Select>
                </Field>
                <Field
                  label="Reason"
                  htmlFor="offline-reason"
                  hint="Required. Kept in the audit log."
                >
                  <Textarea
                    id="offline-reason"
                    name="reason"
                    required
                    minLength={5}
                    maxLength={300}
                    className="min-h-20"
                  />
                </Field>
              </ActionForm>
            </Panel>
          )}

          {(refunds.length > 0 || (canRefund && refundable > 0)) && (
            <Panel title="Refunds">
              {refunds.length > 0 && (
                <ul className="divide-border -mt-3 mb-2 divide-y">
                  {refunds.map((refund) => (
                    <li key={refund.id} className="py-3">
                      <div className="flex items-start justify-between gap-3">
                        <p className="font-medium tabular-nums">{formatMoney(refund.amount)}</p>
                        <Badge
                          tone={
                            isOpenRefund(refund.status)
                              ? "warning"
                              : refund.status === "completed"
                                ? "success"
                                : "neutral"
                          }
                        >
                          {refundStatusLabel(refund.status)}
                        </Badge>
                      </div>
                      <p className="text-sm">{refund.reason}</p>
                      <p className="text-muted text-xs">
                        Requested {formatDateTime(refund.createdAt)}
                        {refund.requestedBy ? ` by ${refund.requestedBy}` : ""}
                        {refund.reviewedBy ? ` · reviewed by ${refund.reviewedBy}` : ""}
                        {refund.method ? ` · ${refund.method}` : ""}
                        {refund.reference ? ` · ${refund.reference}` : ""}
                      </p>
                      {canRefund && isOpenRefund(refund.status) && (
                        <div className="mt-3">
                          <RefundResolve refundId={refund.id} simulated={simulated} />
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {canRefund && refundable > 0 && (
                <details className="no-print border-border rounded-md border">
                  <summary className="text-primary flex min-h-11 cursor-pointer items-center px-4 text-sm font-medium">
                    Open a refund request…
                  </summary>
                  <ActionForm
                    action={requestRefundAction}
                    className="grid gap-3 px-4 pb-4"
                    submitLabel="Open refund for review"
                    submitProps={{ size: "sm", variant: "outline" }}
                  >
                    <input type="hidden" name="orderId" value={order.id} />
                    <Field
                      label="Refund amount (NLe)"
                      htmlFor="refund-amount"
                      hint={`Up to ${formatMoney(refundable)}.`}
                    >
                      <Input
                        id="refund-amount"
                        name="amount"
                        inputMode="decimal"
                        required
                        autoComplete="off"
                      />
                    </Field>
                    <Field label="Reason" htmlFor="refund-reason">
                      <Textarea
                        id="refund-reason"
                        name="reason"
                        required
                        minLength={5}
                        maxLength={300}
                        className="min-h-20"
                      />
                    </Field>
                  </ActionForm>
                </details>
              )}
            </Panel>
          )}

          {(photoAllowed || hasStoredPhoto) && (
            <Panel title="Finished arrangement" className="no-print">
              {hasStoredPhoto ? (
                // A private, authenticated route — the image optimiser cannot fetch it.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/admin/orders/${order.id}/photo`}
                  alt={`Finished arrangement for order ${order.reference}`}
                  className="border-border mb-4 w-full rounded-md border"
                />
              ) : (
                <p className="text-muted mb-3 text-sm">No photograph has been added yet.</p>
              )}
              {photoAllowed && (
                <ActionForm
                  action={uploadCompletedPhotoAction}
                  className="grid gap-3"
                  submitLabel={hasStoredPhoto ? "Replace photograph" : "Upload photograph"}
                  submitProps={{ size: "sm", variant: "outline" }}
                >
                  <input type="hidden" name="orderId" value={order.id} />
                  <Field
                    label="Photograph of the finished bouquet"
                    htmlFor="completed-photo"
                    hint="JPEG, PNG or WebP, up to 5 MB. Stored privately."
                  >
                    <input
                      id="completed-photo"
                      name="photo"
                      type="file"
                      required
                      accept="image/jpeg,image/png,image/webp"
                      className="field-input file:text-primary file:mr-3 file:border-0 file:bg-transparent file:font-medium"
                    />
                  </Field>
                </ActionForm>
              )}
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}
