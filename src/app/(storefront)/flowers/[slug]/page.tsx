import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageIntro } from "@/components/content/page-intro";
import { ProductCard } from "@/components/products/product-card";
import { IllustrativeTag } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { ArrowLink, SectionHeading } from "@/components/ui/misc";
import { Photo } from "@/components/ui/photo";
import { getEnv } from "@/config/env";
import { siteConfig } from "@/config/site";
import { loadCatalogue } from "@/features/catalogue/queries";
import { knownImage } from "@/features/content/images";
import { formatMoney } from "@/lib/money";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const flower = (await loadCatalogue()).flowers.find((f) => f.slug === slug);
  if (!flower) return {};
  const image = knownImage(flower.image);
  return {
    title: `${flower.name} — meaning, colours and care`,
    description: flower.summary,
    alternates: { canonical: `/flowers/${flower.slug}` },
    openGraph: {
      title: `${flower.name} · ${siteConfig.shortName}`,
      description: flower.summary,
      images: image ? [{ url: image }] : undefined,
    },
  };
}

export default async function FlowerPage({ params }: Props) {
  const [{ slug }, catalogue] = await Promise.all([params, loadCatalogue()]);
  const flower = catalogue.flowers.find((f) => f.slug === slug);
  if (!flower) notFound();

  const image = knownImage(flower.image);
  const bouquets = catalogue.products
    .filter((p) => p.flowers.includes(flower.slug))
    .sort((a, b) => Number(b.available) - Number(a.available) || b.popularity - a.popularity)
    .slice(0, 6);
  const others = catalogue.flowers.filter((f) => f.slug !== flower.slug);
  const inBuilder = flower.builderEnabled && flower.builderVariants.some((v) => v.available);
  const lower = flower.name.toLowerCase();
  const demo = getEnv().isDemo;

  return (
    <>
      <PageIntro
        eyebrow="The flower guide"
        crumbs={[{ href: "/flowers", label: "Flower guide" }]}
        current={flower.name}
        title={flower.name}
        lede={flower.summary}
      />

      <div className="container-page grid gap-x-16 gap-y-10 pb-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:pb-24">
        <div className="relative lg:sticky lg:top-28 lg:self-start">
          <Photo
            src={image}
            alt={flower.name}
            ratio="aspect-[4/5] sm:aspect-[4/3] lg:aspect-[4/5]"
            sizes="(min-width: 1024px) 44vw, 100vw"
            className="rounded-md"
            priority
          />
          {image && flower.isIllustrative && (
            <IllustrativeTag className="absolute right-3 bottom-3">
              Illustrative image
            </IllustrativeTag>
          )}
        </div>

        <div className="max-w-[65ch]">
          {flower.description && (
            <p className="text-foreground/90 text-lg leading-[1.75]">{flower.description}</p>
          )}

          {flower.meanings.length > 0 && (
            <section
              aria-labelledby="meanings-heading"
              className="border-border mt-10 border-t pt-8"
            >
              <h2 id="meanings-heading" className="text-title">
                Common associations
              </h2>
              <ul className="marker:text-accent text-foreground/90 mt-4 list-disc space-y-2 pl-5">
                {flower.meanings.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
              <p className="text-muted mt-4 text-sm">
                These are popular traditions, not fixed rules. Meanings vary between cultures,
                families and individuals — the best guide is the person you are giving them to.
              </p>
            </section>
          )}

          {(flower.colours.length > 0 || flower.suitableOccasions.length > 0) && (
            <section
              aria-labelledby="details-heading"
              className="border-border mt-10 border-t pt-8"
            >
              <h2 id="details-heading" className="text-title">
                Colours and occasions
              </h2>
              <dl className="mt-4">
                {flower.colours.length > 0 && (
                  <div className="border-border grid gap-1 border-b py-4 sm:grid-cols-[10rem_1fr] sm:gap-6">
                    <dt className="font-medium">Colours</dt>
                    <dd className="text-foreground/85">{flower.colours.join(", ")}</dd>
                  </div>
                )}
                {flower.suitableOccasions.length > 0 && (
                  <div className="border-border grid gap-1 border-b py-4 sm:grid-cols-[10rem_1fr] sm:gap-6">
                    <dt className="font-medium">Often chosen for</dt>
                    <dd className="text-foreground/85">{flower.suitableOccasions.join(", ")}</dd>
                  </div>
                )}
              </dl>
              <p className="text-muted mt-4 text-sm">
                Colours listed describe the flower in general. What the shop has on a given day
                depends on the season and supply.
              </p>
            </section>
          )}

          {flower.care.length > 0 && (
            <section aria-labelledby="care-heading" className="border-border mt-10 border-t pt-8">
              <h2 id="care-heading" className="text-title">
                Caring for {lower}
              </h2>
              <ol className="mt-5 space-y-4">
                {flower.care.map((step, i) => (
                  <li key={step} className="flex gap-4">
                    <span
                      className="bg-blush font-display text-wine flex size-8 shrink-0 items-center justify-center rounded-full text-lg"
                      aria-hidden
                    >
                      {i + 1}
                    </span>
                    <span className="pt-0.5">{step}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <section
            aria-labelledby="builder-heading"
            className="bg-blush-soft border-blush mt-10 rounded-md border p-6 sm:p-8"
          >
            <h2 id="builder-heading" className="text-title">
              {inBuilder ? `Build a bouquet with ${lower}` : "Create your own bouquet"}
            </h2>
            <p className="text-foreground/85 mt-2">
              {inBuilder
                ? `${flower.name} can be added stem by stem in the bouquet builder${
                    flower.pricePerStem > 0
                      ? `, currently from ${formatMoney(flower.pricePerStem)} a stem${demo ? " (an illustrative demonstration price)" : ""}`
                      : ""
                  }. The price is confirmed at checkout.`
                : `${flower.name} are not in the bouquet builder at the moment. You can still build a bouquet from the flowers that are, or ask the florist about a bespoke arrangement.`}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-x-7 gap-y-2">
              <Link href="/create" className={buttonClasses()}>
                Create Your Bouquet
              </Link>
              {!inBuilder && <ArrowLink href="/custom-order">Ask the florist</ArrowLink>}
            </div>
          </section>
        </div>
      </div>

      <section aria-labelledby="bouquets-heading" className="bg-blush-soft/60">
        <div className="container-page py-16 lg:py-24">
          <SectionHeading
            eyebrow="To buy"
            title={
              <span id="bouquets-heading">
                Bouquets with <span className="display-italic">{lower}.</span>
              </span>
            }
            action={<ArrowLink href="/shop">View all flowers</ArrowLink>}
          />
          {bouquets.length > 0 ? (
            <div className="mt-8 grid grid-cols-1 gap-5 min-[480px]:grid-cols-2 lg:grid-cols-3 lg:gap-7">
              {bouquets.map((p) => (
                <ProductCard
                  key={p.slug}
                  product={p}
                  sizes="(min-width: 1024px) 30vw, (min-width: 480px) 46vw, 100vw"
                />
              ))}
            </div>
          ) : (
            <p className="text-foreground/85 mt-6 max-w-[60ch]">
              There are no bouquets with {lower} in the collection at the moment. This page is part
              of the guide rather than something to buy — if you would like {lower} in an
              arrangement, you are welcome to{" "}
              <Link href="/custom-order" className="text-primary underline underline-offset-4">
                ask the florist
              </Link>
              .
            </p>
          )}
        </div>
      </section>

      {others.length > 0 && (
        <nav aria-labelledby="more-flowers" className="container-page py-14 lg:py-20">
          <h2 id="more-flowers" className="eyebrow mb-4">
            More from the flower guide
          </h2>
          <ul className="border-border flex flex-wrap gap-x-10 border-t pt-2">
            {others.map((f) => (
              <li key={f.slug}>
                <Link
                  href={`/flowers/${f.slug}`}
                  className="font-display text-wine hover:text-primary inline-flex min-h-12 items-center text-2xl italic"
                >
                  {f.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </>
  );
}
