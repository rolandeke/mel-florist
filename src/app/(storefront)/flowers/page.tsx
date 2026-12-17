import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/content/page-intro";
import { IllustrativeTag } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { ArrowLink } from "@/components/ui/misc";
import { Photo } from "@/components/ui/photo";
import { loadCatalogue } from "@/features/catalogue/queries";
import { knownImage } from "@/features/content/images";

export const metadata: Metadata = {
  title: "The flower guide",
  description:
    "Roses, lilies, baby’s breath and more: what each flower is like, what it is commonly taken to mean and how to care for it.",
  alternates: { canonical: "/flowers" },
};

export default async function FlowerGuidePage() {
  const { flowers, products } = await loadCatalogue();

  return (
    <>
      <PageIntro
        eyebrow="The flower guide"
        title={
          <>
            Get to know <span className="display-italic">the flowers.</span>
          </>
        }
        lede="A short introduction to the flowers you will meet in our bouquets: what they are like, what people often take them to mean, and how to look after them. Meanings are traditions rather than rules — they differ between cultures and families."
      />

      <div className="container-page pb-20 lg:pb-28">
        {flowers.length === 0 ? (
          <p className="text-foreground/85 border-border border-t pt-8">
            The flower guide is being written. In the meantime, the shop will happily answer any
            question about a particular flower.
          </p>
        ) : (
          <ul className="border-border border-t">
            {flowers.map((f, i) => {
              const image = knownImage(f.image);
              const count = products.filter((p) => p.flowers.includes(f.slug)).length;
              return (
                <li key={f.slug} className="border-border border-b">
                  <article className="grid items-center gap-x-12 gap-y-6 py-10 md:grid-cols-2 lg:gap-x-20 lg:py-14">
                    <div className={i % 2 === 1 ? "relative md:order-2" : "relative"}>
                      <Photo
                        src={image}
                        alt=""
                        ratio="aspect-[4/3]"
                        sizes="(min-width: 768px) 46vw, 100vw"
                        className="rounded-md"
                        priority={i === 0}
                      />
                      {image && f.isIllustrative && (
                        <IllustrativeTag className="absolute right-3 bottom-3">
                          Illustrative image
                        </IllustrativeTag>
                      )}
                    </div>
                    <div className="max-w-xl">
                      <h2 className="text-section">
                        <Link href={`/flowers/${f.slug}`} className="hover:text-primary">
                          {f.name}
                        </Link>
                      </h2>
                      <p className="font-display text-wine mt-3 text-[1.35rem] leading-snug italic">
                        {f.summary}
                      </p>
                      {f.colours.length > 0 && (
                        <p className="text-muted mt-4 text-sm">
                          <span className="text-foreground font-medium">Colours:</span>{" "}
                          {f.colours.join(", ")}
                        </p>
                      )}
                      <p className="text-muted mt-1 text-sm">
                        {count > 0
                          ? `In ${count} ${count === 1 ? "bouquet" : "bouquets"} from the collection`
                          : "A guide entry — not currently in a bouquet from the collection"}
                      </p>
                      <ArrowLink href={`/flowers/${f.slug}`} className="mt-3">
                        <span>
                          Read about <span className="lowercase">{f.name}</span>
                        </span>
                      </ArrowLink>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        )}

        <aside aria-labelledby="guide-next" className="mt-14 max-w-2xl">
          <h2 id="guide-next" className="text-title">
            Ready to choose?
          </h2>
          <p className="text-foreground/85 mt-2">
            This guide is for reading. To buy, browse the finished bouquets or put together your
            own, stem by stem.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-7 gap-y-2">
            <Link href="/shop" className={buttonClasses()}>
              Shop Flowers
            </Link>
            <ArrowLink href="/create">Create your bouquet</ArrowLink>
          </div>
        </aside>
      </div>
    </>
  );
}
