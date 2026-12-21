"use server";

import { parseStemPriceList } from "@/features/pricing/stems";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { LOCAL_IMAGE_PATTERN, SLUG_PATTERN, slugify } from "@/components/admin/catalogue/shared";
import { getDb, schema as s, type Tx } from "@/db/client";
import { COLOUR_SWATCHES } from "@/features/catalogue/types";
import { audit } from "@/features/orders/services/core";
import { saveSetting } from "@/features/settings/service";
import type { Session } from "@/lib/auth/session";
import { formatMoney, parseMoneyInput } from "@/lib/money";
import { isIndexedIllustrative, listImageFiles } from "./catalogue-queries";
import { guarded, UserError, type ActionState } from "./guard";

/* ───────────────────────── helpers ───────────────────────── */

const actorOf = (session: Session) => ({
  userId: session.userId,
  name: session.name,
  role: session.role,
});

/** Admin page plus every storefront page that reads the catalogue. */
function refresh(...adminPaths: string[]): void {
  for (const p of adminPaths) revalidatePath(p);
  revalidatePath("/", "layout");
  revalidatePath("/");
  revalidatePath("/shop");
  revalidatePath("/shop/[slug]", "page");
  revalidatePath("/occasions");
  revalidatePath("/occasions/[slug]", "page");
}

const flag = z.preprocess((v) => v === true || v === "on" || v === "true", z.boolean());
const blankToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
const wholeNumber = (label: string, min: number, max: number) =>
  z.coerce
    .number({ error: `${label} must be a whole number.` })
    .int(`${label} must be a whole number.`)
    .min(min, `${label} must be at least ${min}.`)
    .max(max, `${label} must be ${max} or less.`);
const nameField = z
  .string({ error: "Enter a name." })
  .trim()
  .min(2, "Enter a name (at least 2 characters).")
  .max(120, "The name is too long.");
const slugField = z
  .string()
  .trim()
  .max(80, "The web address name is too long.")
  .refine((v) => v === "" || SLUG_PATTERN.test(v), {
    message: "The web address name may only use lower-case letters, numbers and hyphens.",
  });
const sortField = wholeNumber("Sort order", 0, 9999);

function money(input: string, label: string): number {
  const value = parseMoneyInput(input);
  if (value === null) {
    throw new UserError(`${label}: enter an amount in NLe, for example 550 or 399.50.`);
  }
  return value;
}

function lines(input: string, max: number): string[] {
  return input
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, max);
}

function list(input: string, max: number): string[] {
  return [
    ...new Set(
      input
        .split(",")
        .map((l) => l.trim().toLowerCase())
        .filter(Boolean),
    ),
  ].slice(0, max);
}

type SlugTable =
  typeof s.categories | typeof s.occasions | typeof s.flowers | typeof s.extras | typeof s.products;

async function assertSlugFree(
  tx: Tx,
  table: SlugTable,
  slug: string,
  selfId: string | null,
): Promise<void> {
  if (!slug || !SLUG_PATTERN.test(slug)) {
    throw new UserError("Enter a web address name using letters, numbers and hyphens.");
  }
  const t = table as typeof s.categories;
  const rows = await tx
    .select({ id: t.id })
    .from(t)
    .where(selfId ? and(eq(t.slug, slug), ne(t.id, selfId)) : eq(t.slug, slug))
    .limit(1);
  if (rows.length) {
    throw new UserError(`The web address name “${slug}” is already in use. Choose another.`);
  }
}

/** "" (no photograph) or a prepared file that exists under one of the allowed folders. */
async function checkedImage(
  url: string,
  folders: string[],
  current: string | null,
): Promise<string> {
  if (url === "" || url === current) return url;
  if (!LOCAL_IMAGE_PATTERN.test(url)) {
    throw new UserError("Choose a photograph from the list. Web links cannot be used.");
  }
  const files = await listImageFiles(folders);
  if (!files.some((f) => f.url === url)) {
    throw new UserError("That photograph is no longer available. Choose another from the list.");
  }
  return url;
}

async function assertSku(tx: Tx, sku: string | null): Promise<void> {
  if (!sku) return;
  const [row] = await tx
    .select({ id: s.inventoryItems.id })
    .from(s.inventoryItems)
    .where(eq(s.inventoryItems.sku, sku))
    .limit(1);
  if (!row) throw new UserError("The linked stock item no longer exists. Choose another.");
}

/* ───────────────────────── products ───────────────────────── */

const productSchema = z.object({
  id: z.string().max(80).nullable(),
  name: nameField,
  slug: slugField,
  shortDescription: z.string().trim().max(240, "Keep the short description under 240 characters."),
  description: z.string().trim().max(4000, "The description is too long."),
  categoryId: z.string().max(80),
  occasionIds: z.array(z.string().max(80)).max(40),
  flowerIds: z.array(z.string().max(80)).max(40),
  colours: z.array(z.string().max(40)).max(20),
  leadTimeHours: wholeNumber("Lead time", 0, 720),
  personalisable: z.boolean(),
  defaultWrap: z.string().max(80),
  defaultRibbon: z.string().max(80),
  depositPercent: z.preprocess(
    blankToNull,
    wholeNumber("Minimum payment percentage", 1, 100).nullable(),
  ),
  isIllustrative: z.boolean(),
  variants: z
    .array(
      z.object({
        id: z.string().max(120).nullable(),
        name: z
          .string()
          .trim()
          .min(1, "Every size needs a name.")
          .max(60, "A size name is too long."),
        description: z.string().trim().max(200, "A size description is too long."),
        price: z.string().max(20),
        stems: z.preprocess(blankToNull, wholeNumber("Stems", 1, 500).nullable()),
        extraLeadHours: wholeNumber("Extra lead time", 0, 240),
        available: z.boolean(),
        recipe: z
          .array(
            z.object({
              sku: z.string().min(1, "Choose a stock item for every recipe line.").max(60),
              quantity: wholeNumber("Recipe quantity", 1, 500),
            }),
          )
          .max(20),
      }),
    )
    .min(1, "Add at least one size.")
    .max(12, "A product can have up to 12 sizes."),
  images: z
    .array(
      z.object({
        url: z
          .string()
          .regex(LOCAL_IMAGE_PATTERN, "Photographs must be chosen from the prepared list."),
        alt: z
          .string()
          .trim()
          .min(5, "Describe each photograph for people who cannot see it.")
          .max(240, "A photograph description is too long."),
        isIllustrative: z.boolean(),
      }),
    )
    .max(12, "A product can have up to 12 photographs."),
});

async function uniqueSku(tx: Tx, slug: string): Promise<string> {
  const initials = slug
    .split("-")
    .filter(Boolean)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase()
    .slice(0, 5);
  const base = `MF-${initials || "P"}`;
  for (let n = 1; n < 500; n += 1) {
    const candidate = n === 1 ? base : `${base}-${n}`;
    const [hit] = await tx
      .select({ id: s.products.id })
      .from(s.products)
      .where(eq(s.products.sku, candidate))
      .limit(1);
    if (!hit) return candidate;
  }
  return `MF-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

async function uniqueSlug(tx: Tx, wanted: string): Promise<string> {
  for (let n = 1; n < 500; n += 1) {
    const candidate = n === 1 ? wanted : `${wanted}-${n}`;
    const [hit] = await tx
      .select({ id: s.products.id })
      .from(s.products)
      .where(eq(s.products.slug, candidate))
      .limit(1);
    if (!hit) return candidate;
  }
  return `${wanted}-${crypto.randomUUID().slice(0, 6)}`;
}

export async function saveProductAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const out: { createdId: string | null } = { createdId: null };
  const result = await guarded("catalogue.manage", async (session) => {
    let json: unknown;
    try {
      json = JSON.parse(String(formData.get("payload") ?? ""));
    } catch {
      throw new UserError("The form could not be read. Reload the page and try again.");
    }
    const input = productSchema.parse(json);
    const slug = input.slug || slugify(input.name);

    const variants = input.variants.map((v, i) => ({
      ...v,
      price: money(v.price, `Price of “${v.name}”`),
      sortOrder: i,
    }));
    const names = new Set(variants.map((v) => v.name.toLowerCase()));
    if (names.size !== variants.length) throw new UserError("Each size needs a different name.");
    for (const v of variants) {
      const skus = v.recipe.map((r) => r.sku);
      if (new Set(skus).size !== skus.length) {
        throw new UserError(`“${v.name}” lists the same stock item twice in its recipe.`);
      }
    }
    const urls = input.images.map((i) => i.url);
    if (new Set(urls).size !== urls.length) {
      throw new UserError("The same photograph has been added twice.");
    }
    const colours = [...new Set(input.colours)].filter((c) => c in COLOUR_SWATCHES);
    const files = urls.length ? await listImageFiles(["products"]) : [];

    const db = await getDb();
    const savedId = await db.transaction(async (tx) => {
      const existing = input.id
        ? ((
            await tx.select().from(s.products).where(eq(s.products.id, input.id)).for("update")
          )[0] ?? null)
        : null;
      if (input.id && !existing) throw new UserError("This product no longer exists.");
      await assertSlugFree(tx, s.products, slug, existing?.id ?? null);

      /* References must exist — never trust ids from the browser. */
      if (input.categoryId) {
        const [cat] = await tx
          .select({ id: s.categories.id })
          .from(s.categories)
          .where(eq(s.categories.id, input.categoryId))
          .limit(1);
        if (!cat) throw new UserError("The chosen category no longer exists.");
      }
      const occasionIds = [...new Set(input.occasionIds)];
      if (occasionIds.length) {
        const found = await tx
          .select({ id: s.occasions.id })
          .from(s.occasions)
          .where(inArray(s.occasions.id, occasionIds));
        if (found.length !== occasionIds.length) {
          throw new UserError("One of the chosen occasions no longer exists.");
        }
      }
      const flowerIds = [...new Set(input.flowerIds)];
      if (flowerIds.length) {
        const found = await tx
          .select({ id: s.flowers.id })
          .from(s.flowers)
          .where(inArray(s.flowers.id, flowerIds));
        if (found.length !== flowerIds.length) {
          throw new UserError("One of the chosen flowers no longer exists.");
        }
      }
      if (input.defaultWrap) {
        const [wrap] = await tx
          .select({ id: s.wrapOptions.id })
          .from(s.wrapOptions)
          .where(eq(s.wrapOptions.slug, input.defaultWrap))
          .limit(1);
        if (!wrap) throw new UserError("The chosen wrapping no longer exists.");
      }
      if (input.defaultRibbon) {
        const [ribbon] = await tx
          .select({ id: s.ribbonOptions.id })
          .from(s.ribbonOptions)
          .where(eq(s.ribbonOptions.slug, input.defaultRibbon))
          .limit(1);
        if (!ribbon) throw new UserError("The chosen ribbon no longer exists.");
      }
      const recipeSkus = [...new Set(variants.flatMap((v) => v.recipe.map((r) => r.sku)))];
      if (recipeSkus.length) {
        const found = await tx
          .select({ sku: s.inventoryItems.sku })
          .from(s.inventoryItems)
          .where(inArray(s.inventoryItems.sku, recipeSkus));
        if (found.length !== recipeSkus.length) {
          throw new UserError("A recipe refers to a stock item that no longer exists.");
        }
      }
      const currentImages = existing
        ? await tx.select().from(s.productImages).where(eq(s.productImages.productId, existing.id))
        : [];
      for (const url of urls) {
        const known = files.some((f) => f.url === url) || currentImages.some((i) => i.url === url);
        if (!known) {
          throw new UserError("A chosen photograph is no longer available. Remove it and retry.");
        }
      }

      /* Illustrative imagery can never be saved as verified stock. */
      const images = input.images.map((im, i) => ({
        url: im.url,
        alt: im.alt,
        isIllustrative: im.isIllustrative || isIndexedIllustrative(im.url),
        sortOrder: i,
      }));
      const isIllustrative =
        input.isIllustrative || images.length === 0 || images.every((im) => im.isIllustrative);

      const active = variants.filter((v) => v.available);
      if (existing?.status === "published" && active.length === 0) {
        throw new UserError(
          "A published product needs at least one active size. Unpublish it first, or keep one size switched on.",
        );
      }
      const basePrice = Math.min(...(active.length ? active : variants).map((v) => v.price));

      const fields = {
        slug,
        name: input.name,
        shortDescription: input.shortDescription,
        description: input.description,
        categoryId: input.categoryId || null,
        basePrice,
        colours,
        defaultWrap: input.defaultWrap || null,
        defaultRibbon: input.defaultRibbon || null,
        personalisable: input.personalisable,
        leadTimeHours: input.leadTimeHours,
        depositPercent: input.depositPercent,
        isIllustrative,
      };

      let productId: string;
      if (existing) {
        productId = existing.id;
        await tx.update(s.products).set(fields).where(eq(s.products.id, productId));
      } else {
        const [row] = await tx
          .insert(s.products)
          .values({ ...fields, sku: await uniqueSku(tx, slug), status: "draft" })
          .returning({ id: s.products.id });
        if (!row) throw new Error("Product insert returned no row.");
        productId = row.id;
      }

      /* Sizes keep their ids so carts and order history stay linked. */
      const current = await tx
        .select({ id: s.productVariants.id, name: s.productVariants.name })
        .from(s.productVariants)
        .where(eq(s.productVariants.productId, productId));
      const currentIds = new Set(current.map((v) => v.id));
      const keptIds = new Set<string>();
      for (const v of variants) {
        if (v.id && !currentIds.has(v.id)) {
          throw new UserError("A size on this form no longer exists. Reload the page.");
        }
        if (v.id) keptIds.add(v.id);
      }
      const removed = current.filter((v) => !keptIds.has(v.id));
      if (removed.length) {
        const used = await tx
          .select({ variantId: s.orderItems.variantId })
          .from(s.orderItems)
          .where(
            inArray(
              s.orderItems.variantId,
              removed.map((v) => v.id),
            ),
          )
          .limit(1);
        const usedName = removed.find((v) => v.id === used[0]?.variantId)?.name;
        if (usedName) {
          throw new UserError(
            `“${usedName}” has been ordered before, so it cannot be removed. Switch it off instead.`,
          );
        }
        await tx.delete(s.productVariants).where(
          inArray(
            s.productVariants.id,
            removed.map((v) => v.id),
          ),
        );
      }
      for (const v of variants) {
        const values = {
          name: v.name,
          description: v.description,
          price: v.price,
          stems: v.stems,
          extraLeadHours: v.extraLeadHours,
          available: v.available,
          recipe: v.recipe,
          sortOrder: v.sortOrder,
        };
        if (v.id) {
          await tx.update(s.productVariants).set(values).where(eq(s.productVariants.id, v.id));
        } else {
          await tx.insert(s.productVariants).values({ ...values, productId });
        }
      }

      await tx.delete(s.productImages).where(eq(s.productImages.productId, productId));
      if (images.length) {
        await tx.insert(s.productImages).values(images.map((im) => ({ ...im, productId })));
      }
      await tx.delete(s.productOccasions).where(eq(s.productOccasions.productId, productId));
      if (occasionIds.length) {
        await tx
          .insert(s.productOccasions)
          .values(occasionIds.map((occasionId) => ({ productId, occasionId })));
      }
      await tx.delete(s.productFlowers).where(eq(s.productFlowers.productId, productId));
      if (flowerIds.length) {
        await tx
          .insert(s.productFlowers)
          .values(flowerIds.map((flowerId) => ({ productId, flowerId })));
      }

      await audit(tx, {
        actor: actorOf(session),
        action: existing ? "product.updated" : "product.created",
        entityType: "product",
        entityId: productId,
        summary: `${existing ? "Updated" : "Created"} product “${input.name}”`,
        meta: {
          slug,
          sizes: variants.length,
          photographs: images.length,
          depositPercent: input.depositPercent,
          previousDepositPercent: existing?.depositPercent ?? null,
          isIllustrative,
        },
      });
      return { productId, created: !existing };
    });

    refresh("/admin/products", `/admin/products/${savedId.productId}`);
    if (savedId.created) out.createdId = savedId.productId;
    return "Product saved.";
  });
  if (result.ok && out.createdId) redirect(`/admin/products/${out.createdId}?created=1`);
  return result;
}

const rowSchema = z.object({
  id: z.string().min(1).max(80),
  op: z.enum([
    "duplicate",
    "publish",
    "unpublish",
    "feature",
    "unfeature",
    "disable",
    "enable",
    "archive",
    "restore",
  ]),
});

/** Publish, feature, disable, archive or duplicate a product. There is no permanent delete. */
export async function productRowAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const out: { duplicateId: string | null } = { duplicateId: null };
  const result = await guarded("catalogue.manage", async (session) => {
    const { id, op } = rowSchema.parse(Object.fromEntries(formData));
    const db = await getDb();
    const message = await db.transaction(async (tx) => {
      const [product] = await tx
        .select()
        .from(s.products)
        .where(eq(s.products.id, id))
        .for("update");
      if (!product) throw new UserError("This product no longer exists.");
      const log = (action: string, summary: string) =>
        audit(tx, {
          actor: actorOf(session),
          action,
          entityType: "product",
          entityId: product.id,
          summary,
        });
      const set = (values: Partial<typeof s.products.$inferInsert>) =>
        tx.update(s.products).set(values).where(eq(s.products.id, product.id));

      switch (op) {
        case "publish": {
          if (product.status === "archived") {
            throw new UserError("Restore this product before publishing it.");
          }
          const active = await tx
            .select({ id: s.productVariants.id })
            .from(s.productVariants)
            .where(
              and(
                eq(s.productVariants.productId, product.id),
                eq(s.productVariants.available, true),
              ),
            )
            .limit(1);
          if (!active.length) {
            throw new UserError("Add at least one active size with a price before publishing.");
          }
          await set({ status: "published" });
          await log("product.published", `Published “${product.name}”`);
          return `“${product.name}” is now live in the shop.`;
        }
        case "unpublish":
          await set({ status: "draft" });
          await log("product.unpublished", `Unpublished “${product.name}”`);
          return `“${product.name}” is now a draft and hidden from the shop.`;
        case "feature":
          if (product.status !== "published") {
            throw new UserError("Only published products can be featured.");
          }
          await set({ featured: true });
          await log("product.featured", `Featured “${product.name}”`);
          return `“${product.name}” is now featured.`;
        case "unfeature":
          await set({ featured: false });
          await log("product.unfeatured", `Stopped featuring “${product.name}”`);
          return `“${product.name}” is no longer featured.`;
        case "disable":
          await set({ available: false });
          await log("product.disabled", `Temporarily disabled “${product.name}”`);
          return `“${product.name}” is temporarily unavailable to order.`;
        case "enable":
          await set({ available: true });
          await log("product.enabled", `Re-enabled “${product.name}”`);
          return `“${product.name}” can be ordered again.`;
        case "archive":
          await set({ status: "archived", featured: false });
          await log("product.archived", `Archived “${product.name}”`);
          return `“${product.name}” has been archived. Past orders keep their details.`;
        case "restore":
          await set({ status: "draft" });
          await log("product.restored", `Restored “${product.name}” as a draft`);
          return `“${product.name}” has been restored as a draft.`;
        case "duplicate": {
          const slug = await uniqueSlug(tx, `${product.slug}-copy`.slice(0, 80));
          const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...copyable } = product;
          const [copy] = await tx
            .insert(s.products)
            .values({
              ...copyable,
              slug,
              sku: await uniqueSku(tx, slug),
              name: `${product.name} (copy)`.slice(0, 120),
              status: "draft",
              featured: false,
              popularity: 0,
            })
            .returning({ id: s.products.id });
          if (!copy) throw new Error("Product insert returned no row.");
          const [variants, images, occasions, flowers, extras] = await Promise.all([
            tx.select().from(s.productVariants).where(eq(s.productVariants.productId, product.id)),
            tx.select().from(s.productImages).where(eq(s.productImages.productId, product.id)),
            tx
              .select()
              .from(s.productOccasions)
              .where(eq(s.productOccasions.productId, product.id)),
            tx.select().from(s.productFlowers).where(eq(s.productFlowers.productId, product.id)),
            tx.select().from(s.productExtras).where(eq(s.productExtras.productId, product.id)),
          ]);
          if (variants.length) {
            await tx
              .insert(s.productVariants)
              .values(variants.map(({ id: _v, ...v }) => ({ ...v, productId: copy.id })));
          }
          if (images.length) {
            await tx
              .insert(s.productImages)
              .values(images.map(({ id: _i, ...im }) => ({ ...im, productId: copy.id })));
          }
          if (occasions.length) {
            await tx
              .insert(s.productOccasions)
              .values(occasions.map((o) => ({ productId: copy.id, occasionId: o.occasionId })));
          }
          if (flowers.length) {
            await tx
              .insert(s.productFlowers)
              .values(flowers.map((f) => ({ productId: copy.id, flowerId: f.flowerId })));
          }
          if (extras.length) {
            await tx
              .insert(s.productExtras)
              .values(extras.map((e) => ({ productId: copy.id, extraId: e.extraId })));
          }
          await audit(tx, {
            actor: actorOf(session),
            action: "product.duplicated",
            entityType: "product",
            entityId: copy.id,
            summary: `Duplicated “${product.name}” as a draft`,
            meta: { sourceId: product.id, slug },
          });
          out.duplicateId = copy.id;
          return "Draft copy created.";
        }
      }
    });
    refresh("/admin/products", `/admin/products/${id}`);
    return message;
  });
  if (result.ok && out.duplicateId) redirect(`/admin/products/${out.duplicateId}?created=1`);
  return result;
}

/* ───────────────────────── categories ───────────────────────── */

const categorySchema = z.object({
  id: z.string().max(80).optional(),
  name: nameField,
  slug: slugField,
  description: z.string().trim().max(400, "The description is too long."),
  depositPercent: z.preprocess(
    blankToNull,
    wholeNumber("Minimum payment percentage", 1, 100).nullable(),
  ),
  sortOrder: sortField,
  active: flag,
});

export async function saveCategoryAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return guarded("catalogue.manage", async (session) => {
    const input = categorySchema.parse(Object.fromEntries(formData));
    const slug = input.slug || slugify(input.name);
    const db = await getDb();
    await db.transaction(async (tx) => {
      await assertSlugFree(tx, s.categories, slug, input.id ?? null);
      const values = {
        name: input.name,
        slug,
        description: input.description,
        depositPercent: input.depositPercent,
        sortOrder: input.sortOrder,
        active: input.active,
      };
      let id = input.id ?? null;
      if (id) {
        const rows = await tx
          .update(s.categories)
          .set(values)
          .where(eq(s.categories.id, id))
          .returning({ id: s.categories.id });
        if (!rows.length) throw new UserError("This category no longer exists.");
      } else {
        const [row] = await tx
          .insert(s.categories)
          .values(values)
          .returning({ id: s.categories.id });
        id = row?.id ?? null;
      }
      await audit(tx, {
        actor: actorOf(session),
        action: input.id ? "category.updated" : "category.created",
        entityType: "category",
        entityId: id,
        summary: `${input.id ? "Updated" : "Added"} category “${input.name}”`,
        meta: { slug, active: input.active, depositPercent: input.depositPercent },
      });
    });
    refresh("/admin/categories", "/admin/products");
    return input.id ? "Category saved." : `Category “${input.name}” added.`;
  });
}

/* ───────────────────────── occasions ───────────────────────── */

const occasionSchema = z.object({
  id: z.string().max(80).optional(),
  name: nameField,
  slug: slugField,
  description: z.string().trim().max(400, "The description is too long."),
  image: z.string().max(200),
  isIllustrative: flag,
  sortOrder: sortField,
  active: flag,
});

const OCCASION_IMAGE_FOLDERS = ["occasions", "products"];

export async function saveOccasionAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return guarded("catalogue.manage", async (session) => {
    const input = occasionSchema.parse(Object.fromEntries(formData));
    const slug = input.slug || slugify(input.name);
    const db = await getDb();
    await db.transaction(async (tx) => {
      await assertSlugFree(tx, s.occasions, slug, input.id ?? null);
      const [existing] = input.id
        ? await tx.select().from(s.occasions).where(eq(s.occasions.id, input.id)).limit(1)
        : [];
      if (input.id && !existing) throw new UserError("This occasion no longer exists.");
      const image = await checkedImage(
        input.image,
        OCCASION_IMAGE_FOLDERS,
        existing?.image ?? null,
      );
      const values = {
        name: input.name,
        slug,
        description: input.description,
        image,
        isIllustrative: input.isIllustrative || isIndexedIllustrative(image),
        sortOrder: input.sortOrder,
        active: input.active,
      };
      let id = existing?.id ?? null;
      if (existing) {
        await tx.update(s.occasions).set(values).where(eq(s.occasions.id, existing.id));
      } else {
        const [row] = await tx.insert(s.occasions).values(values).returning({ id: s.occasions.id });
        id = row?.id ?? null;
      }
      await audit(tx, {
        actor: actorOf(session),
        action: existing ? "occasion.updated" : "occasion.created",
        entityType: "occasion",
        entityId: id,
        summary: `${existing ? "Updated" : "Added"} occasion “${input.name}”`,
        meta: { slug, active: input.active },
      });
    });
    refresh("/admin/occasions", "/admin/products");
    return input.id ? "Occasion saved." : `Occasion “${input.name}” added.`;
  });
}

/* ───────────────────────── flowers ───────────────────────── */

const flowerSchema = z.object({
  id: z.string().max(80).optional(),
  name: nameField,
  slug: slugField,
  summary: z.string().trim().max(240, "Keep the summary under 240 characters."),
  description: z.string().trim().max(4000, "The description is too long."),
  meanings: z.string().max(2000),
  care: z.string().max(2000),
  colours: z.string().max(300),
  suitableOccasions: z.string().max(400),
  image: z.string().max(200),
  isIllustrative: flag,
  builderEnabled: flag,
  pricePerStem: z.string().max(20),
  stemPriceList: z.string().max(2000).default(""),
  maxStems: wholeNumber("Most stems per bouquet", 1, 200),
  published: flag,
  sortOrder: sortField,
});

const FLOWER_IMAGE_FOLDERS = ["flowers", "products"];
const HEX = /^#[0-9a-fA-F]{6}$/;

export async function saveFlowerAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return guarded("catalogue.manage", async (session) => {
    const input = flowerSchema.parse(Object.fromEntries(formData));
    const slug = input.slug || slugify(input.name);
    const pricePerStem = money(input.pricePerStem || "0", "Price per stem");
    const priceList = parseStemPriceList(input.stemPriceList);
    if (!priceList.ok) throw new UserError(priceList.error);

    /* Builder colours arrive as parallel lists; a blank name removes the row. */
    const bvNames = formData.getAll("bvName").map(String);
    const bvSlugs = formData.getAll("bvSlug").map(String);
    const bvHex = formData.getAll("bvHex").map(String);
    const bvSku = formData.getAll("bvSku").map(String);
    const builderVariants: {
      slug: string;
      name: string;
      hex: string;
      inventorySku: string | null;
    }[] = [];
    bvNames.slice(0, 20).forEach((raw, i) => {
      const name = raw.trim().slice(0, 40);
      if (!name) return;
      const hex = bvHex[i] ?? "";
      if (!HEX.test(hex)) throw new UserError(`Choose a colour swatch for “${name}”.`);
      // Existing colours keep their slug so saved baskets still match.
      const variantSlug = bvSlugs[i] && SLUG_PATTERN.test(bvSlugs[i]) ? bvSlugs[i] : slugify(name);
      if (!variantSlug) throw new UserError(`“${name}” is not a usable colour name.`);
      if (builderVariants.some((v) => v.slug === variantSlug)) {
        throw new UserError(`The colour “${name}” is listed twice.`);
      }
      builderVariants.push({ slug: variantSlug, name, hex, inventorySku: bvSku[i] || null });
    });
    if (input.builderEnabled && (pricePerStem <= 0 || builderVariants.length === 0)) {
      throw new UserError(
        "To offer this flower in the bouquet builder, set a price per stem and at least one colour.",
      );
    }

    const db = await getDb();
    await db.transaction(async (tx) => {
      await assertSlugFree(tx, s.flowers, slug, input.id ?? null);
      const [existing] = input.id
        ? await tx.select().from(s.flowers).where(eq(s.flowers.id, input.id)).limit(1)
        : [];
      if (input.id && !existing) throw new UserError("This flower no longer exists.");
      for (const v of builderVariants) await assertSku(tx, v.inventorySku);
      const image = await checkedImage(input.image, FLOWER_IMAGE_FOLDERS, existing?.image ?? null);
      const values = {
        name: input.name,
        slug,
        summary: input.summary,
        description: input.description,
        meanings: lines(input.meanings, 12),
        care: lines(input.care, 12),
        colours: list(input.colours, 12),
        suitableOccasions: list(input.suitableOccasions, 20),
        image,
        // No photograph, or an AI-generated one, is never shown as verified stock.
        isIllustrative: input.isIllustrative || image === "" || isIndexedIllustrative(image),
        builderEnabled: input.builderEnabled,
        builderVariants,
        pricePerStem,
        stemPriceTiers: priceList.tiers,
        maxStems: input.maxStems,
        published: input.published,
        sortOrder: input.sortOrder,
      };
      let id = existing?.id ?? null;
      if (existing) {
        await tx.update(s.flowers).set(values).where(eq(s.flowers.id, existing.id));
      } else {
        const [row] = await tx.insert(s.flowers).values(values).returning({ id: s.flowers.id });
        id = row?.id ?? null;
      }
      await audit(tx, {
        actor: actorOf(session),
        action: existing ? "flower.updated" : "flower.created",
        entityType: "flower",
        entityId: id,
        summary: `${existing ? "Updated" : "Added"} flower “${input.name}”`,
        meta: {
          slug,
          published: input.published,
          builderEnabled: input.builderEnabled,
          pricePerStem: formatMoney(pricePerStem),
          priceListLines: priceList.tiers.length,
        },
      });
    });
    refresh("/admin/flowers", "/admin/products");
    return input.id ? "Flower saved." : `Flower “${input.name}” added.`;
  });
}

/* ───────────────────────── extras ───────────────────────── */

const extraSchema = z.object({
  id: z.string().max(80).optional(),
  name: nameField,
  slug: slugField,
  description: z.string().trim().max(400, "The description is too long."),
  image: z.string().max(200),
  isIllustrative: flag,
  price: z.string().max(20),
  maxQuantity: wholeNumber("Most per order", 1, 50),
  kind: z.enum(["gift", "card", "service"], { error: "Choose what kind of extra this is." }),
  inventorySku: z.string().max(60),
  available: flag,
  enabled: flag,
  featured: flag,
  sortOrder: sortField,
});

const EXTRA_IMAGE_FOLDERS = ["extras", "products"];

export async function saveExtraAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return guarded("catalogue.manage", async (session) => {
    const input = extraSchema.parse(Object.fromEntries(formData));
    const slug = input.slug || slugify(input.name);
    const price = money(input.price || "0", "Price");
    const db = await getDb();
    await db.transaction(async (tx) => {
      await assertSlugFree(tx, s.extras, slug, input.id ?? null);
      const [existing] = input.id
        ? await tx.select().from(s.extras).where(eq(s.extras.id, input.id)).limit(1)
        : [];
      if (input.id && !existing) throw new UserError("This extra no longer exists.");
      await assertSku(tx, input.inventorySku || null);
      const image = await checkedImage(input.image, EXTRA_IMAGE_FOLDERS, existing?.image ?? null);
      const values = {
        name: input.name,
        slug,
        description: input.description,
        image,
        isIllustrative: input.isIllustrative || image === "" || isIndexedIllustrative(image),
        price,
        maxQuantity: input.maxQuantity,
        kind: input.kind,
        inventorySku: input.inventorySku || null,
        available: input.available,
        enabled: input.enabled,
        featured: input.featured,
        sortOrder: input.sortOrder,
      };
      let id = existing?.id ?? null;
      if (existing) {
        await tx.update(s.extras).set(values).where(eq(s.extras.id, existing.id));
      } else {
        const [row] = await tx.insert(s.extras).values(values).returning({ id: s.extras.id });
        id = row?.id ?? null;
      }
      await audit(tx, {
        actor: actorOf(session),
        action: existing ? "extra.updated" : "extra.created",
        entityType: "extra",
        entityId: id,
        summary: `${existing ? "Updated" : "Added"} extra “${input.name}”`,
        meta: { slug, price: formatMoney(price), enabled: input.enabled },
      });
    });
    refresh("/admin/extras");
    return input.id ? "Extra saved." : `Extra “${input.name}” added.`;
  });
}

/* ───────────────────────── removing unused rows ───────────────────────── */

const removeSchema = z.object({
  type: z.enum(["category", "occasion", "flower", "extra"]),
  id: z.string().min(1).max(80),
  confirm: flag,
});

/**
 * Removes a category, occasion, flower or extra that nothing refers to.
 * Anything in use must be switched off instead, so products keep their links.
 */
export async function removeCatalogueRowAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return guarded("catalogue.manage", async (session) => {
    const { type, id, confirm } = removeSchema.parse(Object.fromEntries(formData));
    if (!confirm) throw new UserError("Tick the box to confirm. Removing cannot be undone.");
    const db = await getDb();
    const name = await db.transaction(async (tx) => {
      const inUse = (n: number, noun: string) => {
        if (n > 0) {
          throw new UserError(
            `${n} ${n === 1 ? "product uses" : "products use"} this ${noun}. Switch it off instead of removing it.`,
          );
        }
      };
      const count = sql<number>`count(*)::int`;
      let removedName: string | undefined;
      if (type === "category") {
        const [u] = await tx
          .select({ n: count })
          .from(s.products)
          .where(eq(s.products.categoryId, id));
        inUse(u?.n ?? 0, "category");
        const [row] = await tx
          .delete(s.categories)
          .where(eq(s.categories.id, id))
          .returning({ name: s.categories.name });
        removedName = row?.name;
      } else if (type === "occasion") {
        const [u] = await tx
          .select({ n: count })
          .from(s.productOccasions)
          .where(eq(s.productOccasions.occasionId, id));
        inUse(u?.n ?? 0, "occasion");
        const [row] = await tx
          .delete(s.occasions)
          .where(eq(s.occasions.id, id))
          .returning({ name: s.occasions.name });
        removedName = row?.name;
      } else if (type === "flower") {
        const [u] = await tx
          .select({ n: count })
          .from(s.productFlowers)
          .where(eq(s.productFlowers.flowerId, id));
        inUse(u?.n ?? 0, "flower");
        const [row] = await tx
          .delete(s.flowers)
          .where(eq(s.flowers.id, id))
          .returning({ name: s.flowers.name });
        removedName = row?.name;
      } else {
        const [u] = await tx
          .select({ n: count })
          .from(s.productExtras)
          .where(eq(s.productExtras.extraId, id));
        inUse(u?.n ?? 0, "extra");
        const [row] = await tx
          .delete(s.extras)
          .where(eq(s.extras.id, id))
          .returning({ name: s.extras.name });
        removedName = row?.name;
      }
      if (!removedName) throw new UserError("This entry no longer exists.");
      await audit(tx, {
        actor: actorOf(session),
        action: `${type}.removed`,
        entityType: type,
        entityId: id,
        summary: `Removed unused ${type} “${removedName}”`,
      });
      return removedName;
    });
    refresh("/admin/categories", "/admin/occasions", "/admin/flowers", "/admin/extras");
    return `“${name}” removed.`;
  });
}

/* ───────────────────────── inventory ───────────────────────── */

const adjustSchema = z.object({
  itemId: z.string({ error: "Choose a stock item." }).min(1, "Choose a stock item.").max(80),
  delta: z.coerce
    .number({ error: "Enter the change as a whole number, for example 24 or -6." })
    .int("Enter the change as a whole number, for example 24 or -6.")
    .min(-100000, "That change is too large.")
    .max(100000, "That change is too large."),
  reason: z.enum(["restock", "spoilage", "correction", "other"], {
    error: "Choose a reason for the change.",
  }),
  note: z.string().trim().max(300, "Keep the note under 300 characters."),
});

const REASON_LABEL = {
  restock: "Restock",
  spoilage: "Spoilage",
  correction: "Stock count correction",
  other: "Other",
} as const;

export async function adjustStockAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return guarded("inventory.manage", async (session) => {
    const input = adjustSchema.parse(Object.fromEntries(formData));
    if (input.delta === 0) throw new UserError("Enter a change other than zero.");
    if (input.reason === "restock" && input.delta < 0) {
      throw new UserError("A restock adds stock. Enter a positive number.");
    }
    if (input.reason === "spoilage" && input.delta > 0) {
      throw new UserError("Spoilage removes stock. Enter a negative number, for example -6.");
    }
    if (input.reason === "other" && !input.note) {
      throw new UserError("Add a short note explaining the change.");
    }
    const delta = input.delta;
    const db = await getDb();
    const message = await db.transaction(async (tx) => {
      /*
       * One guarded UPDATE: stock already held for unpaid orders or allocated
       * to paid ones can never be adjusted away, even with concurrent checkouts.
       */
      const [updated] = await tx
        .update(s.inventoryItems)
        .set({ onHand: sql`${s.inventoryItems.onHand} + ${delta}` })
        .where(
          and(
            eq(s.inventoryItems.id, input.itemId),
            sql`${s.inventoryItems.onHand} + ${delta} >= ${s.inventoryItems.reserved} + ${s.inventoryItems.committed}`,
          ),
        )
        .returning();
      if (!updated) {
        const [item] = await tx
          .select()
          .from(s.inventoryItems)
          .where(eq(s.inventoryItems.id, input.itemId))
          .limit(1);
        if (!item) throw new UserError("This stock item no longer exists.");
        const removable = Math.max(item.onHand - item.reserved - item.committed, 0);
        throw new UserError(
          `Only ${removable} ${item.unit} of ${item.name} can be removed: ${item.reserved} held for orders awaiting payment and ${item.committed} allocated to paid orders must stay on hand.`,
        );
      }
      const note = input.note
        ? `${REASON_LABEL[input.reason]}: ${input.note}`
        : REASON_LABEL[input.reason];
      await tx.insert(s.inventoryMovements).values({
        itemId: updated.id,
        delta,
        kind:
          input.reason === "restock"
            ? "restock"
            : input.reason === "spoilage"
              ? "spoilage"
              : "adjustment",
        note,
        actorName: session.name,
      });
      await audit(tx, {
        actor: actorOf(session),
        action: "inventory.adjusted",
        entityType: "inventory_item",
        entityId: updated.id,
        summary: `${updated.name}: ${delta > 0 ? "+" : "−"}${Math.abs(delta)} ${updated.unit} (${REASON_LABEL[input.reason].toLowerCase()})`,
        meta: { sku: updated.sku, delta, reason: input.reason, onHandAfter: updated.onHand },
      });
      return `${updated.name}: now ${updated.onHand} ${updated.unit} on hand.`;
    });
    refresh("/admin/inventory", "/admin/products");
    return message;
  });
}

const itemSchema = z.object({
  id: z.string().max(80).optional(),
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .max(30, "The stock code is too long.")
    .refine((v) => v === "" || /^[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(v), {
      message: "The stock code may only use letters, numbers and hyphens.",
    })
    .default(""),
  name: nameField,
  kind: z.enum(["flower", "wrap", "ribbon", "extra", "other"], {
    error: "Choose what kind of item this is.",
  }),
  unit: z
    .string()
    .trim()
    .min(1, "Enter a unit, for example stems.")
    .max(20, "The unit is too long."),
  lowStockThreshold: wholeNumber("Low-stock threshold", 0, 100000),
  tracked: flag,
  available: flag,
});

/** Create a stock item, or edit its threshold, unit, counting mode and availability. */
export async function saveInventoryItemAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return guarded("inventory.manage", async (session) => {
    const input = itemSchema.parse(Object.fromEntries(formData));
    const db = await getDb();
    await db.transaction(async (tx) => {
      const settings = {
        name: input.name,
        kind: input.kind,
        unit: input.unit,
        lowStockThreshold: input.lowStockThreshold,
        available: input.available,
      };
      if (!input.id) {
        const sku = input.sku || slugify(input.name).toUpperCase().slice(0, 30);
        if (!sku) throw new UserError("Enter a stock code.");
        const [taken] = await tx
          .select({ id: s.inventoryItems.id })
          .from(s.inventoryItems)
          .where(eq(s.inventoryItems.sku, sku))
          .limit(1);
        if (taken) throw new UserError(`The stock code “${sku}” is already in use.`);
        const [row] = await tx
          .insert(s.inventoryItems)
          .values({ ...settings, sku, tracked: input.tracked })
          .returning({ id: s.inventoryItems.id });
        await audit(tx, {
          actor: actorOf(session),
          action: "inventory.item_created",
          entityType: "inventory_item",
          entityId: row?.id ?? null,
          summary: `Added stock item “${input.name}”`,
          meta: { sku, tracked: input.tracked },
        });
        return;
      }
      /*
       * Turning counting back on is only allowed when the count on hand already
       * covers what is held and allocated (the database CHECK is the backstop).
       */
      const [updated] = await tx
        .update(s.inventoryItems)
        .set({ ...settings, tracked: input.tracked })
        .where(
          and(
            eq(s.inventoryItems.id, input.id),
            input.tracked
              ? sql`${s.inventoryItems.onHand} >= ${s.inventoryItems.reserved} + ${s.inventoryItems.committed}`
              : undefined,
          ),
        )
        .returning();
      if (!updated) {
        const [item] = await tx
          .select()
          .from(s.inventoryItems)
          .where(eq(s.inventoryItems.id, input.id))
          .limit(1);
        if (!item) throw new UserError("This stock item no longer exists.");
        throw new UserError(
          `${item.name} cannot be counted yet: ${item.reserved + item.committed} ${item.unit} are held or allocated but only ${item.onHand} are recorded on hand. Add a restock first.`,
        );
      }
      await audit(tx, {
        actor: actorOf(session),
        action: "inventory.item_updated",
        entityType: "inventory_item",
        entityId: updated.id,
        summary: `Updated stock settings for “${updated.name}”`,
        meta: {
          sku: updated.sku,
          lowStockThreshold: updated.lowStockThreshold,
          tracked: updated.tracked,
          available: updated.available,
        },
      });
    });
    refresh("/admin/inventory", "/admin/products");
    return input.id ? "Stock item saved." : `Stock item “${input.name}” added.`;
  });
}

const modeSchema = z.object({ mode: z.enum(["tracked", "availability"]) });

/**
 * Shop-wide stock mode. "availability" stops counting every item (staff simply
 * switch items on or off); "tracked" resumes counting wherever the recorded
 * quantities allow it.
 */
export async function setInventoryModeAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return guarded("inventory.manage", async (session) => {
    const { mode } = modeSchema.parse(Object.fromEntries(formData));
    const db = await getDb();
    const message = await db.transaction(async (tx) => {
      await saveSetting("inventory", { mode }, tx);
      let skipped = 0;
      if (mode === "availability") {
        await tx.update(s.inventoryItems).set({ tracked: false });
      } else {
        await tx
          .update(s.inventoryItems)
          .set({ tracked: true })
          .where(
            sql`${s.inventoryItems.onHand} >= ${s.inventoryItems.reserved} + ${s.inventoryItems.committed}`,
          );
        const [left] = await tx
          .select({ n: sql<number>`count(*)::int` })
          .from(s.inventoryItems)
          .where(eq(s.inventoryItems.tracked, false));
        skipped = left?.n ?? 0;
      }
      await audit(tx, {
        actor: actorOf(session),
        action: "inventory.mode_changed",
        entityType: "settings",
        entityId: "inventory",
        summary:
          mode === "tracked"
            ? "Stock mode set to counted quantities"
            : "Stock mode set to availability only",
        meta: { mode, skipped },
      });
      if (mode === "availability") {
        return "Availability-only mode is on. Quantities are no longer enforced; switch items on or off as needed.";
      }
      return skipped
        ? `Counting is on. ${skipped} ${skipped === 1 ? "item needs" : "items need"} a restock before it can be counted.`
        : "Counting is on for every item.";
    });
    refresh("/admin/inventory", "/admin/products");
    return message;
  });
}
