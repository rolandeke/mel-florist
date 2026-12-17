import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/content/page-intro";
import { IllustrativeTag } from "@/components/ui/badge";
import { ArrowLink } from "@/components/ui/misc";
import { Photo } from "@/components/ui/photo";
import { knownImage } from "@/features/content/images";
import { getPublishedArticles } from "@/features/content/queries";

export const metadata: Metadata = {
  title: "The Flower Journal",
  description:
    "Practical, friendly guides to choosing flowers, understanding rose colours, caring for a bouquet and sending flowers to Freetown from abroad.",
  alternates: { canonical: "/journal" },
};

export default async function JournalPage() {
  const articles = await getPublishedArticles();
  const [lead, ...rest] = articles;

  return (
    <>
      <PageIntro
        eyebrow="Learn"
        title={
          <>
            The Flower <span className="display-italic">Journal.</span>
          </>
        }
        lede="Short, practical reads on choosing, giving and caring for flowers."
      />

      <div className="container-page pb-20 lg:pb-28">
        {!lead ? (
          <p className="text-foreground/85 border-border border-t pt-8">
            The first articles are on their way. In the meantime, the{" "}
            <Link href="/flowers" className="text-primary underline underline-offset-4">
              flower guide
            </Link>{" "}
            is a good place to start.
          </p>
        ) : (
          <>
            <article className="border-border grid items-center gap-x-12 gap-y-6 border-y py-10 md:grid-cols-[1.15fr_1fr] lg:gap-x-20 lg:py-14">
              <div className="relative">
                <Photo
                  src={knownImage(lead.image)}
                  alt=""
                  ratio="aspect-[3/2]"
                  sizes="(min-width: 768px) 52vw, 100vw"
                  className="rounded-md"
                  priority
                />
                {lead.isIllustrative && knownImage(lead.image) && (
                  <IllustrativeTag className="absolute right-3 bottom-3">
                    Illustrative image
                  </IllustrativeTag>
                )}
              </div>
              <div className="max-w-xl">
                <p className="eyebrow mb-3">Latest · {lead.readingMinutes} minute read</p>
                <h2 className="text-section">
                  <Link href={`/journal/${lead.slug}`} className="hover:text-primary">
                    {lead.title}
                  </Link>
                </h2>
                <p className="text-foreground/85 mt-4 text-lg">{lead.excerpt}</p>
                <ArrowLink href={`/journal/${lead.slug}`} className="mt-3">
                  <span>
                    Read<span className="sr-only">: {lead.title}</span>
                    <span aria-hidden> the article</span>
                  </span>
                </ArrowLink>
              </div>
            </article>

            {rest.length > 0 && (
              <ul className="mt-12 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
                {rest.map((a) => (
                  <li key={a.slug}>
                    <article className="group relative flex h-full flex-col">
                      <div className="relative">
                        <Photo
                          src={knownImage(a.image)}
                          alt=""
                          ratio="aspect-[3/2]"
                          sizes="(min-width: 1024px) 30vw, (min-width: 640px) 46vw, 100vw"
                          className="rounded-md"
                          imgClassName="transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                        />
                        {a.isIllustrative && knownImage(a.image) && (
                          <IllustrativeTag className="absolute right-3 bottom-3">
                            Illustrative image
                          </IllustrativeTag>
                        )}
                      </div>
                      <p className="text-muted mt-4 text-xs tracking-wide uppercase">
                        {a.readingMinutes} minute read
                      </p>
                      <h2 className="font-display mt-1 text-[1.7rem] leading-tight italic">
                        <Link
                          href={`/journal/${a.slug}`}
                          className="hover:text-primary after:absolute after:inset-0"
                        >
                          {a.title}
                        </Link>
                      </h2>
                      <p className="text-muted mt-2 text-[0.95rem]">{a.excerpt}</p>
                    </article>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </>
  );
}
