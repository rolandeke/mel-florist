"use client";

import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { useFavourites, useHydrated } from "@/features/cart/store";
import type { ProductView } from "@/features/catalogue/types";
import { ProductCard } from "./product-card";

/** Favourites are kept on this device; no account is needed. */
export function FavouritesList({ products }: { products: ProductView[] }) {
  const hydrated = useHydrated();
  const slugs = useFavourites((s) => s.slugs);
  if (!hydrated)
    return (
      <p className="text-muted mt-10" role="status">
        Loading your favourites…
      </p>
    );
  const saved = products.filter((p) => slugs.includes(p.slug));
  if (!saved.length) {
    return (
      <div className="mt-10 max-w-md">
        <p className="font-display text-wine text-2xl italic">Nothing saved yet.</p>
        <p className="text-muted mt-2">
          Tap the heart on any bouquet to keep it here for later. Favourites are stored on this
          device.
        </p>
        <Link href="/shop" className={buttonClasses() + " mt-6"}>
          Browse bouquets
        </Link>
      </div>
    );
  }
  return (
    <ul className="mt-10 grid grid-cols-1 gap-5 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {saved.map((p) => (
        <li key={p.slug}>
          <ProductCard product={p} />
        </li>
      ))}
    </ul>
  );
}
