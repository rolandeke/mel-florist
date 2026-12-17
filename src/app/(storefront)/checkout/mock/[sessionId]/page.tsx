import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { MockCheckout } from "@/components/checkout/mock-checkout";
import { getEnv } from "@/config/env";
import { getDb, schema as s } from "@/db/client";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = {
  title: "Demo payment",
  robots: { index: false, follow: false },
};

/** Simulated hosted payment page. Does not exist outside demo mode. */
export default async function MockCheckoutPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  if (!getEnv().isDemo) notFound();
  const { sessionId } = await params;
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(sessionId)) notFound();
  const db = await getDb();
  const [row] = await db
    .select({ attempt: s.paymentAttempts, reference: s.orders.reference })
    .from(s.paymentAttempts)
    .innerJoin(s.orders, eq(s.orders.id, s.paymentAttempts.orderId))
    .where(
      and(
        eq(s.paymentAttempts.provider, "mock"),
        eq(s.paymentAttempts.providerSessionId, sessionId),
      ),
    )
    .limit(1);
  if (!row) notFound();
  const { attempt } = row;
  if (!["CREATED", "PENDING"].includes(attempt.status))
    redirect(`/api/payments/return?attempt=${encodeURIComponent(attempt.reference)}`);

  return (
    <div className="container-page flex justify-center py-10 lg:py-16">
      <div className="w-full max-w-md">
        <p
          role="note"
          className="border-accent bg-warning-surface text-warning mb-5 rounded-md border px-4 py-3 text-center font-medium"
        >
          Demo payment — no real money will be charged.
        </p>
        <div className="border-border bg-surface rounded-lg border p-6 sm:p-8">
          <p className="eyebrow mb-2">Simulated payment provider</p>
          <h1 className="text-title">Approve this payment?</h1>
          <dl className="border-border my-6 space-y-2 border-y py-4 text-[0.95rem]">
            <div className="flex justify-between">
              <dt className="text-muted">To</dt>
              <dd>Mels’ Florist Enterprise</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Order</dt>
              <dd>{row.reference}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Payment reference</dt>
              <dd>{attempt.reference}</dd>
            </div>
            <div className="flex items-baseline justify-between pt-2">
              <dt className="font-medium">Amount</dt>
              <dd className="text-2xl font-semibold tabular-nums">{formatMoney(attempt.amount)}</dd>
            </div>
          </dl>
          <MockCheckout
            sessionId={sessionId}
            attemptReference={attempt.reference}
            amountLabel={formatMoney(attempt.amount)}
          />
        </div>
        <p className="text-muted mt-4 text-center text-sm">
          This page stands in for the payment partner’s own secure page. A real provider never
          shares your PIN or card details with the shop.
        </p>
      </div>
    </div>
  );
}
