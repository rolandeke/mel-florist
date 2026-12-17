import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleBody } from "@/components/content/article-body";
import { JsonLd } from "@/components/content/json-ld";
import { ProductCard } from "@/components/products/product-card";
import { IllustrativeTag } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { ArrowLink, SectionHeading } from "@/components/ui/misc";
import { Photo } from "@/components/ui/photo";
import { getEnv } from "@/config/env";
import { siteConfig } from "@/config/site";
import { loadCatalogue } from "@/features/catalogue/queries";
import { formatDate } from "@/features/content/format";
import { knownImage } from "@/features/content/images";
import { parseArticleBody } from "@/features/content/markdown";
import { getArticle, getPublishedArticles } from "@/features/content/queries";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticle(slug);
  if (!article) return {};
  const title = article.seoTitle || article.title;
  const description = article.seoDescription || article.excerpt;
  const image = knownImage(article.image);
  return {
    title,
    description,
    alternates: { canonical: `/journal/${article.slug}` },
    openGraph: {
      type: "article",
      title: `${title} · ${siteConfig.shortName}`,
      description,
      publishedTime: article.publishedAt?.toISOString(),
      images: image ? [{ url: image, alt: article.imageAlt }] : undefined,
    },
  };
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params;
  const article = await getArticle(slug);
  if (!article) notFound();

  const [catalogue, all] = await Promise.all([loadCatalogue(), getPublishedArticles()]);
  const image = knownImage(article.image);
  const blocks = parseArticleBody(article.body);
  const relatedProducts = article.relatedProductSlugs
    .map((s) => catalogue.products.find((p) => p.slug === s))
    .filter((p) => p !== undefined)
    .slice(0, 3);
  const moreArticles = all.filter((a) => a.slug !== article.slug).slice(0, 3);
  const demo = getEnv().isDemo;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.excerpt,
    mainEntityOfPage: `${siteConfig.url}/journal/${article.slug}`,
    ...(image && !article.isIllustrative ? { image: [`${siteConfig.url}${image}`] } : {}),
    ...(article.publishedAt ? { datePublished: article.publishedAt.toISOString() } : {}),
    dateModified: article.updatedAt.toISOString(),
    author: { "@type": "Organization", name: siteConfig.name },
    publisher: { "@type": "Organization", name: siteConfig.name },
  };

  return (
    <>
      {!demo && <JsonLd data={jsonLd} />}
      <article>
        <header className="container-page pt-8 lg:pt-14">
          <div className="mx-auto max-w-[46rem]">
            <nav aria-label="Breadcrumb" className="text-muted mb-6 text-sm">
              <Link
                href="/journal"
                className="hover:text-primary inline-flex min-h-11 items-center underline underline-offset-4"
              >
                The Flower Journal
              </Link>
            </nav>
            <p className="eyebrow mb-4">
              {article.readingMinutes} minute read
              {article.publishedAt && (
                <>
                  {" · "}
                  <time dateTime={article.publishedAt.toISOString()}>
                    {formatDate(article.publishedAt)}
                  </time>
                </>
              )}
            </p>
            <h1 className="text-section">{article.title}</h1>
            <span className="bg-accent mt-6 block h-px w-16" aria-hidden />
            {article.excerpt && (
              <p className="text-foreground/85 mt-6 text-lg">{article.excerpt}</p>
            )}
          </div>
        </header>

        <div className="container-page mt-10 lg:mt-12">
          <figure className="relative mx-auto max-w-5xl">
            <Photo
              src={image}
              alt={article.imageAlt}
              ratio="aspect-[4/3] sm:aspect-[16/9]"
              sizes="(min-width: 1100px) 1024px, 100vw"
              className="rounded-md"
              priority
            />
            {image && article.isIllustrative && (
              <IllustrativeTag className="absolute right-3 bottom-3">
                Illustrative image
              </IllustrativeTag>
            )}
          </figure>
        </div>

        <div className="container-page py-12 lg:py-16">
          <div className="mx-auto max-w-[46rem]">
            <ArticleBody blocks={blocks} />
            <footer className="border-border mt-12 flex max-w-[65ch] flex-wrap items-center gap-x-7 gap-y-2 border-t pt-8">
              <Link href="/help-me-choose" className={buttonClasses()}>
                Help Me Choose
              </Link>
              <ArrowLink href="/shop">Shop Flowers</ArrowLink>
            </footer>
          </div>
        </div>
      </article>

      {relatedProducts.length > 0 && (
        <section aria-labelledby="related-products" className="bg-blush-soft/60">
          <div className="container-page py-16 lg:py-24">
            <SectionHeading
              eyebrow="From the collection"
              title={
                <span id="related-products">
                  Bouquets <span className="display-italic">to go with it.</span>
                </span>
              }
              action={<ArrowLink href="/shop">View all flowers</ArrowLink>}
            />
            <div className="mt-8 grid grid-cols-1 gap-5 min-[480px]:grid-cols-2 lg:grid-cols-3 lg:gap-7">
              {relatedProducts.map((p) => (
                <ProductCard
                  key={p.slug}
                  product={p}
                  sizes="(min-width: 1024px) 30vw, (min-width: 480px) 46vw, 100vw"
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {moreArticles.length > 0 && (
        <section aria-labelledby="more-articles" className="container-page py-16 lg:py-24">
          <SectionHeading
            eyebrow="Keep reading"
            title={<span id="more-articles">More from the Journal</span>}
            action={<ArrowLink href="/journal">View all articles</ArrowLink>}
          />
          <ul className="border-border mt-8 border-t">
            {moreArticles.map((a) => (
              <li key={a.slug} className="border-border border-b">
                <Link
                  href={`/journal/${a.slug}`}
                  className="group grid gap-x-8 gap-y-1 py-6 sm:grid-cols-[1fr_auto] sm:items-baseline"
                >
                  <span>
                    <span className="font-display text-wine group-hover:text-primary block text-2xl leading-tight italic">
                      {a.title}
                    </span>
                    <span className="text-muted mt-1 block max-w-[60ch] text-[0.95rem]">
                      {a.excerpt}
                    </span>
                  </span>
                  <span className="text-muted text-xs tracking-wide uppercase">
                    {a.readingMinutes} minute read
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
