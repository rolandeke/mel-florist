import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/content/page-intro";
import { RoseMark } from "@/components/brand/rose-mark";
import { VisitShop } from "@/components/storefront/visit-shop";
import { IllustrativeTag } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { ArrowLink } from "@/components/ui/misc";
import { Photo } from "@/components/ui/photo";
import { isIllustrativeImage, knownImage } from "@/features/content/images";
import { getSettings } from "@/features/settings/service";

export const metadata: Metadata = {
  title: "Our story",
  description:
    "Mels’ Florist Enterprise is a florist at IMAT Junction, Freetown, making hand-tied bouquets to order for birthdays, anniversaries and everyday kindness.",
  alternates: { canonical: "/about" },
};

const WORKSHOP_IMAGE = "/images/about/florist-at-work.webp";

const PRINCIPLES = [
  {
    title: "Made to order",
    body: "Your bouquet is put together for you, for the day you choose. Tell us the occasion and the colours you have in mind, or pick an arrangement from the collection and make it yours.",
  },
  {
    title: "Tied by hand",
    body: "Stems are chosen one by one, arranged by hand, wrapped in paper and finished with a ribbon. Because flowers are natural, every bouquet is a little different from the last — which is rather the point.",
  },
  {
    title: "Your words, on a card",
    body: "Flowers say a great deal, and a few words say the rest. Every bouquet can carry a message card written exactly as you want it, signed or left as a surprise.",
  },
  {
    title: "Near or far",
    body: "Collect from the shop on Valley View Drive, or have your flowers delivered in Freetown. If you are abroad and sending something home, you can order here and follow your order online as it is prepared.",
  },
];

export default async function AboutPage() {
  const settings = await getSettings();
  const image = knownImage(WORKSHOP_IMAGE);

  return (
    <>
      <PageIntro
        eyebrow="Our story"
        title={
          <>
            Flowers, arranged <span className="display-italic">with feeling.</span>
          </>
        }
        lede="Mels’ Florist Enterprise is a florist at IMAT Junction in Freetown. We make hand-tied bouquets to order — for birthdays, anniversaries, thank-yous and the days that simply deserve flowers."
      />

      <section aria-labelledby="craft-heading" className="border-border bg-surface border-y">
        <div className="container-page grid items-center gap-10 py-14 lg:grid-cols-[1.05fr_1fr] lg:gap-20 lg:py-24">
          <div className="relative">
            <Photo
              src={image}
              alt="A freshly arranged bouquet of roses and lilies beside a pair of florist’s scissors"
              ratio="aspect-[4/5] sm:aspect-[5/4] lg:aspect-[4/5]"
              sizes="(min-width: 1024px) 48vw, 100vw"
              className="rounded-md"
              priority
            />
            {image && isIllustrativeImage(image) && (
              <IllustrativeTag className="absolute right-3 bottom-3">
                Illustrative image
              </IllustrativeTag>
            )}
          </div>
          <div className="max-w-xl">
            <p className="eyebrow mb-4">What we do</p>
            <h2 id="craft-heading" className="text-section">
              A bouquet should feel like <span className="display-italic">it was meant.</span>
            </h2>
            <p className="text-foreground/85 mt-6 text-lg">
              Some people arrive knowing exactly what they want. Others only know who it is for.
              Both are a good place to start. We listen, suggest, and then arrange something that
              suits the person and the moment.
            </p>
            <p className="text-foreground/85 mt-4">
              Roses are at the heart of most of what we make, often with lilies or baby’s breath,
              wrapped in soft paper and tied with ribbon. You can add chocolates, a balloon or a
              card, or keep it simple and let the flowers speak.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-2">
              <Link href="/shop" className={buttonClasses({ size: "lg" })}>
                Shop Flowers
              </Link>
              <ArrowLink href="/create">Create your own bouquet</ArrowLink>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="principles-heading" className="container-page py-16 lg:py-24">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-20">
          <div>
            <p className="eyebrow mb-4">How we work</p>
            <h2 id="principles-heading" className="text-section">
              Small things, <span className="display-italic">done properly.</span>
            </h2>
          </div>
          <ol className="border-border border-t">
            {PRINCIPLES.map((p, i) => (
              <li
                key={p.title}
                className="border-border grid gap-x-8 gap-y-2 border-b py-7 sm:grid-cols-[3rem_1fr]"
              >
                <span className="font-display text-accent-deep text-3xl leading-none" aria-hidden>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="font-display text-2xl">{p.title}</h3>
                  <p className="text-foreground/85 mt-2 max-w-[60ch]">{p.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby="help-heading" className="bg-blush">
        <div className="container-page relative overflow-hidden py-16 lg:py-20">
          <RoseMark className="text-primary/15 pointer-events-none absolute -right-6 -bottom-10 h-72 w-64" />
          <div className="relative max-w-2xl">
            <h2 id="help-heading" className="text-section">
              Not sure where to begin? <span className="display-italic">Ask us.</span>
            </h2>
            <p className="text-foreground/85 mt-5 text-lg">
              Answer five quick questions and we will suggest bouquets to match, or read a little
              about the flowers we use and what they are commonly taken to mean.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-x-7 gap-y-2">
              <Link href="/help-me-choose" className={buttonClasses({ size: "lg" })}>
                Help Me Choose
              </Link>
              <ArrowLink href="/flowers">The flower guide</ArrowLink>
              <ArrowLink href="/journal">The Flower Journal</ArrowLink>
            </div>
          </div>
        </div>
      </section>

      <VisitShop business={settings.business} />
    </>
  );
}
