import "server-only";
import { cache } from "react";
import { asc } from "drizzle-orm";
import { getDb, schema as s } from "@/db/client";
import type {
  ExtraView,
  FlowerView,
  OccasionView,
  ProductView,
  RibbonView,
  WrapView,
} from "./types";

/**
 * Whole catalogue for one request. The catalogue is small (dozens of rows),
 * so it is read once and assembled in memory; React `cache` dedupes it across
 * components in the same render.
 */
export const loadCatalogue = cache(async () => {
  const db = await getDb();
  const [
    products,
    images,
    variants,
    categories,
    occasions,
    pOcc,
    flowers,
    pFlow,
    inventory,
    wraps,
    ribbons,
    extras,
  ] = await Promise.all([
    db.select().from(s.products).orderBy(asc(s.products.sortOrder)),
    db.select().from(s.productImages).orderBy(asc(s.productImages.sortOrder)),
    db.select().from(s.productVariants).orderBy(asc(s.productVariants.sortOrder)),
    db.select().from(s.categories).orderBy(asc(s.categories.sortOrder)),
    db.select().from(s.occasions).orderBy(asc(s.occasions.sortOrder)),
    db.select().from(s.productOccasions),
    db.select().from(s.flowers).orderBy(asc(s.flowers.sortOrder)),
    db.select().from(s.productFlowers),
    db.select().from(s.inventoryItems),
    db.select().from(s.wrapOptions).orderBy(asc(s.wrapOptions.sortOrder)),
    db.select().from(s.ribbonOptions).orderBy(asc(s.ribbonOptions.sortOrder)),
    db.select().from(s.extras).orderBy(asc(s.extras.sortOrder)),
  ]);

  const stock = new Map(inventory.map((i) => [i.sku, i]));
  const skuAvailable = (sku: string | null | undefined, quantity = 1): boolean => {
    if (!sku) return true;
    const item = stock.get(sku);
    if (!item) return true;
    if (!item.available) return false;
    if (!item.tracked) return true;
    return item.onHand - item.reserved - item.committed >= quantity;
  };
  const catById = new Map(categories.map((c) => [c.id, c]));
  const occById = new Map(occasions.map((o) => [o.id, o]));
  const flowerById = new Map(flowers.map((f) => [f.id, f]));

  const productViews: ProductView[] = products
    .filter((p) => p.status === "published")
    .map((p) => {
      const vs = variants
        .filter((v) => v.productId === p.id)
        .map((v) => ({
          id: v.id,
          name: v.name,
          price: v.price,
          stems: v.stems,
          description: v.description,
          available: v.available,
          extraLeadHours: v.extraLeadHours,
          inStock: v.available && v.recipe.every((r) => skuAvailable(r.sku, r.quantity)),
        }));
      const sellable = vs.filter((v) => v.inStock);
      const prices = (sellable.length ? sellable : vs).map((v) => v.price);
      const cat = p.categoryId ? catById.get(p.categoryId) : null;
      return {
        id: p.id,
        slug: p.slug,
        sku: p.sku,
        name: p.name,
        shortDescription: p.shortDescription,
        description: p.description,
        category: cat ? { slug: cat.slug, name: cat.name } : null,
        basePrice: prices.length ? Math.min(...prices) : p.basePrice,
        maxPrice: prices.length ? Math.max(...prices) : p.basePrice,
        colours: p.colours,
        styles: p.styles,
        recipients: p.recipients,
        images: images
          .filter((i) => i.productId === p.id)
          .map((i) => ({ url: i.url, alt: i.alt, illustrative: i.isIllustrative })),
        variants: vs,
        occasions: pOcc
          .filter((x) => x.productId === p.id)
          .map((x) => occById.get(x.occasionId)?.slug ?? "")
          .filter(Boolean),
        flowers: pFlow
          .filter((x) => x.productId === p.id)
          .map((x) => flowerById.get(x.flowerId)?.slug ?? "")
          .filter(Boolean),
        defaultWrap: p.defaultWrap,
        defaultRibbon: p.defaultRibbon,
        personalisable: p.personalisable,
        leadTimeHours: p.leadTimeHours,
        available: p.available && sellable.length > 0,
        featured: p.featured,
        popularity: p.popularity,
        isIllustrative: p.isIllustrative,
        createdAt: p.createdAt.toISOString(),
      };
    });

  const occasionViews: OccasionView[] = occasions
    .filter((o) => o.active)
    .map((o) => ({
      slug: o.slug,
      name: o.name,
      description: o.description,
      image: o.image,
      isIllustrative: o.isIllustrative,
    }));

  const wrapViews: WrapView[] = wraps
    .filter((w) => w.active)
    .map((w) => ({
      slug: w.slug,
      name: w.name,
      hex: w.hex,
      accentHex: w.accentHex,
      priceDelta: w.priceDelta,
      available: skuAvailable(w.inventorySku),
    }));

  const ribbonViews: RibbonView[] = ribbons
    .filter((r) => r.active)
    .map((r) => ({ slug: r.slug, name: r.name, hex: r.hex }));

  const extraViews: ExtraView[] = extras
    .filter((e) => e.enabled)
    .map((e) => ({
      id: e.id,
      slug: e.slug,
      name: e.name,
      description: e.description,
      image: e.image,
      isIllustrative: e.isIllustrative,
      price: e.price,
      maxQuantity: e.maxQuantity,
      kind: e.kind,
      available: e.available && skuAvailable(e.inventorySku),
      featured: e.featured,
    }));

  const flowerViews: FlowerView[] = flowers
    .filter((f) => f.published)
    .map((f) => ({
      slug: f.slug,
      name: f.name,
      summary: f.summary,
      description: f.description,
      meanings: f.meanings,
      suitableOccasions: f.suitableOccasions,
      colours: f.colours,
      care: f.care,
      image: f.image,
      isIllustrative: f.isIllustrative,
      builderEnabled: f.builderEnabled,
      builderVariants: f.builderVariants.map((v) => ({
        slug: v.slug,
        name: v.name,
        hex: v.hex,
        available: skuAvailable(v.inventorySku),
      })),
      pricePerStem: f.pricePerStem,
      stemPriceTiers: f.stemPriceTiers,
      maxStems: f.maxStems,
    }));

  return {
    products: productViews,
    occasions: occasionViews,
    categories: categories
      .filter((c) => c.active)
      .map((c) => ({ slug: c.slug, name: c.name, description: c.description })),
    wraps: wrapViews,
    ribbons: ribbonViews,
    extras: extraViews,
    flowers: flowerViews,
  };
});

export type Catalogue = Awaited<ReturnType<typeof loadCatalogue>>;

export async function getProduct(slug: string): Promise<ProductView | null> {
  return (await loadCatalogue()).products.find((p) => p.slug === slug) ?? null;
}
