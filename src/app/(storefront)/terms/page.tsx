import type { Metadata } from "next";
import Link from "next/link";
import { PolicyPage, type PolicySection } from "@/components/content/policy-page";
import { formatLead } from "@/features/content/format";
import { getActivePolicy, getSettings } from "@/features/settings/service";

export const metadata: Metadata = {
  title: "Terms of use",
  description:
    "The terms that apply when you order flowers from Mels’ Florist Enterprise: ordering, payment, confirmation, delivery and collection.",
  alternates: { canonical: "/terms" },
};

export default async function TermsPage() {
  const [{ business }, { config: policy }] = await Promise.all([getSettings(), getActivePolicy()]);

  const sections: PolicySection[] = [
    {
      id: "about-these-terms",
      title: "About these terms",
      body: (
        <p>
          These terms apply when you use this website and when you order from {business.name},{" "}
          {business.address.street}, {business.address.landmark}, {business.address.city}. By
          placing an order you confirm that you have read them. They sit alongside the{" "}
          <Link href="/refund-policy">cancellation and refund policy</Link>, the{" "}
          <Link href="/delivery-information">delivery information</Link> and the{" "}
          <Link href="/privacy">privacy policy</Link>.
        </p>
      ),
    },
    {
      id: "products",
      title: "Our flowers",
      body: (
        <>
          <p>
            Every bouquet is arranged by hand from fresh flowers. Photographs show the style of an
            arrangement; shades, sizes and individual blooms vary naturally, and your bouquet will
            not be identical to the picture.
          </p>
          <p>
            Images marked “Illustrative” are not photographs of the shop’s own work and are shown
            only to indicate a style.
          </p>
        </>
      ),
    },
    {
      id: "prices",
      title: "Prices",
      body: (
        <p>
          Prices are shown in new leones (NLe). The price shown as you personalise a bouquet is an
          estimate; the total is recalculated when you check out, and the checkout total is the one
          that applies. If a price has changed since you added an item to your bag, you are told
          before you pay. Delivery fees depend on the delivery area and are shown at checkout.
        </p>
      ),
    },
    {
      id: "placing-an-order",
      title: "Placing an order",
      body: (
        <>
          <p>
            An order is placed when you complete the checkout and make the required initial payment.
            Your flowers are held for {policy.paymentExpiryMinutes} minutes while you pay; if the
            payment is not completed in that time the order expires and nothing is owed.
          </p>
          <p>
            After your initial payment is verified, the order is sent to the shop for confirmation.
            The shop may decline an order it cannot fulfil — for example if the flowers or the time
            requested are not available. If an order you have paid towards is declined or cancelled,
            a refund of the amount received is opened for review as described in the{" "}
            <Link href="/refund-policy">refund policy</Link>.
          </p>
        </>
      ),
    },
    {
      id: "payment",
      title: "Payment",
      body: (
        <>
          <p>
            A minimum initial payment is required on every order. Under the current policy it is{" "}
            {policy.defaultDepositPercent}% for bouquets from the collection,{" "}
            {policy.customBouquetDepositPercent}% for custom bouquets and{" "}
            {policy.sameDayDepositPercent}% for same-day orders
            {policy.deliveryFeeUpfront ? ", plus the full delivery fee" : ""}. The exact amount is
            shown before you pay. The terms that apply to your order are the ones shown when you
            place it; later changes to the policy affect new orders only.
          </p>
          <p>
            {policy.balanceRequiredBeforeDispatch
              ? "Any remaining balance must be paid before a delivery order leaves the shop. "
              : ""}
            Please settle the balance at least {formatLead(policy.balanceDueHoursBefore)} before
            your delivery or collection time.
            {policy.allowBalanceAtPickup
              ? " For collection orders the balance may instead be paid at the shop when you collect."
              : ""}
          </p>
          <p>
            A payment counts only once it has been verified with the payment provider. Returning to
            this website from a payment page is not, on its own, confirmation that a payment
            succeeded. A failed balance payment does not cancel your order or affect what you have
            already paid.
          </p>
        </>
      ),
    },
    {
      id: "delivery-and-collection",
      title: "Delivery and collection",
      body: (
        <>
          <p>
            You are responsible for giving an accurate recipient name, address and landmark, and a
            phone number on which someone can be reached. Delivery is planned within the time window
            you choose, but traffic, weather and other events outside the shop’s control can cause
            delays.
          </p>
          <p>
            If a delivery cannot be completed because the details given were wrong or nobody was
            available to receive it, please contact the shop to arrange what happens next. For
            collection orders, please collect within the time you selected.
          </p>
        </>
      ),
    },
    {
      id: "custom-requests",
      title: "Custom requests and quotations",
      body: (
        <p>
          When you ask for a bespoke arrangement, the shop reviews your request and may send a
          quotation. A request is not an order: nothing is charged, and nothing is reserved, until
          you accept a quotation and make the required initial payment.
        </p>
      ),
    },
    {
      id: "cancellations",
      title: "Changes, cancellations and refunds",
      body: (
        <p>
          These are covered in the <Link href="/refund-policy">cancellation and refund policy</Link>
          , which forms part of these terms.
        </p>
      ),
    },
    {
      id: "accounts-and-reviews",
      title: "Accounts and reviews",
      body: (
        <>
          <p>
            You do not need an account to order. If you create one, keep your password to yourself;
            you are responsible for orders placed through your account.
          </p>
          <p>
            Reviews can be left once an order has been completed. They are read by the shop before
            they are published, and the shop may decline to publish reviews that are abusive,
            unrelated to an order or that include personal information.
          </p>
        </>
      ),
    },
    {
      id: "acceptable-use",
      title: "Using this website",
      body: (
        <p>
          Please do not misuse the website: do not attempt to access other people’s orders, disrupt
          the service, or submit false orders or payments. We may refuse or cancel orders where we
          reasonably believe this is happening.
        </p>
      ),
    },
    {
      id: "contact",
      title: "Questions",
      body: (
        <p>
          If anything here is unclear, please ask before you order. The shop’s details are on the{" "}
          <Link href="/contact">contact page</Link>. These terms are a draft and will be reviewed by
          the business, and where appropriate by a legal adviser, before the website opens to the
          public.
        </p>
      ),
    },
  ];

  return (
    <PolicyPage
      path="/terms"
      title={
        <>
          Terms <span className="display-italic">of use.</span>
        </>
      }
      lede="The essentials of ordering from us, written to be read."
      sections={sections}
    />
  );
}
