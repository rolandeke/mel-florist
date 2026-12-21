import Image from "next/image";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import type { TributeView } from "@/features/tributes/service";

/** Made-to-order funeral pieces, priced by quotation. Shown on the Sympathy occasion page. */
export function FuneralTributes({
  tributes,
  whatsappHref,
}: {
  tributes: TributeView[];
  whatsappHref: string;
}) {
  if (tributes.length === 0) return null;
  return (
    <section aria-labelledby="tributes-heading" className="border-border mb-12 border-b pb-12">
      <p className="eyebrow mb-2">Made to order</p>
      <h2 id="tributes-heading" className="text-section">
        Funeral <em className="display-italic">tributes</em>
      </h2>
      <p className="text-muted mt-3 max-w-2xl">
        Each tribute is made to the size and colours you need, so we price it with you. Ask for a
        quotation — nothing is charged for asking.
      </p>
      {tributes.map((t) => (
        <article
          key={t.slug}
          className="mt-8 grid gap-6 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] md:items-center lg:gap-12"
        >
          <div className="grid grid-cols-2 gap-3">
            {t.images.map((im) => (
              <div
                key={im.id}
                className="border-border relative aspect-[4/5] overflow-hidden rounded-sm border"
              >
                <Image
                  src={im.url}
                  alt={im.alt}
                  fill
                  sizes="(min-width: 768px) 28vw, 50vw"
                  className="object-cover"
                />
              </div>
            ))}
          </div>
          <div>
            <h3 className="font-display text-wine text-3xl italic">{t.name}</h3>
            <p className="mt-3">{t.description}</p>
            <p className="text-muted mt-2 text-sm">{t.flowers}</p>
            <p className="mt-4 font-medium">Price on request</p>
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link
                href={`/custom-order?occasion=sympathy&tribute=${t.slug}`}
                className={buttonClasses({ size: "lg" })}
              >
                Request a quotation
              </Link>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="link-underline inline-flex min-h-11 items-center"
              >
                Ask on WhatsApp<span className="sr-only"> (opens in a new tab)</span>
              </a>
            </div>
          </div>
        </article>
      ))}
    </section>
  );
}
