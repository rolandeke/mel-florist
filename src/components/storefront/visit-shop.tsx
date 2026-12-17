import { MapPin, MessageCircle, Phone } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { whatsappLink } from "@/components/layout/nav";
import { directionsUrl, siteConfig } from "@/config/site";
import type { BusinessSettings } from "@/features/settings/service";

export function VisitShop({
  business,
  heading = "h2",
}: {
  business: BusinessSettings;
  heading?: "h1" | "h2";
}) {
  const H = heading;
  return (
    <section aria-labelledby="visit-heading" className="bg-ivory-deep">
      <div className="container-page grid gap-10 py-16 lg:grid-cols-2 lg:gap-20 lg:py-24">
        <div>
          <p className="eyebrow mb-3">Visit the shop</p>
          <H id="visit-heading" className="text-section">
            Find us at <span className="display-italic">IMAT Junction.</span>
          </H>
          <address className="mt-6 flex gap-3 text-lg leading-relaxed not-italic">
            <MapPin className="text-primary mt-1 size-5 shrink-0" aria-hidden />
            <span>
              {business.address.street}, {business.address.landmark}
              <br />
              {business.address.city}, {business.address.country}
            </span>
          </address>
          <div className="mt-7 flex flex-wrap gap-3">
            <a
              href={whatsappLink(
                business.whatsapp,
                "Hello Mels’ Florist, I would like to ask about flowers.",
              )}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClasses()}
            >
              <MessageCircle className="size-5" aria-hidden /> WhatsApp us
            </a>
            <a
              href={`tel:${business.phone.replace(/\s/g, "")}`}
              className={buttonClasses({ variant: "outline" })}
            >
              <Phone className="size-5" aria-hidden /> Call {business.phone}
            </a>
          </div>
          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="link-underline mt-4"
          >
            Open directions in Maps
          </a>
        </div>
        <div className="border-border bg-surface rounded-md border p-6 sm:p-8">
          <h3 className="text-title">How to find us</h3>
          <ol className="mt-5 space-y-4">
            {(business.directions?.length ? business.directions : siteConfig.directions).map(
              (step, i) => (
                <li key={step} className="flex gap-4">
                  <span
                    className="bg-blush font-display text-wine flex size-8 shrink-0 items-center justify-center rounded-full text-lg"
                    aria-hidden
                  >
                    {i + 1}
                  </span>
                  <span className="pt-0.5">{step}</span>
                </li>
              ),
            )}
          </ol>
        </div>
      </div>
    </section>
  );
}
