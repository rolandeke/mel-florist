import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { whatsappLink } from "@/components/layout/nav";
import { Gallery } from "@/components/products/gallery";
import { ProductCard } from "@/components/products/product-card";
import { ProductConfigurator } from "@/components/products/product-configurator";
import { Disclosure } from "@/components/ui/accordion";
import { Notice, SectionHeading } from "@/components/ui/misc";
import { siteConfig } from "@/config/site";
import { getEnv } from "@/config/env";
import { loadCatalogue } from "@/features/catalogue/queries";
import { getActivePolicy, getSettings } from "@/features/settings/service";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = (await loadCatalogue()).products.find((p) => p.slug === slug);
  if (!product) return {};
  return {
    title: product.name,
    description: product.shortDescription,
    openGraph: {
      title: `${product.name} · ${siteConfig.shortName}`,
      description: product.shortDescription,
      images: product.images[0] ? [{ url: product.images[0].url }] : undefined,
    },
  };
}

export default async function ProductPage({ params }: Props) {
  const [{ slug }, catalogue, policy, settings] = await Promise.all([
    params,
    loadCatalogue(),
    getActivePolicy(),
    getSettings(),
  ]);
  const product = catalogue.products.find((p) => p.slug === slug);
  if (!product) notFound();

  const flowers = catalogue.flowers.filter((f) => product.flowers.includes(f.slug));
  const occasions = catalogue.occasions.filter((o) => product.occasions.includes(o.slug));
  const related = catalogue.products
    .filter((p) => p.slug !== product.slug && p.available)
    .map((p) => ({
      p,
      score:
        p.occasions.filter((o) => product.occasions.includes(o)).length * 2 +
        p.colours.filter((c) => product.colours.includes(c)).length,
    }))
    .sort((a, b) => b.score - a.score || b.p.popularity - a.p.popularity)
    .slice(0, 3)
    .map((x) => x.p);
  const demo = getEnv().isDemo;

  // Structured data is only emitted when a real photograph exists; demo prices are flagged in the page copy.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.shortDescription,
    sku: product.sku,
    image: product.images.filter((i) => !i.illustrative).map((i) => `${siteConfig.url}${i.url}`),
    brand: { "@type": "Brand", name: siteConfig.name },
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "SLE",
      lowPrice: (product.basePrice / 100).toFixed(2),
      highPrice: (product.maxPrice / 100).toFixed(2),
      availability: product.available
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
    },
  };

  return (
    <div className="container-page pt-6 pb-36 lg:pt-10 lg:pb-24">
      {!demo && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
      )}
      <nav aria-label="Breadcrumb" className="text-muted mb-5 text-sm">
        <Link href="/shop" className="hover:text-primary underline underline-offset-4">
          Shop
        </Link>{" "}
        / <span aria-current="page">{product.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-14 xl:gap-20">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <Gallery images={product.images} name={product.name} />
          {product.isIllustrative && (
            <Notice className="mt-4" tone="info">
              {product.images.length
                ? "This photograph is illustrative."
                : "We do not have a photograph of this arrangement yet."}{" "}
              Your bouquet is made to order and will be shared with you before it leaves the shop on
              request.
            </Notice>
          )}
        </div>
        <div>
          <Suspense fallback={<h1 className="display-italic text-5xl">{product.name}</h1>}>
            <ProductConfigurator
              product={product}
              wraps={catalogue.wraps}
              ribbons={catalogue.ribbons}
              extras={catalogue.extras}
              depositPercent={policy.config.defaultDepositPercent}
              whatsappHref={whatsappLink(
                settings.business.whatsapp,
                `Hello Mels’ Florist, I have a question about ${product.name}.`,
              )}
            />
          </Suspense>

          <div className="border-border mt-10 border-t">
            <Disclosure title="About this bouquet" open>
              <p>{product.description}</p>
              {flowers.length > 0 && (
                <p>
                  Flowers:{" "}
                  {flowers.map((f, i) => (
                    <span key={f.slug}>
                      {i > 0 && ", "}
                      <Link
                        href={`/flowers/${f.slug}`}
                        className="text-primary underline underline-offset-4"
                      >
                        {f.name}
                      </Link>
                    </span>
                  ))}
                  . Stems may vary slightly with what is freshest on the day.
                </p>
              )}
              {occasions.length > 0 && (
                <p>Lovely for: {occasions.map((o) => o.name).join(", ")}.</p>
              )}
            </Disclosure>
            <Disclosure title="Paying for your order">
              <p>
                A minimum payment of {policy.config.defaultDepositPercent}% secures your order
                {policy.config.sameDayDepositPercent > policy.config.defaultDepositPercent
                  ? ` (${policy.config.sameDayDepositPercent}% for same-day orders)`
                  : ""}
                . You can also pay in full. Any balance is settled before delivery
                {policy.config.allowBalanceAtPickup ? " or when you collect" : ""}.
              </p>
              <p>
                <Link href="/refund-policy" className="text-primary underline underline-offset-4">
                  Cancellations and refunds
                </Link>
              </p>
            </Disclosure>
            <Disclosure title="Delivery and collection">
              <p>
                Collect from the shop at IMAT Junction for free, or choose delivery to selected
                areas of Freetown at checkout.
                {demo && " Delivery areas and fees shown on this demonstration are illustrative."}
              </p>
              <p>
                <Link
                  href="/delivery-information"
                  className="text-primary underline underline-offset-4"
                >
                  Delivery information
                </Link>
              </p>
            </Disclosure>
            <Disclosure title="Caring for your flowers">
              <ul>
                <li>Trim the stems at an angle and place in clean, cool water.</li>
                <li>Change the water every two days.</li>
                <li>Keep away from direct sun, fans and ripening fruit.</li>
              </ul>
              <p>
                <Link
                  href="/journal/make-fresh-flowers-last-longer"
                  className="text-primary underline underline-offset-4"
                >
                  More care tips
                </Link>
              </p>
            </Disclosure>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section aria-labelledby="related-heading" className="mt-20 lg:mt-28">
          <SectionHeading title={<span id="related-heading">You may also love</span>} />
          <ul className="mt-8 grid grid-cols-1 gap-5 min-[480px]:grid-cols-2 lg:grid-cols-3 lg:gap-7">
            {related.map((p) => (
              <li key={p.slug}>
                <ProductCard product={p} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
