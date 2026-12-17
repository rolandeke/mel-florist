import Link from "next/link";
import { MapPin, MessageCircle, Phone } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { directionsUrl } from "@/config/site";
import type { BusinessSettings } from "@/features/settings/service";
import { whatsappLink } from "./nav";

const COLUMNS = [
  {
    title: "Shop",
    links: [
      ["/shop", "All bouquets"],
      ["/occasions", "Shop by occasion"],
      ["/help-me-choose", "Help me choose"],
      ["/create", "Create your bouquet"],
      ["/custom-order", "Florist’s choice"],
    ],
  },
  {
    title: "Learn",
    links: [
      ["/flowers", "Flower guide"],
      ["/journal", "The Flower Journal"],
      ["/about", "Our story"],
      ["/reviews", "Reviews"],
    ],
  },
  {
    title: "Customer care",
    links: [
      ["/track-order", "Track an order"],
      ["/delivery-information", "Delivery & collection"],
      ["/faq", "Help & FAQs"],
      ["/contact", "Contact us"],
    ],
  },
] as const;

export function SiteFooter({ business, demo }: { business: BusinessSettings; demo: boolean }) {
  return (
    <footer className="no-print bg-wine text-ivory">
      <div className="container-page grid gap-10 py-14 md:grid-cols-[1.3fr_2fr_1.1fr] lg:gap-16 lg:py-20">
        <div>
          <Logo variant="footer" />
          <p className="font-display text-ivory/90 mt-5 max-w-xs text-xl leading-snug italic">
            {business.tagline}.
          </p>
          <p className="text-ivory/75 mt-3 max-w-xs text-sm">
            Bouquets arranged by hand in Freetown for the people and moments that matter.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h2 className="text-accent mb-3 font-sans text-xs font-semibold tracking-[0.22em] uppercase">
                {col.title}
              </h2>
              <ul>
                {col.links.map(([href, label]) => (
                  <li key={href}>
                    <Link
                      href={href}
                      className="text-ivory/85 inline-flex min-h-10 items-center text-[0.95rem] hover:text-white hover:underline"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div>
          <h2 className="text-accent mb-3 font-sans text-xs font-semibold tracking-[0.22em] uppercase">
            Visit us
          </h2>
          <address className="text-ivory/85 text-[0.95rem] leading-relaxed not-italic">
            {business.address.street}
            <br />
            {business.address.landmark}
            <br />
            {business.address.city}, {business.address.country}
          </address>
          <ul className="mt-4 space-y-1 text-[0.95rem]">
            <li>
              <a
                href={whatsappLink(
                  business.whatsapp,
                  "Hello Mels’ Florist, I would like to ask about flowers.",
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="text-ivory/90 inline-flex min-h-10 items-center gap-2 hover:text-white"
              >
                <MessageCircle className="size-4" aria-hidden /> WhatsApp us
              </a>
            </li>
            <li>
              <a
                href={`tel:${business.phone.replace(/\s/g, "")}`}
                className="text-ivory/90 inline-flex min-h-10 items-center gap-2 hover:text-white"
              >
                <Phone className="size-4" aria-hidden /> {business.phone}
              </a>
            </li>
            <li>
              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-ivory/90 inline-flex min-h-10 items-center gap-2 hover:text-white"
              >
                <MapPin className="size-4" aria-hidden /> Get directions
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-ivory/15 border-t">
        <div className="container-page text-ivory/70 flex flex-col gap-3 py-6 pb-24 text-sm lg:flex-row lg:items-center lg:justify-between lg:pb-6">
          <p>
            © {new Date().getFullYear()} {business.name}. All rights reserved.
          </p>
          <ul className="flex flex-wrap gap-x-6 gap-y-1">
            {[
              ["/privacy", "Privacy"],
              ["/terms", "Terms"],
              ["/refund-policy", "Refunds & cancellations"],
            ].map(([href, label]) => (
              <li key={href}>
                <Link
                  href={href!}
                  className="inline-flex min-h-10 items-center hover:text-white hover:underline"
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        {demo && (
          <p className="container-page text-ivory/60 pb-24 text-xs lg:pb-6">
            Demonstration site. Prices, delivery areas, fees and reviews are illustrative and no
            real payment is taken.
          </p>
        )}
      </div>
    </footer>
  );
}
