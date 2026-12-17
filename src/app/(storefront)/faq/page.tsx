import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/content/json-ld";
import { PageIntro } from "@/components/content/page-intro";
import { whatsappLink } from "@/components/layout/nav";
import { Disclosure } from "@/components/ui/accordion";
import { buttonClasses } from "@/components/ui/button";
import { Notice } from "@/components/ui/misc";
import { getEnv } from "@/config/env";
import { formatLead, formatMinutes } from "@/features/content/format";
import { loadCatalogue } from "@/features/catalogue/queries";
import { getActivePolicy, getSettings } from "@/features/settings/service";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = {
  title: "Frequently asked questions",
  description:
    "How ordering, the initial payment, balances, delivery, collection, surprise gifts, custom bouquets, refunds and order tracking work at Mels’ Florist Enterprise.",
  alternates: { canonical: "/faq" },
};

interface Faq {
  q: string;
  /** Paragraphs. Plain text so the page and the structured data always say the same thing. */
  a: string[];
  link?: { href: string; label: string };
}
interface FaqGroup {
  id: string;
  title: string;
  items: Faq[];
}

export default async function FaqPage() {
  const [{ config: policy }, settings, catalogue] = await Promise.all([
    getActivePolicy(),
    getSettings(),
    loadCatalogue(),
  ]);
  const demo = getEnv().isDemo;
  const cutoff = formatMinutes(settings.scheduling.sameDayCutoffMinutes);
  const leads = catalogue.products.map((p) => p.leadTimeHours);
  const minLead = leads.length ? Math.min(...leads) : null;
  const maxLead = leads.length ? Math.max(...leads) : null;
  const fullOnly = policy.defaultDepositPercent >= 100;

  const groups: FaqGroup[] = [
    {
      id: "ordering",
      title: "Ordering",
      items: [
        {
          q: "How do I order flowers?",
          a: [
            "Choose a bouquet from the shop, pick a size and any finishing touches, and add it to your bag. At checkout you choose collection or delivery, a date and a time, tell us who the flowers are for and make your initial payment.",
            "You do not need an account to order. You will receive an order reference and a private tracking link when the order is placed.",
          ],
          link: { href: "/shop", label: "Browse the bouquets" },
        },
        {
          q: "I am not sure what to choose. Can you help?",
          a: [
            "Yes. The flower finder asks five quick questions about the person, the occasion and your budget and suggests bouquets to match. You are also welcome to message the shop on WhatsApp.",
          ],
          link: { href: "/help-me-choose", label: "Try the flower finder" },
        },
        {
          q: "Can I order from outside Sierra Leone?",
          a: [
            "Yes. You can place an order from anywhere for collection or delivery in Freetown. Enter your own phone number with its country code, and the recipient’s local details for delivery. Prices are shown in new leones (NLe).",
          ],
        },
        {
          q: "How far ahead can I order?",
          a: [
            `You can book up to ${settings.scheduling.maxAdvanceDays} days ahead. Ordering early is the best way to secure the date and time you want.`,
          ],
        },
      ],
    },
    {
      id: "initial-payment",
      title: "The minimum initial payment",
      items: [
        {
          q: "Do I have to pay when I order?",
          a: [
            fullOnly
              ? "Yes. Orders are paid in full when they are placed. Your flowers are reserved and the order is sent to the shop once your payment has been verified."
              : "Yes. Every order needs a minimum initial payment before it is sent to the shop. It secures your flowers and the florist’s time. An order is not confirmed until that payment has been verified.",
          ],
        },
        {
          q: "How much is the initial payment?",
          a: [
            `It depends on what you order. Under the shop’s current policy the minimum is ${policy.defaultDepositPercent}% for bouquets from the collection, ${policy.customBouquetDepositPercent}% for custom bouquets and ${policy.sameDayDepositPercent}% for same-day orders.` +
              (policy.deliveryFeeUpfront
                ? " The delivery fee is paid in full with the initial payment."
                : ""),
            policy.minimumDepositAmount > 0
              ? `The initial payment is never less than ${formatMoney(policy.minimumDepositAmount)}, or the order total if that is lower. The exact amount is always shown at checkout before you pay.`
              : "The exact amount is always shown at checkout before you pay.",
          ],
        },
        {
          q: "Can I pay more than the minimum, or pay in full?",
          a: [
            policy.allowFullPayment && policy.allowCustomAmount
              ? "Yes. At checkout you can pay the minimum, pay the full amount, or choose any amount in between."
              : policy.allowFullPayment
                ? "Yes. At checkout you can pay either the minimum or the full amount."
                : policy.allowCustomAmount
                  ? "You can choose any amount from the minimum upwards at checkout."
                  : "The amount due at checkout is fixed by the shop’s payment policy.",
          ],
        },
        {
          q: "How long do I have to complete the payment?",
          a: [
            `Your flowers are held for ${policy.paymentExpiryMinutes} minutes while you pay. If the payment is not completed in that time the order expires, the flowers are released and nothing is owed. You are welcome to order again.`,
          ],
        },
        {
          q: "Will the policy change after I have ordered?",
          a: [
            "No. The payment terms shown when you place your order are saved with it. If the shop changes its policy later, that only affects new orders.",
          ],
        },
      ],
    },
    {
      id: "balance",
      title: "Paying the balance",
      items: [
        {
          q: "When is the remaining balance due?",
          a: [
            (policy.balanceRequiredBeforeDispatch
              ? `For delivery, the balance must be paid before your flowers leave the shop — please settle it at least ${formatLead(policy.balanceDueHoursBefore)} before your delivery time.`
              : `Please settle the balance at least ${formatLead(policy.balanceDueHoursBefore)} before your delivery or collection time.`) +
              (policy.allowBalanceAtPickup
                ? " For collection, you can pay online beforehand or settle the balance at the shop when you collect."
                : " For collection, the balance must also be paid before the flowers are handed over."),
          ],
        },
        {
          q: "How do I pay the balance?",
          a: [
            "Open your order from your tracking link or your account and choose to pay the balance. The page shows what you have paid and what remains.",
          ],
          link: { href: "/track-order", label: "Find your order" },
        },
        {
          q: "What happens if my balance payment fails?",
          a: [
            "Nothing is lost. A failed or abandoned balance payment never cancels your order or forfeits what you have already paid. You can simply try again.",
          ],
        },
      ],
    },
    {
      id: "delivery-collection",
      title: "Delivery and collection",
      items: [
        {
          q: "Can I collect my flowers from the shop?",
          a: [
            `Yes, and collection is free. The shop is on ${settings.business.address.street}, ${settings.business.address.landmark}, ${settings.business.address.city}. Choose a collection time at checkout and your bouquet will be ready for you.`,
          ],
          link: { href: "/contact", label: "Directions and opening hours" },
        },
        {
          q: "Where do you deliver, and what does it cost?",
          a: [
            "Delivery is offered to selected areas of Freetown, each with its own fee. The fee for your area is shown at checkout before you pay. If you do not see the recipient’s area, please message the shop before ordering.",
          ],
          link: { href: "/delivery-information", label: "Delivery areas and fees" },
        },
        {
          q: "Can I choose a delivery time?",
          a: [
            "You choose a time window, not an exact minute. Delivery is planned within the window you select, though traffic and weather in Freetown can occasionally cause delays.",
          ],
        },
      ],
    },
    {
      id: "same-day",
      title: "Same-day orders",
      items: [
        {
          q: "Can I order flowers for today?",
          a: [
            `Often, yes. Same-day orders close at ${cutoff} Freetown time, and only time slots that leave the florist enough time to prepare your bouquet are offered.` +
              (minLead !== null && maxLead !== null
                ? minLead === maxLead
                  ? ` Bouquets currently need ${formatLead(minLead)}’ notice.`
                  : ` Depending on the bouquet, preparation needs between ${formatLead(minLead)} and ${formatLead(maxLead)}.`
                : ""),
            "Same-day delivery is not available to every area; the checkout will tell you if it is not offered to the area you choose.",
          ],
        },
        {
          q: "Is the payment different for same-day orders?",
          a: [
            policy.sameDayDepositPercent >= 100
              ? "Yes. Same-day orders are paid in full when you order, because the florist starts work straight away."
              : `Same-day orders need a minimum initial payment of ${policy.sameDayDepositPercent}%.`,
          ],
        },
      ],
    },
    {
      id: "surprise",
      title: "Surprise gifts",
      items: [
        {
          q: "Can I send flowers as a surprise?",
          a: [
            "Yes. At checkout you can ask us to leave prices out of what the recipient receives, leave the card unsigned, keep your name private from the recipient, and contact you first rather than the recipient if there is a question about delivery.",
          ],
        },
        {
          q: "Will the recipient see what I paid?",
          a: [
            "Not if you choose to hide prices at checkout. The shop still keeps your own details so that it can process the order and reach you if needed.",
          ],
        },
      ],
    },
    {
      id: "custom",
      title: "Custom bouquets",
      items: [
        {
          q: "Can I design my own bouquet?",
          a: [
            "Yes. The bouquet builder lets you choose flowers stem by stem, then pick a wrap, a ribbon and any extras, with the estimated price updating as you go. The final price is confirmed at checkout.",
            `Custom bouquets need a minimum initial payment of ${policy.customBouquetDepositPercent}%.`,
          ],
          link: { href: "/create", label: "Create your bouquet" },
        },
        {
          q: "I have something particular in mind. Can the florist make it?",
          a: [
            "Describe what you are imagining — the occasion, colours, budget and date — and the shop will review your request and reply with what is possible and a price. Nothing is charged until you accept a quotation.",
          ],
          link: { href: "/custom-order", label: "Request a bespoke arrangement" },
        },
        {
          q: "Will my bouquet look exactly like the photograph?",
          a: [
            "Each bouquet is arranged by hand with the flowers available on the day, so shades and individual blooms will vary a little. If a particular flower or colour matters to you, say so in the order notes.",
          ],
        },
      ],
    },
    {
      id: "changes",
      title: "Changes, cancellations and refunds",
      items: [
        {
          q: "Can I change my order after placing it?",
          a: [
            "Please contact the shop on WhatsApp or by phone as early as you can, quoting your order reference. Changes are easiest before the florist has begun preparing your bouquet.",
          ],
        },
        {
          q: "Can I cancel?",
          a: [
            "You can cancel an order yourself before you have paid for it. Once a payment has been made, please contact the shop to ask for a cancellation.",
          ],
        },
        {
          q: "How do refunds work?",
          a: [
            "Refunds are requested and then reviewed by the shop; they are not automatic. When an order with a payment on it is cancelled, a refund request is opened for the amount received and your order shows that a refund is being reviewed.",
            policy.refundPolicy,
          ],
          link: { href: "/refund-policy", label: "Read the cancellation and refund policy" },
        },
      ],
    },
    {
      id: "tracking",
      title: "Tracking an order",
      items: [
        {
          q: "How do I track my order?",
          a: [
            "When you order you receive a private tracking link. Open it at any time to see your order’s progress, what has been paid and any balance remaining. If you ordered while signed in, your orders are also listed in your account.",
          ],
          link: { href: "/track-order", label: "Track an order" },
        },
        {
          q: "Why is my order reference alone not enough?",
          a: [
            "Order references are short and easy to guess, so on their own they never reveal an order. Your private link, or signing in to the account that placed the order, is what proves it is yours. Keep the link to yourself.",
          ],
        },
        {
          q: "I have lost my tracking link. What can I do?",
          a: [
            "Message the shop on WhatsApp with your order reference and the phone number you ordered with, and they will help you.",
          ],
        },
      ],
    },
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: groups.flatMap((g) =>
      g.items.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a.join(" ") },
      })),
    ),
  };

  return (
    <>
      {!demo && <JsonLd data={jsonLd} />}
      <PageIntro
        eyebrow="Help"
        title={
          <>
            Questions, <span className="display-italic">answered.</span>
          </>
        }
        lede="How ordering, payment, delivery and tracking work. If your question is not here, the shop is a message away."
      />

      <div className="container-page grid gap-x-16 gap-y-10 pb-20 lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] lg:pb-28">
        <nav aria-label="Topics" className="lg:sticky lg:top-28 lg:self-start">
          <h2 className="eyebrow mb-3">Topics</h2>
          <ul className="border-border border-l">
            {groups.map((g) => (
              <li key={g.id}>
                <a
                  href={`#${g.id}`}
                  className="text-foreground/80 hover:border-primary hover:text-primary -ml-px flex min-h-11 items-center border-l border-transparent py-1 pl-4 text-[0.95rem]"
                >
                  {g.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="max-w-[70ch]">
          {demo && (
            <Notice className="mb-10" title="Demonstration">
              This is a private demonstration. Payments are simulated and no money is taken; prices,
              delivery areas and fees are illustrative until the shop confirms them.
            </Notice>
          )}
          {groups.map((g) => (
            <section key={g.id} aria-labelledby={g.id} className="mb-12 last:mb-0">
              <h2 id={g.id} className="text-title border-border scroll-mt-28 border-b pb-3">
                {g.title}
              </h2>
              {g.items.map((f) => (
                <Disclosure key={f.q} title={f.q}>
                  {f.a.map((para) => (
                    <p key={para}>{para}</p>
                  ))}
                  {f.link && (
                    <p>
                      <Link href={f.link.href} className="link-underline">
                        {f.link.label}
                      </Link>
                    </p>
                  )}
                </Disclosure>
              ))}
            </section>
          ))}

          <aside
            aria-labelledby="still-heading"
            className="border-border bg-surface mt-14 rounded-md border p-6 sm:p-8"
          >
            <h2 id="still-heading" className="text-title">
              Still have a question?
            </h2>
            <p className="text-foreground/85 mt-2">
              Message the shop and a real person will reply during opening hours.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <a
                href={whatsappLink(
                  settings.business.whatsapp,
                  "Hello Mels’ Florist, I have a question.",
                )}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClasses()}
              >
                WhatsApp the shop
              </a>
              <Link href="/contact" className={buttonClasses({ variant: "outline" })}>
                Contact details
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}
