import type { Metadata } from "next";
import Link from "next/link";
import { PolicyPage, type PolicySection } from "@/components/content/policy-page";
import { getSettings } from "@/features/settings/service";

export const metadata: Metadata = {
  title: "Privacy policy",
  description:
    "What personal information Mels’ Florist Enterprise collects when you order flowers, why, and the choices you have.",
  alternates: { canonical: "/privacy" },
};

export default async function PrivacyPage() {
  const { business } = await getSettings();
  const where = `${business.address.street}, ${business.address.landmark}, ${business.address.city}, ${business.address.country}`;

  const sections: PolicySection[] = [
    {
      id: "who-we-are",
      title: "Who we are",
      body: (
        <p>
          This website is operated for {business.name}, a florist at {where}. In this policy, “we”
          and “the shop” mean {business.name}. You can reach us using the details on the{" "}
          <Link href="/contact">contact page</Link>.
        </p>
      ),
    },
    {
      id: "what-we-collect",
      title: "Information we collect",
      body: (
        <>
          <p>We collect only what is needed to take, prepare and hand over your order.</p>
          <ul>
            <li>
              <strong>About you, the purchaser:</strong> your name and phone number, and, if you
              give them, a WhatsApp number and an email address.
            </li>
            <li>
              <strong>About the recipient:</strong> their name and, for delivery, the address, a
              nearby landmark, delivery instructions and optionally a phone number.
            </li>
            <li>
              <strong>About the order:</strong> what you ordered, the date and time chosen, your
              card message, any notes for the florist and your surprise preferences.
            </li>
            <li>
              <strong>About payments:</strong> the amounts, times, status and reference of each
              payment. We do not receive or store your mobile money PIN, card number or other
              payment credentials; those are handled by the payment provider.
            </li>
            <li>
              <strong>If you create an account:</strong> your sign-in details. Passwords are stored
              in hashed form, never as readable text.
            </li>
            <li>
              <strong>If you request a custom arrangement or leave a review:</strong> the
              description, any reference images you upload, and the review text and display name you
              choose.
            </li>
          </ul>
        </>
      ),
    },
    {
      id: "how-we-use-it",
      title: "How we use it",
      body: (
        <>
          <ul>
            <li>To prepare your flowers and deliver them, or have them ready for collection.</li>
            <li>To contact you, or the recipient where necessary, about that order.</li>
            <li>To take and verify payments, and to review refund requests.</li>
            <li>To show you your order’s progress and your order history.</li>
            <li>To keep the website secure and to prevent misuse.</li>
          </ul>
          <p>
            We do not sell personal information, and we do not use a recipient’s details for
            marketing.
          </p>
        </>
      ),
    },
    {
      id: "recipients",
      title: "When you give us someone else’s details",
      body: (
        <p>
          Sending flowers means telling us about another person. Please only give a recipient’s
          details for the purpose of delivering your gift. We use them for that delivery only. If
          you choose to keep your name private or leave the card unsigned, we will not share your
          identity with the recipient, but we still keep your details so that we can process the
          order.
        </p>
      ),
    },
    {
      id: "sharing",
      title: "Who we share it with",
      body: (
        <>
          <p>We share information only where it is needed to complete your order:</p>
          <ul>
            <li>the payment provider, to process and verify your payment;</li>
            <li>the person delivering your flowers, who needs the recipient’s name and address;</li>
            <li>
              companies that host this website and its database on our behalf, under their own
              security obligations;
            </li>
            <li>authorities, where the law requires it.</li>
          </ul>
        </>
      ),
    },
    {
      id: "whatsapp",
      title: "WhatsApp and phone",
      body: (
        <p>
          WhatsApp links on this site open WhatsApp on your device with a short message that you can
          edit before sending. Nothing is sent until you press send, and we never place addresses or
          payment details in those links. Conversations you have with the shop on WhatsApp are also
          subject to WhatsApp’s own terms and privacy policy.
        </p>
      ),
    },
    {
      id: "cookies",
      title: "Cookies and storage on your device",
      body: (
        <>
          <p>This website uses a small number of cookies that are necessary for it to work:</p>
          <ul>
            <li>a sign-in cookie, if you log in to an account;</li>
            <li>
              a private order cookie, set when you place an order, so the device you ordered from
              can open that order again.
            </li>
          </ul>
          <p>
            Your bag and your favourites are stored in your browser on your own device so they are
            still there when you return. This website does not currently use advertising or
            third-party analytics cookies.
          </p>
        </>
      ),
    },
    {
      id: "tracking-links",
      title: "Order tracking links",
      body: (
        <p>
          Each order has a private tracking link. Anyone who has the link can see that order’s
          status and payment summary, so please keep it to yourself. An order reference on its own
          does not give access to an order.
        </p>
      ),
    },
    {
      id: "retention",
      title: "How long we keep it",
      body: (
        <p>
          We keep order and payment records for as long as they are needed to run the business,
          resolve queries and meet accounting and legal obligations. The specific retention periods
          will be confirmed by the business before this policy is finalised.
        </p>
      ),
    },
    {
      id: "your-choices",
      title: "Your choices",
      body: (
        <p>
          You can ask the shop what information it holds about you, ask for it to be corrected, or
          ask for it to be deleted where it is no longer needed for an order, a payment record or a
          legal obligation. To make a request, use the details on the{" "}
          <Link href="/contact">contact page</Link>.
        </p>
      ),
    },
    {
      id: "changes",
      title: "Changes to this policy",
      body: (
        <p>
          If this policy changes, the updated version will be published on this page. This draft
          will be reviewed by the business, and where appropriate by a legal adviser, before the
          website opens to the public.
        </p>
      ),
    },
  ];

  return (
    <PolicyPage
      path="/privacy"
      title={
        <>
          Privacy <span className="display-italic">policy.</span>
        </>
      }
      lede="A plain-language account of the information we need to send flowers on your behalf, and what we do with it."
      sections={sections}
    />
  );
}
