import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import {
  countActive,
  filterProducts,
  type ShopFilters as Filters,
} from "@/features/catalogue/filter";
import type { Catalogue } from "@/features/catalogue/queries";
import { ProductCard } from "./product-card";
import { ShopFilters } from "./shop-filters";

/** Filterable product listing shared by /shop and /occasions/[slug]. */
export function ProductListing({
  catalogue,
  filters,
  lockOccasion,
  clearHref,
}: {
  catalogue: Catalogue;
  filters: Filters;
  lockOccasion?: boolean;
  clearHref: string;
}) {
  const results = filterProducts(catalogue.products, filters);
  const colours = [...new Set(catalogue.products.flatMap((p) => p.colours))].filter(
    (c) => c !== "mixed",
  );
  const sizes = ["Petite", "Classic", "Deluxe", "Grand"].filter((s) =>
    catalogue.products.some((p) => p.variants.some((v) => v.name === s)),
  );
  const flowers = catalogue.flowers.filter((f) =>
    catalogue.products.some((p) => p.flowers.includes(f.slug)),
  );
  const active = countActive(filters) - (lockOccasion ? filters.occasions.length : 0);

  return (
    <div className="grid gap-x-12 gap-y-6 lg:grid-cols-[250px_minmax(0,1fr)]">
      <div className="contents">
        <ShopFilters
          filters={filters}
          activeCount={active}
          resultCount={results.length}
          occasions={catalogue.occasions}
          flowers={flowers}
          colours={colours}
          sizes={sizes}
          lockOccasion={lockOccasion}
        />
      </div>
      <div className="lg:col-start-2">
        <p className="text-muted mb-4 text-sm" role="status" aria-live="polite">
          {results.length} {results.length === 1 ? "bouquet" : "bouquets"}
        </p>
        {results.length ? (
          <ul className="grid grid-cols-1 gap-5 min-[480px]:grid-cols-2 xl:grid-cols-3 xl:gap-6">
            {results.map((p, i) => (
              <li key={p.slug}>
                <ProductCard
                  product={p}
                  priority={i < 3}
                  sizes="(min-width: 1280px) 25vw, (min-width: 480px) 45vw, 100vw"
                />
              </li>
            ))}
          </ul>
        ) : (
          <div className="border-border bg-surface rounded-md border px-6 py-14 text-center">
            <h2 className="text-title">No bouquets match those filters.</h2>
            <p className="text-muted mx-auto mt-2 max-w-md">
              Try removing a filter, or tell us what you have in mind and we will design something
              for you.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href={clearHref} className={buttonClasses()}>
                Clear filters
              </Link>
              <Link href="/custom-order" className={buttonClasses({ variant: "outline" })}>
                Request a custom bouquet
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
