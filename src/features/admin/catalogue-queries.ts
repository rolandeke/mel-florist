import "server-only";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { asc, desc, eq, sql } from "drizzle-orm";
import {
  moneyToInput,
  type ImageFileOption,
  type ProductFormOptions,
  type ProductFormValue,
} from "@/components/admin/catalogue/shared";
import imageIndex from "@/data/image-index.json";
import { getDb, schema as s } from "@/db/client";
import { COLOUR_SWATCHES } from "@/features/catalogue/types";
import { getActivePolicy } from "@/features/settings/service";

const INDEX = imageIndex as Record<string, { illustrative: boolean }>;
const IMAGE_FILE = /^[a-z0-9][a-z0-9_-]*\.(?:webp|avif|jpg|jpeg|png)$/;

export type ProductStatus = "draft" | "published" | "archived";
export const PRODUCT_STATUSES: readonly ProductStatus[] = ["published", "draft", "archived"];

/** True when the image pipeline marked the file as not being a photograph of real stock. */
export function isIndexedIllustrative(url: string): boolean {
  return INDEX[url]?.illustrative === true;
}

/**
 * Prepared images that already exist under `public/images/<folder>/**`.
 * Admin forms only ever offer these — there is no upload into `public/` and
 * no remote URL.
 */
export async function listImageFiles(folders: string[]): Promise<ImageFileOption[]> {
  const root = path.join(process.cwd(), "public", "images");
  const out: ImageFileOption[] = [];
  const walk = async (rel: string, depth: number): Promise<void> => {
    let entries;
    try {
      entries = await readdir(path.join(root, rel), { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (depth < 3 && /^[a-z0-9][a-z0-9_-]*$/.test(entry.name)) {
          await walk(`${rel}/${entry.name}`, depth + 1);
        }
      } else if (entry.isFile() && IMAGE_FILE.test(entry.name)) {
        const url = `/images/${rel}/${entry.name}`;
        out.push({ url, illustrative: isIndexedIllustrative(url) });
      }
    }
  };
  for (const folder of folders) await walk(folder, 0);
  return out.sort((a, b) => a.url.localeCompare(b.url));
}

export interface AdminProductRow {
  id: string;
  slug: string;
  sku: string;
  name: string;
  status: ProductStatus;
  featured: boolean;
  /** false = temporarily disabled by the shop. */
  enabled: boolean;
  isIllustrative: boolean;
  category: string | null;
  image: { url: string; alt: string; illustrative: boolean } | null;
  minPrice: number | null;
  maxPrice: number | null;
  variantCount: number;
  /** Sizes that can be made right now from stock. */
  sellableCount: number;
  depositPercent: number | null;
}

export async function listAdminProducts(filter: {
  q?: string;
  status?: ProductStatus | "all";
}): Promise<{ rows: AdminProductRow[]; counts: Record<ProductStatus | "all", number> }> {
  const db = await getDb();
  const [products, images, variants, categories, inventory] = await Promise.all([
    db.select().from(s.products).orderBy(asc(s.products.sortOrder), asc(s.products.name)),
    db.select().from(s.productImages).orderBy(asc(s.productImages.sortOrder)),
    db.select().from(s.productVariants).orderBy(asc(s.productVariants.sortOrder)),
    db.select().from(s.categories),
    db.select().from(s.inventoryItems),
  ]);
  const stock = new Map(inventory.map((i) => [i.sku, i]));
  // Same rule the storefront uses (features/catalogue/queries.ts).
  const skuAvailable = (sku: string, quantity: number): boolean => {
    const item = stock.get(sku);
    if (!item) return true;
    if (!item.available) return false;
    if (!item.tracked) return true;
    return item.onHand - item.reserved - item.committed >= quantity;
  };
  const catName = new Map(categories.map((c) => [c.id, c.name]));

  const counts: Record<ProductStatus | "all", number> = {
    all: products.length,
    published: 0,
    draft: 0,
    archived: 0,
  };
  for (const p of products) counts[p.status] += 1;

  const q = filter.q?.trim().toLowerCase() ?? "";
  const rows = products
    .filter((p) => !filter.status || filter.status === "all" || p.status === filter.status)
    .filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.slug.includes(q) ||
        p.sku.toLowerCase().includes(q),
    )
    .map((p): AdminProductRow => {
      const vs = variants.filter((v) => v.productId === p.id);
      const active = vs.filter((v) => v.available);
      const sellable = active.filter((v) => v.recipe.every((r) => skuAvailable(r.sku, r.quantity)));
      const prices = (active.length ? active : vs).map((v) => v.price);
      const image = images.find((i) => i.productId === p.id);
      return {
        id: p.id,
        slug: p.slug,
        sku: p.sku,
        name: p.name,
        status: p.status,
        featured: p.featured,
        enabled: p.available,
        isIllustrative: p.isIllustrative,
        category: p.categoryId ? (catName.get(p.categoryId) ?? null) : null,
        image: image
          ? { url: image.url, alt: image.alt, illustrative: image.isIllustrative }
          : null,
        minPrice: prices.length ? Math.min(...prices) : null,
        maxPrice: prices.length ? Math.max(...prices) : null,
        variantCount: vs.length,
        sellableCount: sellable.length,
        depositPercent: p.depositPercent,
      };
    });
  return { rows, counts };
}

export async function getProductFormOptions(): Promise<ProductFormOptions> {
  const db = await getDb();
  const [categories, occasions, flowers, wraps, ribbons, inventory, imageFiles, policy] =
    await Promise.all([
      db.select().from(s.categories).orderBy(asc(s.categories.sortOrder)),
      db.select().from(s.occasions).orderBy(asc(s.occasions.sortOrder)),
      db.select().from(s.flowers).orderBy(asc(s.flowers.sortOrder)),
      db.select().from(s.wrapOptions).orderBy(asc(s.wrapOptions.sortOrder)),
      db.select().from(s.ribbonOptions).orderBy(asc(s.ribbonOptions.sortOrder)),
      db.select().from(s.inventoryItems).orderBy(asc(s.inventoryItems.name)),
      listImageFiles(["products"]),
      getActivePolicy(),
    ]);
  return {
    categories: categories.map((c) => ({ id: c.id, name: c.name, active: c.active })),
    occasions: occasions.map((o) => ({ id: o.id, name: o.name, active: o.active })),
    flowers: flowers.map((f) => ({ id: f.id, name: f.name })),
    wraps: wraps.filter((w) => w.active).map((w) => ({ slug: w.slug, name: w.name })),
    ribbons: ribbons.filter((r) => r.active).map((r) => ({ slug: r.slug, name: r.name })),
    inventory: inventory.map((i) => ({ sku: i.sku, name: i.name, unit: i.unit })),
    colours: Object.entries(COLOUR_SWATCHES).map(([slug, c]) => ({ slug, name: c.name })),
    imageFiles,
    defaultDepositPercent: policy.config.defaultDepositPercent,
  };
}

export function emptyProductForm(): ProductFormValue {
  return {
    id: null,
    name: "",
    slug: "",
    shortDescription: "",
    description: "",
    categoryId: "",
    occasionIds: [],
    flowerIds: [],
    colours: [],
    leadTimeHours: "3",
    personalisable: true,
    defaultWrap: "",
    defaultRibbon: "",
    depositPercent: "",
    isIllustrative: true,
    variants: [
      {
        id: null,
        key: "new-1",
        name: "Classic",
        description: "",
        price: "",
        stems: "",
        extraLeadHours: "0",
        available: true,
        recipe: [],
      },
    ],
    images: [],
  };
}

export interface AdminProductDetail {
  form: ProductFormValue;
  sku: string;
  status: ProductStatus;
  featured: boolean;
  enabled: boolean;
  updatedAt: Date;
}

export async function getAdminProduct(id: string): Promise<AdminProductDetail | null> {
  const db = await getDb();
  const [product] = await db.select().from(s.products).where(eq(s.products.id, id)).limit(1);
  if (!product) return null;
  const [images, variants, occ, flow] = await Promise.all([
    db
      .select()
      .from(s.productImages)
      .where(eq(s.productImages.productId, id))
      .orderBy(asc(s.productImages.sortOrder)),
    db
      .select()
      .from(s.productVariants)
      .where(eq(s.productVariants.productId, id))
      .orderBy(asc(s.productVariants.sortOrder)),
    db.select().from(s.productOccasions).where(eq(s.productOccasions.productId, id)),
    db.select().from(s.productFlowers).where(eq(s.productFlowers.productId, id)),
  ]);
  return {
    sku: product.sku,
    status: product.status,
    featured: product.featured,
    enabled: product.available,
    updatedAt: product.updatedAt,
    form: {
      id: product.id,
      name: product.name,
      slug: product.slug,
      shortDescription: product.shortDescription,
      description: product.description,
      categoryId: product.categoryId ?? "",
      occasionIds: occ.map((o) => o.occasionId),
      flowerIds: flow.map((f) => f.flowerId),
      colours: product.colours,
      leadTimeHours: String(product.leadTimeHours),
      personalisable: product.personalisable,
      defaultWrap: product.defaultWrap ?? "",
      defaultRibbon: product.defaultRibbon ?? "",
      depositPercent: product.depositPercent === null ? "" : String(product.depositPercent),
      isIllustrative: product.isIllustrative,
      variants: variants.map((v) => ({
        id: v.id,
        key: v.id,
        name: v.name,
        description: v.description,
        price: moneyToInput(v.price),
        stems: v.stems === null ? "" : String(v.stems),
        extraLeadHours: String(v.extraLeadHours),
        available: v.available,
        recipe: v.recipe.map((r, i) => ({
          key: `${v.id}-${i}`,
          sku: r.sku,
          quantity: String(r.quantity),
        })),
      })),
      images: images.map((i) => ({
        key: i.id,
        url: i.url,
        alt: i.alt,
        isIllustrative: i.isIllustrative,
      })),
    },
  };
}

export async function listCategories() {
  const db = await getDb();
  const [rows, usage] = await Promise.all([
    db.select().from(s.categories).orderBy(asc(s.categories.sortOrder), asc(s.categories.name)),
    db
      .select({ id: s.products.categoryId, n: sql<number>`count(*)::int` })
      .from(s.products)
      .groupBy(s.products.categoryId),
  ]);
  const count = new Map(usage.map((u) => [u.id, u.n]));
  return rows.map((r) => ({ ...r, productCount: count.get(r.id) ?? 0 }));
}

export async function listOccasions() {
  const db = await getDb();
  const [rows, usage] = await Promise.all([
    db.select().from(s.occasions).orderBy(asc(s.occasions.sortOrder), asc(s.occasions.name)),
    db
      .select({ id: s.productOccasions.occasionId, n: sql<number>`count(*)::int` })
      .from(s.productOccasions)
      .groupBy(s.productOccasions.occasionId),
  ]);
  const count = new Map(usage.map((u) => [u.id, u.n]));
  return rows.map((r) => ({ ...r, productCount: count.get(r.id) ?? 0 }));
}

export async function listFlowers() {
  const db = await getDb();
  const [rows, usage] = await Promise.all([
    db.select().from(s.flowers).orderBy(asc(s.flowers.sortOrder), asc(s.flowers.name)),
    db
      .select({ id: s.productFlowers.flowerId, n: sql<number>`count(*)::int` })
      .from(s.productFlowers)
      .groupBy(s.productFlowers.flowerId),
  ]);
  const count = new Map(usage.map((u) => [u.id, u.n]));
  return rows.map((r) => ({ ...r, productCount: count.get(r.id) ?? 0 }));
}

export async function listExtras() {
  const db = await getDb();
  return db.select().from(s.extras).orderBy(asc(s.extras.sortOrder), asc(s.extras.name));
}

export type InventoryRow = typeof s.inventoryItems.$inferSelect & {
  /** on hand − reserved − committed (never below zero). */
  free: number;
  low: boolean;
};

export async function listInventory(): Promise<InventoryRow[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(s.inventoryItems)
    .orderBy(asc(s.inventoryItems.kind), asc(s.inventoryItems.name));
  return rows.map((r) => {
    const free = Math.max(r.onHand - r.reserved - r.committed, 0);
    return { ...r, free, low: r.tracked && free <= r.lowStockThreshold };
  });
}

export async function listInventoryOptions(): Promise<{ sku: string; name: string }[]> {
  const db = await getDb();
  return db
    .select({ sku: s.inventoryItems.sku, name: s.inventoryItems.name })
    .from(s.inventoryItems)
    .orderBy(asc(s.inventoryItems.name));
}

/** Manual stock changes (restock, spoilage, corrections), newest first. */
export async function recentAdjustments(limit = 25) {
  const db = await getDb();
  return db
    .select({
      id: s.inventoryMovements.id,
      delta: s.inventoryMovements.delta,
      kind: s.inventoryMovements.kind,
      note: s.inventoryMovements.note,
      actorName: s.inventoryMovements.actorName,
      createdAt: s.inventoryMovements.createdAt,
      itemName: s.inventoryItems.name,
      unit: s.inventoryItems.unit,
    })
    .from(s.inventoryMovements)
    .innerJoin(s.inventoryItems, eq(s.inventoryMovements.itemId, s.inventoryItems.id))
    .where(sql`${s.inventoryMovements.kind} in ('restock', 'adjustment', 'spoilage')`)
    .orderBy(desc(s.inventoryMovements.createdAt))
    .limit(limit);
}
