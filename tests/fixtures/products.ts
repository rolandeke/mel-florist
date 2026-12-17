import type { ProductView, VariantView } from "@/features/catalogue/types";
import { nle } from "@/lib/money";

export function variant(over: Partial<VariantView> & { id: string; price: number }): VariantView {
  return {
    name: "Classic",
    stems: 6,
    description: "",
    available: true,
    extraLeadHours: 0,
    inStock: true,
    ...over,
  };
}

/** A minimal catalogue product for pure-logic tests. Prices are in minor units. */
export function product(over: Partial<ProductView> & { slug: string }): ProductView {
  const variants = over.variants ?? [variant({ id: `${over.slug}-classic`, price: nle(500) })];
  const prices = variants.map((v) => v.price);
  return {
    id: `prod_${over.slug}`,
    sku: over.slug.toUpperCase(),
    name: over.slug,
    shortDescription: "",
    description: "",
    category: null,
    basePrice: Math.min(...prices),
    maxPrice: Math.max(...prices),
    colours: ["red"],
    styles: ["classic"],
    recipients: ["partner"],
    images: [],
    occasions: ["birthdays"],
    flowers: ["roses"],
    defaultWrap: null,
    defaultRibbon: null,
    personalisable: true,
    leadTimeHours: 4,
    available: true,
    featured: false,
    popularity: 50,
    isIllustrative: true,
    createdAt: "2026-12-01T00:00:00.000Z",
    ...over,
    variants,
  };
}
