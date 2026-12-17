import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/admin/action-form";
import { formatDateTime, fulfilmentLabel } from "@/components/admin/ops/format";
import { PageHeader, Panel } from "@/components/admin/ui";
import { Badge, OrderStatusBadge } from "@/components/ui/badge";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/misc";
import { getEnv } from "@/config/env";
import { sendQuotationAction } from "@/features/admin/ops-actions";
import { getCustomRequest } from "@/features/admin/ops-queries";
import { formatBusinessDate } from "@/features/scheduling/domain";
import { can } from "@/lib/auth/permissions";
import { requireAdminPage } from "@/lib/auth/session";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: "Custom request" };

const REQUEST_STATUS = {
  new: { label: "New", tone: "warning" },
  quoted: { label: "Quoted", tone: "info" },
  accepted: { label: "Accepted", tone: "success" },
  declined: { label: "Declined", tone: "neutral" },
  closed: { label: "Closed", tone: "neutral" },
} as const;
const QUOTE_STATUS = {
  sent: { label: "Sent — awaiting the customer", tone: "warning" },
  accepted: { label: "Accepted", tone: "success" },
  declined: { label: "Declined by the customer", tone: "neutral" },
  expired: { label: "Expired or replaced", tone: "neutral" },
} as const;
const LINES = [1, 2, 3, 4];

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-1.5">
      <dt className="text-muted shrink-0 text-sm">{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}

/** Builder selections are stored as free-form JSON; show simple values and summarise the rest. */
function describe(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean")
    return String(value);
  if (Array.isArray(value)) return value.map(describe).join(", ") || "—";
  return Object.entries(value as Record<string, unknown>)
    .map(([key, inner]) => `${key}: ${describe(inner)}`)
    .join("; ");
}

export default async function AdminCustomRequestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireAdminPage("requests.manage");
  const { id } = await params;
  const data = await getCustomRequest(id);
  if (!data) notFound();
  const { request, quotations, orders } = data;
  const state = REQUEST_STATUS[request.status];
  const quotable = request.status === "new" || request.status === "quoted";
  const seeOrders = can(session.role, "orders.view");

  return (
    <>
      <PageHeader
        title={`Request ${request.reference}`}
        description={`Received ${formatDateTime(request.createdAt)} · ${request.source === "builder" ? "Bouquet builder" : "Florist’s choice"}`}
        back={{ href: "/admin/custom-orders", label: "All custom requests" }}
      />
      <div className="mb-6">
        <Badge tone={state.tone}>{state.label}</Badge>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 content-start gap-6">
          <Panel title="What the customer asked for">
            <dl>
              <Row label="Occasion">{request.occasion ?? "—"}</Row>
              <Row label="For">{request.recipientType ?? "—"}</Row>
              <Row label="Colours">{request.colours.join(", ") || "—"}</Row>
              <Row label="Preferred flowers">{request.preferredFlowers.join(", ") || "—"}</Row>
              <Row label="Avoid">{request.avoid ?? "—"}</Row>
              <Row label="Budget">{request.budget ? formatMoney(request.budget) : "—"}</Row>
              <Row label="Fulfilment">{fulfilmentLabel(request.fulfilment)}</Row>
              <Row label="Date needed">
                {request.fulfilmentDate ? formatBusinessDate(request.fulfilmentDate) : "Flexible"}
              </Row>
              <Row label="Instructions">
                <span className="whitespace-pre-line">{request.instructions ?? "—"}</span>
              </Row>
              <Row label="Reference picture">
                {request.referenceImage ? "Provided — stored privately" : "None"}
              </Row>
            </dl>
            {request.referenceImage && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={`/admin/custom-orders/${request.id}/reference`}
                alt="Reference photograph supplied by the customer"
                className="border-border mt-3 w-full max-w-xs rounded-md border"
                loading="lazy"
              />
            )}
            {request.builder && (
              <div className="border-border mt-4 border-t pt-3">
                <h3 className="font-display mb-1 text-xl italic">Bouquet builder design</h3>
                <dl>
                  {Object.entries(request.builder).map(([key, value]) => (
                    <Row key={key} label={key}>
                      <span className="break-words">{describe(value)}</span>
                    </Row>
                  ))}
                </dl>
              </div>
            )}
          </Panel>

          <Panel title="Customer">
            <dl>
              <Row label="Name">
                {can(session.role, "customers.view") ? (
                  <Link
                    href={`/admin/customers/${request.customerId}`}
                    className="text-primary underline underline-offset-4"
                  >
                    {request.purchaser.name}
                  </Link>
                ) : (
                  request.purchaser.name
                )}
              </Row>
              <Row label="Phone">{request.purchaser.phone}</Row>
              {request.purchaser.email && (
                <Row label="Email">
                  <span className="break-all">{request.purchaser.email}</span>
                </Row>
              )}
            </dl>
          </Panel>
        </div>

        <div className="grid min-w-0 content-start gap-6">
          <Panel title="Quotations">
            {quotations.length === 0 ? (
              <p className="text-muted">No quotation has been sent yet.</p>
            ) : (
              <ul className="divide-border -my-4 divide-y">
                {quotations.map((quote) => {
                  const quoteState = QUOTE_STATUS[quote.status];
                  const order = orders.find((o) => o.id === quote.orderId);
                  return (
                    <li key={quote.id} className="py-4">
                      <div className="flex items-start justify-between gap-3">
                        <p className="font-display text-wine text-2xl tabular-nums">
                          {formatMoney(quote.total)}
                        </p>
                        <Badge tone={quoteState.tone}>{quoteState.label}</Badge>
                      </div>
                      <ul className="mt-2 space-y-1 text-sm">
                        {quote.items.map((item, index) => (
                          <li key={index} className="flex justify-between gap-4">
                            <span>{item.description}</span>
                            <span className="shrink-0 tabular-nums">
                              {formatMoney(item.amount)}
                            </span>
                          </li>
                        ))}
                      </ul>
                      {quote.note && <p className="mt-2 text-sm">Note: {quote.note}</p>}
                      <p className="text-muted mt-2 text-xs">
                        Sent {formatDateTime(quote.createdAt)}
                        {quote.createdBy ? ` by ${quote.createdBy}` : ""}
                        {quote.validUntil
                          ? ` · valid until ${formatBusinessDate(quote.validUntil, "short")}`
                          : ""}
                        {quote.respondedAt
                          ? ` · answered ${formatDateTime(quote.respondedAt)}`
                          : ""}
                      </p>
                      {order && (
                        <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                          Order{" "}
                          {seeOrders ? (
                            <Link
                              href={`/admin/orders/${order.id}`}
                              className="text-primary font-semibold underline underline-offset-4"
                            >
                              {order.reference}
                            </Link>
                          ) : (
                            <strong>{order.reference}</strong>
                          )}
                          <OrderStatusBadge status={order.status} />
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          <Panel
            title={request.status === "quoted" ? "Send a revised quotation" : "Send a quotation"}
          >
            {quotable ? (
              <>
                {request.status === "quoted" && (
                  <Notice tone="info" className="mb-4">
                    Sending a new quotation replaces the one the customer has not answered yet.
                  </Notice>
                )}
                <ActionForm
                  action={sendQuotationAction}
                  className="grid gap-4"
                  submitLabel="Send quotation"
                >
                  <input type="hidden" name="requestId" value={request.id} />
                  {LINES.map((line) => (
                    <fieldset key={line} className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_9rem]">
                      <legend className="sr-only">Quotation line {line}</legend>
                      <Field
                        label={`Line ${line} description`}
                        htmlFor={`quote-description-${line}`}
                        optional={line > 1}
                      >
                        <Input
                          id={`quote-description-${line}`}
                          name="description"
                          maxLength={120}
                          required={line === 1}
                          placeholder={
                            line === 1 ? "e.g. Bespoke rose and lily bouquet" : undefined
                          }
                        />
                      </Field>
                      <Field
                        label="Price (NLe)"
                        htmlFor={`quote-amount-${line}`}
                        optional={line > 1}
                      >
                        <Input
                          id={`quote-amount-${line}`}
                          name="amount"
                          inputMode="decimal"
                          required={line === 1}
                          autoComplete="off"
                        />
                      </Field>
                    </fieldset>
                  ))}
                  <Field label="Note to the customer" htmlFor="quote-note" optional>
                    <Textarea id="quote-note" name="note" maxLength={500} className="min-h-20" />
                  </Field>
                  <Field label="Valid for (days)" htmlFor="quote-valid" hint="Between 1 and 30.">
                    <Input
                      id="quote-valid"
                      name="validDays"
                      type="number"
                      min={1}
                      max={30}
                      defaultValue={7}
                      required
                      className="max-w-32"
                    />
                  </Field>
                </ActionForm>
                <p className="text-muted mt-3 text-xs">
                  Nothing is charged for a quotation. If the customer accepts, an order is created
                  awaiting the initial payment at the custom-bouquet rate from the payment policy.
                  {getEnv().isDemo ? " Demonstration: the notification is simulated." : ""}
                </p>
              </>
            ) : (
              <p className="text-muted">
                This request is {state.label.toLowerCase()} and can no longer be quoted.
              </p>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
