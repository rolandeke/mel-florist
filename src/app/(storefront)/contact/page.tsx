import type { Metadata } from "next";
import { Clock, Mail, MessageCircle, Phone } from "lucide-react";
import { OpeningHours } from "@/components/content/opening-hours";
import { PageIntro } from "@/components/content/page-intro";
import { whatsappLink } from "@/components/layout/nav";
import { VisitShop } from "@/components/storefront/visit-shop";
import { ArrowLink } from "@/components/ui/misc";
import { getEnv } from "@/config/env";
import { getOpeningHours } from "@/features/content/shop-info";
import { getSettings } from "@/features/settings/service";

export const metadata: Metadata = {
  title: "Contact and visit",
  description:
    "Message Mels’ Florist Enterprise on WhatsApp, call the shop or visit us on Valley View Drive, IMAT Junction, Freetown.",
  alternates: { canonical: "/contact" },
};

export default async function ContactPage() {
  const [{ business }, hours] = await Promise.all([getSettings(), getOpeningHours()]);
  const tel = `tel:${business.phone.replace(/\s/g, "")}`;

  return (
    <>
      <PageIntro
        eyebrow="Contact"
        title={
          <>
            We would love <span className="display-italic">to hear from you.</span>
          </>
        }
        lede="The quickest way to reach the shop is WhatsApp. Send a message about an order, a bouquet you have in mind or anything you are unsure of, and we will reply as soon as we can during opening hours."
      />

      <div className="container-page grid gap-x-16 gap-y-12 pb-16 lg:grid-cols-2 lg:pb-24">
        <section aria-labelledby="reach-heading">
          <h2 id="reach-heading" className="text-title">
            Get in touch
          </h2>
          <ul className="border-border mt-5 border-t">
            <li className="border-border border-b">
              <a
                href={whatsappLink(
                  business.whatsapp,
                  "Hello Mels’ Florist, I would like to ask about flowers.",
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex min-h-16 items-center gap-4 py-4"
              >
                <MessageCircle className="text-primary size-6 shrink-0" aria-hidden />
                <span>
                  <span className="font-display text-wine block text-2xl leading-tight group-hover:underline">
                    Chat on WhatsApp
                  </span>
                  <span className="text-muted text-sm">
                    Opens WhatsApp with a short greeting you can edit before sending
                  </span>
                </span>
              </a>
            </li>
            <li className="border-border border-b">
              <a href={tel} className="group flex min-h-16 items-center gap-4 py-4">
                <Phone className="text-primary size-6 shrink-0" aria-hidden />
                <span>
                  <span className="font-display text-wine block text-2xl leading-tight group-hover:underline">
                    Call {business.phone}
                  </span>
                  <span className="text-muted text-sm">During opening hours, Freetown time</span>
                </span>
              </a>
            </li>
            {business.email && (
              <li className="border-border border-b">
                <a
                  href={`mailto:${business.email}`}
                  className="group flex min-h-16 items-center gap-4 py-4"
                >
                  <Mail className="text-primary size-6 shrink-0" aria-hidden />
                  <span>
                    <span className="font-display text-wine block text-2xl leading-tight break-all group-hover:underline">
                      {business.email}
                    </span>
                    <span className="text-muted text-sm">Email the shop</span>
                  </span>
                </a>
              </li>
            )}
          </ul>
          <p className="text-muted mt-5 max-w-[52ch] text-sm">
            Please do not send payment details, passwords or a recipient’s full address by message.
            Orders and payments are handled through the website.
          </p>
          <div className="mt-4 flex flex-wrap gap-x-8">
            <ArrowLink href="/track-order">Track an order</ArrowLink>
            <ArrowLink href="/faq">Read the common questions</ArrowLink>
          </div>
        </section>

        <section aria-labelledby="hours-heading">
          <h2 id="hours-heading" className="text-title flex items-center gap-3">
            <Clock className="text-primary size-6" strokeWidth={1.5} aria-hidden />
            Opening hours
          </h2>
          <div className="mt-5">
            <OpeningHours days={hours} demo={getEnv().isDemo} />
          </div>
          <p className="text-muted mt-4 max-w-[52ch] text-sm">
            Hours can change on public holidays. If you are making a special trip, a quick message
            first is always a good idea.
          </p>
        </section>
      </div>

      <VisitShop business={business} />
    </>
  );
}
