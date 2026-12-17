import type { Metadata } from "next";
import Link from "next/link";
import { PolicyPage, type PolicySection } from "@/components/content/policy-page";
import { getActivePolicy } from "@/features/settings/service";

export const metadata: Metadata = {
  title: "Cancellation and refund policy",
  description:
    "How cancellations and refunds work at Mels’ Florist Enterprise: the initial payment, how refunds are requested and reviewed, and what happens if a payment fails.",
  alternates: { canonical: "/refund-policy" },
};

export default async function RefundPolicyPage() {
  const { config: policy } = await getActivePolicy();

  const sections: PolicySection[] = [
    {
      id: "summary",
      title: "In short",
      body: (
        <ul>
          <li>Every order needs a minimum initial payment before it is sent to the shop.</li>
          <li>You can cancel an order yourself at any point before you have paid for it.</li>
          <li>
            After a payment has been made, cancellations and refunds are requested from the shop and
            reviewed by a person. They are not automatic.
          </li>
          <li>
            A failed balance payment never cancels your order and never forfeits what you have
            already paid.
          </li>
        </ul>
      ),
    },
    {
      id: "initial-payment",
      title: "The initial payment",
      body: (
        <>
          <p>
            The initial payment secures your flowers and the florist’s time. Under the current
            policy the minimum is {policy.defaultDepositPercent}% for bouquets from the collection,{" "}
            {policy.customBouquetDepositPercent}% for custom bouquets and{" "}
            {policy.sameDayDepositPercent}% for same-day orders
            {policy.deliveryFeeUpfront ? ", plus the full delivery fee" : ""}. The exact amount is
            shown at checkout before you pay.
          </p>
          <p>
            The payment terms shown when you place your order are saved with it and do not change
            afterwards.
          </p>
        </>
      ),
    },
    {
      id: "shop-statement",
      title: "The shop’s refund terms",
      body: (
        <>
          <p>The refund terms currently set by the shop are:</p>
          <blockquote className="border-accent font-display text-wine mt-4 border-l pl-5 text-[1.3rem] leading-snug">
            {policy.refundPolicy}
          </blockquote>
        </>
      ),
    },
    {
      id: "before-payment",
      title: "Cancelling before you pay",
      body: (
        <p>
          Until a payment has been made you can cancel the order yourself, or simply leave it: an
          unpaid order expires after {policy.paymentExpiryMinutes} minutes, the flowers held for it
          are released and nothing is owed.
        </p>
      ),
    },
    {
      id: "after-payment",
      title: "Cancelling after you have paid",
      body: (
        <>
          <p>
            Contact the shop as early as you can, quoting your order reference. The shop’s details
            are on the <Link href="/contact">contact page</Link>. Only the shop can cancel an order
            once a payment has been received.
          </p>
          <p>
            When a paid order is cancelled, a refund request for the amount received is opened
            automatically and your order shows that a refund is being reviewed. The shop then
            decides the request in line with its refund terms above, taking into account whether
            preparation of your flowers had begun.
          </p>
        </>
      ),
    },
    {
      id: "declined",
      title: "If the shop cannot fulfil your order",
      body: (
        <p>
          After your initial payment, the shop confirms each order. If it has to decline or cancel
          an order it cannot fulfil, the amount you have paid is not kept silently: a refund request
          for it is opened and reviewed in the same way.
        </p>
      ),
    },
    {
      id: "how-refunds-are-paid",
      title: "How refunds are reviewed and paid",
      body: (
        <>
          <p>
            Each refund request is reviewed by the shop, which either completes it or declines it.
            The shop may also propose a partial refund. Your order page shows when a refund is being
            reviewed and what was decided.
          </p>
          <p>
            Approved refunds are returned by the original payment method where possible. A refund
            can never be more than the amount you have paid. How long a refund takes to reach you
            depends on the payment provider; the shop will confirm expected timings before this
            policy is finalised.
          </p>
        </>
      ),
    },
    {
      id: "failed-payments",
      title: "Failed or interrupted payments",
      body: (
        <>
          <p>
            If a payment fails, is abandoned or times out, no money is recorded against your order
            for that attempt. If it was your first payment, the unpaid order simply expires. If it
            was a balance payment, your order and your earlier payments are untouched and you can
            try again.
          </p>
          <p>
            If you believe you were charged for a payment that the website shows as failed, contact
            the shop with your order reference so that it can be checked against the payment
            provider’s records.
          </p>
        </>
      ),
    },
    {
      id: "problems",
      title: "If something is wrong with your flowers",
      body: (
        <p>
          Please tell the shop as soon as possible, ideally on the day, with a photograph and your
          order reference. Flowers are perishable, so prompt contact makes it much easier to put
          things right. Each case is reviewed individually by the shop.
        </p>
      ),
    },
    {
      id: "review",
      title: "Status of this policy",
      body: (
        <p>
          This page is a draft that describes how the website behaves today. It will be reviewed by
          the business, and where appropriate by a legal adviser, before the website opens to the
          public. See also the <Link href="/terms">terms of use</Link>.
        </p>
      ),
    },
  ];

  return (
    <PolicyPage
      path="/refund-policy"
      title={
        <>
          Cancellations <span className="display-italic">and refunds.</span>
        </>
      }
      lede="What happens to your money if plans change, written to match how ordering and payment actually work on this site."
      sections={sections}
    />
  );
}
