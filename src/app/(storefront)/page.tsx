import Image from "next/image";
import Link from "next/link";
import { Cookie, Gift, Mail, PartyPopper, Ribbon, Star } from "lucide-react";
import { ProductCard } from "@/components/products/product-card";
import { Reveal } from "@/components/storefront/reveal";
import { VisitShop } from "@/components/storefront/visit-shop";
import { IllustrativeTag } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { ArrowLink, SectionHeading } from "@/components/ui/misc";
import { Photo } from "@/components/ui/photo";
import { RoseMark } from "@/components/brand/rose-mark";
import { loadCatalogue } from "@/features/catalogue/queries";
import { getPublishedArticles } from "@/features/content/queries";
import { getApprovedReviews } from "@/features/reviews/service";
import { getInstagramFeed, refreshInstagramIfStale } from "@/features/instagram/service";
import { InstagramFeedSection } from "@/components/storefront/instagram-feed";
import { after } from "next/server";
import { getSettings } from "@/features/settings/service";
import { formatMoney } from "@/lib/money";

const EXTRA_ICONS: Record<string, typeof Gift> = {
  chocolates: Cookie,
  "message-card": Mail,
  "premium-card": Mail,
  "teddy-bear": Gift,
  balloons: PartyPopper,
  "premium-wrapping": Ribbon,
};

export default async function HomePage() {
  const [catalogue, settings, reviews, articles, instagram] = await Promise.all([
    loadCatalogue(),
    getSettings(),
    getApprovedReviews(3),
    getPublishedArticles(3),
    getInstagramFeed().catch(() => ({ username: null, posts: [] })),
  ]);
  // Refresh the Instagram posts after the page has been sent, at most once an hour.
  after(() => refreshInstagramIfStale());
  const signature = catalogue.products.filter((p) => p.featured).slice(0, 6);
  const extras = catalogue.extras
    .filter((e) => e.featured && e.available && e.slug !== "additional-roses")
    .slice(0, 5);
  const altHeadline = settings.appearance.heroHeadline === "some-feelings";

  return (
    <>
      {/* ── Hero ── */}
      <section className="relative overflow-hidden bg-[linear-gradient(100deg,var(--ivory)_0%,#f3e9dc_46%,#e6d9c9_100%)]">
        <div className="container-page grid items-center lg:min-h-[min(78vh,760px)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
          <div className="relative z-10 py-10 sm:py-14 lg:py-20 lg:pr-10">
            <p className="eyebrow mb-4 sm:mb-6">Handcrafted in Freetown</p>
            <h1 className="text-hero leading-[0.98]">
              {altHeadline ? (
                <>
                  Some feelings are better{" "}
                  <span className="display-italic">expressed with flowers.</span>
                </>
              ) : (
                <>
                  Say it beautifully <span className="display-italic block">with flowers.</span>
                </>
              )}
            </h1>
            <p className="text-foreground/80 mt-5 max-w-md text-[1.05rem] sm:mt-7 sm:text-lg">
              Discover thoughtfully arranged bouquets, personalised gifts and beautiful ways to make
              someone feel special.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-x-7 gap-y-2 sm:mt-9">
              <Link href="/shop" className={buttonClasses({ size: "lg" })}>
                Shop Flowers
              </Link>
              <ArrowLink href="/help-me-choose">Help Me Choose</ArrowLink>
            </div>
          </div>
          <div className="relative -mx-[clamp(1rem,4vw,3.5rem)] h-[62vw] max-h-[460px] sm:h-[420px] lg:mx-0 lg:h-full lg:max-h-none lg:min-h-[560px]">
            <Image
              src="/images/hero/hero-bouquet.webp"
              alt="A hand-tied bouquet of deep red and ivory roses with baby’s breath, wrapped in cream paper and tied with a burgundy satin ribbon"
              fill
              priority
              sizes="(min-width: 1024px) 52vw, 100vw"
              className="object-cover object-[50%_38%] lg:[mask-image:linear-gradient(to_right,transparent,black_22%)] lg:object-[60%_40%]"
            />
            <IllustrativeTag className="absolute right-3 bottom-3">
              Illustrative image
            </IllustrativeTag>
          </div>
        </div>
      </section>

      {/* ── Occasions ── */}
      <section aria-labelledby="occasions-heading" className="container-page py-16 lg:py-24">
        <SectionHeading
          eyebrow="Shop by occasion"
          title={<span id="occasions-heading">What are we celebrating?</span>}
          action={<ArrowLink href="/occasions">All occasions</ArrowLink>}
        />
        <ul className="no-scrollbar -mx-[clamp(1rem,4vw,3.5rem)] mt-8 flex snap-x snap-mandatory gap-3 overflow-x-auto px-[clamp(1rem,4vw,3.5rem)] pb-2 sm:gap-4 lg:mx-0 lg:grid lg:grid-cols-5 lg:gap-5 lg:overflow-visible lg:px-0">
          {catalogue.occasions.map((o) => (
            <li
              key={o.slug}
              className="w-[42vw] max-w-[220px] shrink-0 snap-start sm:w-[30vw] lg:w-auto lg:max-w-none"
            >
              <Link
                href={`/occasions/${o.slug}`}
                className="group border-border bg-surface block overflow-hidden rounded-md border"
              >
                <Photo
                  src={o.image}
                  alt=""
                  ratio="aspect-[4/5] lg:aspect-[5/6]"
                  sizes="(min-width: 1024px) 20vw, 42vw"
                  imgClassName="transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                />
                <span className="font-display text-wine block px-3 py-3 text-center text-xl">
                  {o.name}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* ── Signature collection ── */}
      <section aria-labelledby="signature-heading" className="bg-blush-soft/60">
        <div className="container-page py-16 lg:py-24">
          <SectionHeading
            eyebrow="Signature collection"
            title={
              <span id="signature-heading">
                Beautifully arranged, <span className="display-italic">just for you.</span>
              </span>
            }
            action={<ArrowLink href="/shop">View all flowers</ArrowLink>}
          />
          <div className="mt-8 grid grid-cols-1 gap-5 min-[480px]:grid-cols-2 lg:grid-cols-3 lg:gap-7">
            {signature.map((p, i) => (
              <Reveal key={p.slug} delay={(i % 3) * 70}>
                <ProductCard
                  product={p}
                  sizes="(min-width: 1024px) 30vw, (min-width: 480px) 46vw, 100vw"
                />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Flower finder feature ── */}
      <section aria-labelledby="finder-heading" className="container-page py-16 lg:py-24">
        <div className="bg-wine text-ivory relative grid overflow-hidden rounded-lg lg:grid-cols-[1.1fr_1fr]">
          <div className="relative z-10 p-8 sm:p-12 lg:p-16">
            <p className="eyebrow !text-accent mb-4">The flower finder</p>
            <h2 id="finder-heading" className="text-section !text-ivory">
              Not sure which flowers <span className="display-italic">to choose?</span>
            </h2>
            <p className="text-ivory/85 mt-5 max-w-md text-lg">
              Tell us a little about the person you’re shopping for and we’ll help you find
              something beautiful.
            </p>
            <Link
              href="/help-me-choose"
              className={buttonClasses({ variant: "light", size: "lg" }) + " mt-8"}
            >
              Find Their Perfect Flowers
            </Link>
            <ol className="text-ivory/75 mt-10 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {["Who it’s for", "The occasion", "Their style", "Your budget", "When"].map(
                (s, i) => (
                  <li key={s} className="flex items-center gap-2">
                    <span className="border-ivory/40 flex size-6 items-center justify-center rounded-full border text-xs">
                      {i + 1}
                    </span>
                    {s}
                  </li>
                ),
              )}
            </ol>
          </div>
          <div className="relative min-h-64 lg:min-h-full">
            <Image
              src="/images/products/lavender-dreams.webp"
              alt="A bouquet of lavender, pink and red roses in mauve wrap"
              fill
              sizes="(min-width: 1024px) 45vw, 100vw"
              className="object-cover object-[50%_35%]"
            />
            <div
              className="from-wine absolute inset-0 bg-gradient-to-b via-transparent to-transparent lg:bg-gradient-to-r"
              aria-hidden
            />
          </div>
        </div>
      </section>

      {/* ── Custom bouquet ── */}
      <section aria-labelledby="custom-heading" className="bg-blush">
        <div className="grid lg:grid-cols-2">
          <div className="relative min-h-72 lg:min-h-[520px]">
            <Image
              src="/images/about/florist-at-work.webp"
              alt="A freshly arranged bouquet of roses and lilies beside a pair of florist’s scissors"
              fill
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="object-cover"
            />
          </div>
          <div className="relative flex items-center overflow-hidden px-[clamp(1rem,4vw,3.5rem)] py-14 lg:px-20 lg:py-20">
            <RoseMark className="text-primary/15 pointer-events-none absolute -right-6 -bottom-10 h-72 w-64" />
            <div className="relative max-w-lg">
              <p className="eyebrow mb-4">Create your bouquet</p>
              <h2 id="custom-heading" className="text-section">
                A little more <span className="display-italic">personal.</span>
              </h2>
              <p className="text-foreground/85 mt-5 text-lg">
                Choose your favourite flowers, colours and finishing touches. We’ll turn your ideas
                into a beautiful arrangement.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-2">
                <Link href="/create" className={buttonClasses({ size: "lg" })}>
                  Create Your Bouquet
                </Link>
                <ArrowLink href="/custom-order">Or leave it to the florist</ArrowLink>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Gifting extras ── */}
      {extras.length > 0 && (
        <section aria-labelledby="extras-heading" className="container-page py-16 lg:py-24">
          <SectionHeading
            eyebrow="Finishing touches"
            title={<span id="extras-heading">Make it a gift.</span>}
          />
          <p className="text-muted mt-3 max-w-xl">
            Add any of these when you personalise a bouquet.
          </p>
          <ul className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
            {extras.map((e) => {
              const Icon = EXTRA_ICONS[e.slug] ?? Gift;
              return (
                <li
                  key={e.slug}
                  className="border-border bg-surface flex flex-col rounded-md border p-5"
                >
                  {e.image ? (
                    <Photo src={e.image} alt="" ratio="aspect-square" className="mb-4 rounded-sm" />
                  ) : (
                    <span className="bg-blush-soft text-primary mb-4 flex size-14 items-center justify-center rounded-full">
                      <Icon className="size-6" strokeWidth={1.4} aria-hidden />
                    </span>
                  )}
                  <h3 className="font-display text-xl leading-tight">{e.name}</h3>
                  <p className="text-muted mt-1 flex-1 text-sm">{e.description}</p>
                  <p className="mt-3 font-medium tabular-nums">
                    {e.price === 0 ? "Complimentary" : `+ ${formatMoney(e.price)}`}
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* ── Our story ── */}
      <section aria-labelledby="story-heading" className="border-border bg-surface border-y">
        <div className="container-page grid items-center gap-10 py-16 lg:grid-cols-[1fr_1.1fr] lg:gap-20 lg:py-24">
          <div className="grid grid-cols-2 gap-4">
            <Photo
              src="/images/products/the-celebration.webp"
              alt="A mixed bouquet of roses and lilies in blush wrap"
              className="mt-10 rounded-md"
              sizes="(min-width: 1024px) 22vw, 45vw"
            />
            <Photo
              src="/images/products/sweet-serenity.webp"
              alt="Pink and white roses in white wrap"
              className="rounded-md"
              sizes="(min-width: 1024px) 22vw, 45vw"
            />
          </div>
          <div>
            <p className="eyebrow mb-4">Our story</p>
            <h2 id="story-heading" className="text-section">
              Flowers, arranged <span className="display-italic">with feeling.</span>
            </h2>
            <p className="text-foreground/85 mt-5 text-lg">
              Mels’ Florist Enterprise is a Freetown florist at IMAT Junction. Every bouquet is put
              together by hand — chosen stem by stem, wrapped with care and finished with a ribbon —
              for birthdays, anniversaries, thank-yous and the days that simply deserve flowers.
            </p>
            <p className="text-foreground/85 mt-4">
              Whether you are around the corner or sending love home from abroad, we would be glad
              to help you say it beautifully.
            </p>
            <ArrowLink href="/about" className="mt-5">
              Read our story
            </ArrowLink>
          </div>
        </div>
      </section>

      {/* ── Reviews ── */}
      {settings.appearance.showReviews && reviews.length > 0 && (
        <section aria-labelledby="reviews-heading" className="container-page py-16 lg:py-24">
          <SectionHeading
            eyebrow="Kind words"
            title={<span id="reviews-heading">From our customers.</span>}
            action={<ArrowLink href="/reviews">All reviews</ArrowLink>}
          />
          {reviews.some((r) => r.isIllustrative) && (
            <p className="text-muted mt-3 text-sm">
              Illustrative demonstration reviews — not genuine customer endorsements.
            </p>
          )}
          <ul className="mt-8 grid gap-5 md:grid-cols-3">
            {reviews.map((r) => (
              <li
                key={r.id}
                className="border-border bg-surface flex flex-col rounded-md border p-6 sm:p-7"
              >
                <p
                  className="text-accent flex gap-0.5"
                  role="img"
                  aria-label={`${r.rating} out of 5 stars`}
                >
                  {Array.from({ length: 5 }, (_, i) => (
                    <Star
                      key={i}
                      className={i < r.rating ? "size-4 fill-current" : "text-border-strong size-4"}
                      aria-hidden
                    />
                  ))}
                </p>
                <blockquote className="font-display text-wine mt-4 flex-1 text-[1.35rem] leading-snug italic">
                  “{r.body}”
                </blockquote>
                <p className="mt-5 text-sm">
                  <span className="font-medium">{r.displayName}</span>
                  {r.productName && <span className="text-muted"> · {r.productName}</span>}
                </p>
                {r.isIllustrative && (
                  <IllustrativeTag className="mt-3 self-start">Illustrative review</IllustrativeTag>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ── Instagram ── */}
      <InstagramFeedSection feed={instagram} />

      {/* ── Journal ── */}
      {settings.appearance.showJournal && articles.length > 0 && (
        <section aria-labelledby="journal-heading" className="bg-blush-soft/60">
          <div className="container-page py-16 lg:py-24">
            <SectionHeading
              eyebrow="Learn"
              title={<span id="journal-heading">The Flower Journal</span>}
              action={<ArrowLink href="/journal">View all articles</ArrowLink>}
            />
            <ul className="mt-8 grid gap-6 md:grid-cols-3">
              {articles.map((a) => (
                <li key={a.slug}>
                  <Link
                    href={`/journal/${a.slug}`}
                    className="group border-border bg-surface flex h-full flex-col overflow-hidden rounded-md border"
                  >
                    <Photo
                      src={a.image}
                      alt=""
                      ratio="aspect-[3/2]"
                      sizes="(min-width: 768px) 30vw, 100vw"
                      imgClassName="transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                    />
                    <div className="flex flex-1 flex-col p-5 sm:p-6">
                      <h3 className="font-display text-2xl leading-tight italic">{a.title}</h3>
                      <p className="text-muted mt-2 flex-1 text-[0.95rem]">{a.excerpt}</p>
                      <span className="link-underline mt-3 self-start">Read article</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <VisitShop business={settings.business} />
    </>
  );
}
