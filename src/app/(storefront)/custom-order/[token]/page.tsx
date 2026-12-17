import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { QuotationResponse } from "@/components/builder/quotation-response";
import { whatsappLink } from "@/components/layout/nav";
import { buttonClasses } from "@/components/ui/button";
import { Notice } from "@/components/ui/misc";
import { getDb, schema as s } from "@/db/client";
import { findRequestByToken } from "@/features/custom-orders/service";
import { formatBusinessDate } from "@/features/scheduling/domain";
import { getActivePolicy, getSettings } from "@/features/settings/service";
import { formatMoney, percentOfCeil } from "@/lib/money";

export const metadata: Metadata = {
  title: "Your custom request",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function CustomRequestPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ sent?: string }>;
}) {
  const [{ token }, { sent }] = await Promise.all([params, searchParams]);
  const found = await findRequestByToken(token);
  if (!found) notFound();
  const { request, quotation } = found;
  const [policy, settings] = await Promise.all([getActivePolicy(), getSettings()]);
  const db = await getDb();
  const order = quotation?.orderId
    ? (
        await db
          .select({ reference: s.orders.reference })
          .from(s.orders)
          .where(eq(s.orders.id, quotation.orderId))
          .limit(1)
      )[0]
    : undefined;
  const percent = policy.config.customBouquetDepositPercent;
  const facts = [
    ["Occasion", request.occasion],
    ["For", request.recipientType],
    ["Colours", request.colours.join(", ")],
    ["Flowers", request.preferredFlowers.join(", ")],
    ["Avoid", request.avoid],
    ["Budget", request.budget ? formatMoney(request.budget) : null],
    ["Needed", request.fulfilmentDate ? formatBusinessDate(request.fulfilmentDate) : null],
    ["Notes", request.instructions],
  ].filter((f): f is [string, string] => Boolean(f[1]));

  return (
    <div className="container-page py-10 lg:py-16">
      <div className="mx-auto max-w-2xl">
        <p className="eyebrow mb-2">Custom request {request.reference}</p>
        <h1 className="text-section">
          {quotation?.status === "sent"
            ? "Your quotation is ready"
            : sent
              ? "Thank you — we have your request"
              : "Your custom request"}
        </h1>
        {sent && (
          <Notice tone="success" className="mt-5" title="Keep this page">
            Bookmark or save this link — it is how you will see and answer our quotation. Only
            people with the link can open it.
          </Notice>
        )}

        {quotation?.status === "sent" && (
          <section
            aria-labelledby="quote-heading"
            className="border-accent bg-surface mt-8 rounded-md border p-5 sm:p-7"
          >
            <h2 id="quote-heading" className="text-title">
              Quotation
            </h2>
            <ul className="divide-border border-border mt-4 divide-y border-y">
              {quotation.items.map((i) => (
                <li key={i.description} className="flex justify-between gap-4 py-2.5">
                  <span>{i.description}</span>
                  <span className="shrink-0 tabular-nums">{formatMoney(i.amount)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 flex justify-between text-lg font-semibold">
              <span>Total</span>
              <span className="tabular-nums">{formatMoney(quotation.total)}</span>
            </p>
            {quotation.note && (
              <p className="font-display mt-3 text-xl italic">“{quotation.note}”</p>
            )}
            <p className="text-muted mt-3 text-sm">
              Accepting creates your order. A minimum payment of {percent}% (
              {formatMoney(percentOfCeil(quotation.total, percent))}) secures it; delivery, if
              needed, is arranged with the shop.
              {quotation.validUntil && ` Valid until ${formatBusinessDate(quotation.validUntil)}.`}
            </p>
            <div className="mt-5">
              <QuotationResponse token={token} acceptLabel="Accept and continue to payment" />
            </div>
          </section>
        )}
        {quotation?.status === "accepted" && order && (
          <Notice tone="success" className="mt-6" title="Quotation accepted">
            Your order {order.reference} has been created.{" "}
            <Link
              href={`/order-confirmation/${order.reference}`}
              className="underline underline-offset-4"
            >
              View the order
            </Link>
          </Notice>
        )}
        {quotation?.status === "declined" && (
          <Notice className="mt-6">
            You declined this quotation. Nothing was charged. Message the shop if you would like a
            different design.
          </Notice>
        )}
        {quotation?.status === "expired" && (
          <Notice tone="warning" className="mt-6">
            This quotation has expired. Message the shop for an updated one.
          </Notice>
        )}
        {!quotation && (
          <p className="mt-5 text-lg">
            Our florist is reviewing your request and will send a quotation here. Nothing is charged
            until you accept it.
          </p>
        )}

        <section aria-labelledby="request-heading" className="mt-10">
          <h2 id="request-heading" className="text-title">
            What you asked for
          </h2>
          <dl className="divide-border border-border mt-4 divide-y border-y">
            {facts.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[7rem_1fr] gap-3 py-2.5">
                <dt className="text-muted">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </section>
        <a
          href={whatsappLink(
            settings.business.whatsapp,
            `Hello Mels’ Florist, I have a question about custom request ${request.reference}.`,
          )}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClasses({ variant: "outline" }) + " mt-8"}
        >
          Message the shop on WhatsApp
        </a>
      </div>
    </div>
  );
}
