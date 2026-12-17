import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/admin/action-form";
import { formatDateTime, PURPOSE_LABELS } from "@/components/admin/ops/format";
import { PageHeader, Panel } from "@/components/admin/ui";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Notice } from "@/components/ui/misc";
import { getEnv } from "@/config/env";
import { demoAccessToken } from "@/db/seeds";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/db/seeds/people";
import {
  demoExpireAction,
  demoResetAction,
  demoSimulatePaymentAction,
} from "@/features/admin/ops-actions";
import { getDemoState } from "@/features/admin/ops-queries";
import { requireAdminPage } from "@/lib/auth/session";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: "Demo controls" };

const OUTCOMES = [
  { value: "success", label: "Success", hint: "Verified payment for the full attempt." },
  { value: "underpaid", label: "Underpaid", hint: "Less than requested arrives — flagged." },
  { value: "duplicate", label: "Duplicate event", hint: "Same event twice — credited once." },
  { value: "pending", label: "Still pending", hint: "No money yet." },
  { value: "failed", label: "Failed", hint: "Declined by the wallet." },
  { value: "cancelled", label: "Cancelled", hint: "Customer backed out." },
  { value: "expired", label: "Expired", hint: "Checkout timed out." },
] as const;

const SCRIPT = [
  "Storefront: browse the shop, open an arrangement, personalise the wrap, extras and greeting card.",
  "Checkout: choose collection or delivery and see the required initial payment — it comes from the payment policy, not the page.",
  "Pay the initial payment with the simulated provider, then show that the order waits for the shop to confirm.",
  "Overview: today’s tiles, the collections chart and the difference between order value, payments received and outstanding balances.",
  "Open MF-1024 (preparing, deposit paid): mark it ready, then try to record collection — it is refused until the balance is settled.",
  "Record the balance as an offline cash payment with a reason, then record collection and complete the order.",
  "Customer view of MF-1024: the tracking page with its timeline and the Pay remaining balance option.",
  "Payments: a simulated underpayment appears under Needs attention; a duplicate event is only credited once.",
  "Refunds: decline or cancel a paid order with a reason and resolve the refund request that opens automatically.",
  "Settings → Payments: change the deposit percentage and show that existing orders keep their own snapshot.",
];

export default async function AdminDemoPage() {
  // Demo tooling does not exist outside demonstration mode.
  if (!getEnv().isDemo) notFound();
  await requireAdminPage("demo.control");
  const state = await getDemoState();
  const trackingHref = `/track-order/${demoAccessToken("MF-1024")}`;

  return (
    <>
      <PageHeader
        title="Demo controls"
        description="Tools for presenting the demonstration. They only exist in demo mode and only touch the embedded demo database."
      />
      <Notice tone="warning" className="mb-6">
        Everything here is fictional: simulated payments, invented customers and illustrative
        prices. No real messages are sent and no money moves.
      </Notice>

      <div className="grid gap-6 xl:grid-cols-2">
        <div className="grid min-w-0 content-start gap-6">
          <Panel title="The MF-1024 scenario">
            {state.scenario ? (
              <>
                <p className="mb-3">
                  K. Sesay’s birthday bouquet for Mariama — a collection order with the deposit paid
                  and a balance still to settle.
                </p>
                <div className="mb-4 flex flex-wrap gap-2">
                  <OrderStatusBadge status={state.scenario.status} />
                  <PaymentStatusBadge status={state.scenario.paymentStatus} />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/admin/orders/${state.scenario.id}`}
                    className={buttonClasses({ size: "sm" })}
                  >
                    Open in shop manager
                  </Link>
                  <Link
                    href={trackingHref}
                    className={buttonClasses({ variant: "outline", size: "sm" })}
                  >
                    Customer tracking page
                  </Link>
                </div>
                <p className="text-muted mt-3 text-xs">
                  If the order has been moved on during a run-through, reset the demo data to return
                  it to “Preparing · Deposit paid”.
                </p>
              </>
            ) : (
              <p className="text-muted">
                Order MF-1024 is not in the database. Reset the demo data to restore it.
              </p>
            )}
          </Panel>

          <Panel title="Pending simulated payments">
            {state.pending.length === 0 ? (
              <p className="text-muted">
                No simulated payment is waiting. Start a checkout or a balance payment on the
                storefront and it will appear here.
              </p>
            ) : (
              <ul className="divide-border -my-4 divide-y">
                {state.pending.map((row) => (
                  <li key={row.attempt.id} className="py-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/admin/orders/${row.orderId}`}
                        className="text-primary font-semibold underline underline-offset-4"
                      >
                        {row.orderReference}
                      </Link>
                      <OrderStatusBadge status={row.orderStatus} />
                    </div>
                    <p className="text-sm">
                      {PURPOSE_LABELS[row.attempt.purpose] ?? row.attempt.purpose} of{" "}
                      <strong>{formatMoney(row.attempt.amount)}</strong> · started{" "}
                      {formatDateTime(row.attempt.createdAt)}
                    </p>
                    <p className="text-muted mb-3 text-xs break-all">{row.attempt.reference}</p>
                    {row.attempt.providerSessionId ? (
                      <div
                        className="flex flex-wrap gap-2"
                        role="group"
                        aria-label={`Simulate an outcome for ${row.orderReference}`}
                      >
                        {OUTCOMES.map((outcome) => (
                          <ActionForm
                            key={outcome.value}
                            action={demoSimulatePaymentAction}
                            submitLabel={outcome.label}
                            submitProps={{
                              size: "sm",
                              variant: outcome.value === "success" ? "primary" : "outline",
                              title: outcome.hint,
                            }}
                            className="max-w-full"
                          >
                            <input
                              type="hidden"
                              name="sessionId"
                              value={row.attempt.providerSessionId ?? ""}
                            />
                            <input type="hidden" name="outcome" value={outcome.value} />
                          </ActionForm>
                        ))}
                      </div>
                    ) : (
                      <p className="text-muted text-sm">
                        This attempt has no checkout session yet, so no outcome can be simulated.
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <dl className="text-muted border-border mt-5 grid gap-1 border-t pt-3 text-xs">
              {OUTCOMES.map((outcome) => (
                <div key={outcome.value} className="flex gap-2">
                  <dt className="text-foreground shrink-0 font-medium">{outcome.label}:</dt>
                  <dd>{outcome.hint}</dd>
                </div>
              ))}
            </dl>
          </Panel>

          <Panel title="Unpaid orders past their payment window">
            <p className="mb-3">
              {state.overdue === 0
                ? "No unpaid order is past its payment window right now."
                : `${state.overdue} unpaid order${state.overdue === 1 ? " is" : "s are"} past the payment window and still holding stock.`}
            </p>
            <ActionForm
              action={demoExpireAction}
              submitLabel="Release expired reservations"
              submitProps={{ variant: "outline", size: "sm" }}
            />
            <p className="text-muted mt-2 text-xs">
              Expires those orders and returns their reserved stock. Orders with a verified initial
              payment are never expired.
            </p>
          </Panel>
        </div>

        <div className="grid min-w-0 content-start gap-6">
          <Panel title="Demo script">
            <ol className="list-decimal space-y-2 pl-5">
              {SCRIPT.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </Panel>

          <Panel title="Demo sign-in details">
            <ul className="divide-border -my-3 divide-y">
              {DEMO_ACCOUNTS.map((account) => (
                <li key={account.key} className="py-3">
                  <p className="font-medium capitalize">{account.role}</p>
                  <p className="text-sm break-all">{account.email}</p>
                  <p className="text-muted text-xs">
                    {account.role === "customer"
                      ? "Signs in on the shop"
                      : "Signs in at /admin/login"}
                  </p>
                </li>
              ))}
            </ul>
            <p className="border-border mt-3 border-t pt-3 text-sm">
              Shared demo password: <code className="font-semibold">{DEMO_PASSWORD}</code>
            </p>
            <p className="text-muted mt-1 text-xs">These accounts never work in live mode.</p>
          </Panel>

          <Panel title="Reset demo data">
            <p className="mb-3">
              Deletes every order, payment, customer and setting in the demo database and restores
              the seeded starting point, dated from now.
            </p>
            <details className="border-border rounded-md border">
              <summary className="text-primary flex min-h-11 cursor-pointer items-center px-4 text-sm font-medium">
                I want to reset the demo…
              </summary>
              <div className="px-4 pb-4">
                <p className="mb-3 text-sm">
                  This cannot be undone. Anything created during this session will be lost.
                </p>
                <ActionForm
                  action={demoResetAction}
                  submitLabel="Reset and reseed demo data"
                  submitProps={{ variant: "danger", size: "sm" }}
                />
              </div>
            </details>
          </Panel>
        </div>
      </div>
    </>
  );
}
