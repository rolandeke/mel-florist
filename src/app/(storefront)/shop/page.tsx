import type { Metadata } from "next";
import { ProductListing } from "@/components/products/product-grid";
import { parseFilters } from "@/features/catalogue/filter";
import { loadCatalogue } from "@/features/catalogue/queries";
import { getEnv } from "@/config/env";

export const metadata: Metadata = {
  title: "Our bouquets",
  description:
    "Browse hand-tied rose bouquets, mixed arrangements and petite posies from Mels’ Florist in Freetown. Filter by occasion, colour, size and price.",
};

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [catalogue, params] = await Promise.all([loadCatalogue(), searchParams]);
  const filters = parseFilters(params);
  return (
    <div className="container-page py-10 lg:py-14">
      <header className="mb-8 lg:mb-10 lg:pl-[calc(250px+3rem)]">
        <p className="eyebrow mb-3">The collection</p>
        <h1 className="text-hero display-italic !text-[clamp(2.6rem,1.8rem+3.4vw,4.75rem)]">
          Our bouquets
        </h1>
        <p className="text-muted mt-3 max-w-xl">
          Every arrangement is made to order by hand.
          {getEnv().isDemo && " Prices shown are demonstration prices."}
        </p>
      </header>
      <ProductListing catalogue={catalogue} filters={filters} clearHref="/shop" />
    </div>
  );
}
