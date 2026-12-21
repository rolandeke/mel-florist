import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { whatsappLink } from "@/components/layout/nav";
import { ProductListing } from "@/components/products/product-grid";
import { FuneralTributes } from "@/components/storefront/funeral-tributes";
import { parseFilters } from "@/features/catalogue/filter";
import { loadCatalogue } from "@/features/catalogue/queries";
import { getSettings } from "@/features/settings/service";
import { listPublishedTributes } from "@/features/tributes/service";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const occasion = (await loadCatalogue()).occasions.find((o) => o.slug === slug);
  return occasion
    ? {
        title: `${occasion.name} flowers`,
        description: `${occasion.description} Hand-tied bouquets from Mels’ Florist, Freetown.`,
      }
    : {};
}

export default async function OccasionPage({ params, searchParams }: Props) {
  const [{ slug }, query, catalogue, settings] = await Promise.all([
    params,
    searchParams,
    loadCatalogue(),
    getSettings(),
  ]);
  const tributes = slug === "sympathy" ? await listPublishedTributes() : [];
  const occasion = catalogue.occasions.find((o) => o.slug === slug);
  if (!occasion) notFound();
  const filters = { ...parseFilters(query), occasions: [slug] };
  return (
    <div className="container-page py-10 lg:py-14">
      <nav aria-label="Breadcrumb" className="text-muted mb-5 text-sm lg:pl-[calc(250px+3rem)]">
        <Link href="/occasions" className="hover:text-primary underline underline-offset-4">
          Occasions
        </Link>{" "}
        / <span aria-current="page">{occasion.name}</span>
      </nav>
      <header className="mb-8 lg:mb-10 lg:pl-[calc(250px+3rem)]">
        <h1 className="display-italic text-[clamp(2.6rem,1.8rem+3.4vw,4.75rem)] leading-none">
          {occasion.name}
        </h1>
        <p className="text-muted mt-3 max-w-xl text-lg">{occasion.description}</p>
      </header>
      {tributes.length > 0 && (
        <div className="lg:pl-[calc(250px+3rem)]">
          <FuneralTributes
            tributes={tributes}
            whatsappHref={whatsappLink(
              settings.business.whatsapp,
              "Hello Mels’ Florist, I would like to ask about a funeral tribute.",
            )}
          />
        </div>
      )}
      <ProductListing
        catalogue={catalogue}
        filters={filters}
        lockOccasion
        clearHref={`/occasions/${slug}`}
      />
    </div>
  );
}
