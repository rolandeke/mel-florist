import "server-only";
import { asc, eq, inArray } from "drizzle-orm";
import { getDb, schema as s, type DbOrTx } from "@/db/client";

export interface TributeView {
  id: string;
  slug: string;
  name: string;
  description: string;
  flowers: string;
  published: boolean;
  sortOrder: number;
  images: { id: string; url: string; alt: string; uploaded: boolean }[];
}

const SAFE_ID = /^[0-9A-Za-z_-]{1,64}$/;

/** Where a tribute photograph is served: its prepared file, or the uploaded copy. */
export const tributePhotoUrl = (im: { id: string; url: string | null }): string =>
  im.url ?? `/tributes/photo/${im.id}`;

async function load(db: DbOrTx, onlyPublished: boolean): Promise<TributeView[]> {
  const rows = await db
    .select()
    .from(s.tributes)
    .where(onlyPublished ? eq(s.tributes.published, true) : undefined)
    .orderBy(asc(s.tributes.sortOrder), asc(s.tributes.name));
  if (rows.length === 0) return [];
  const images = await db
    .select({
      id: s.tributeImages.id,
      tributeId: s.tributeImages.tributeId,
      url: s.tributeImages.url,
      alt: s.tributeImages.alt,
    })
    .from(s.tributeImages)
    .where(
      inArray(
        s.tributeImages.tributeId,
        rows.map((r) => r.id),
      ),
    )
    .orderBy(asc(s.tributeImages.sortOrder), asc(s.tributeImages.createdAt));
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    description: r.description,
    flowers: r.flowers,
    published: r.published,
    sortOrder: r.sortOrder,
    images: images
      .filter((im) => im.tributeId === r.id)
      .map((im) => ({ id: im.id, url: tributePhotoUrl(im), alt: im.alt, uploaded: !im.url })),
  }));
}

/** Published tributes for the Sympathy page, each with its photographs in order. */
export async function listPublishedTributes(db?: DbOrTx): Promise<TributeView[]> {
  return load(db ?? (await getDb()), true);
}

/** Every tribute, published or hidden, for the dashboard. */
export async function listAllTributes(db?: DbOrTx): Promise<TributeView[]> {
  return load(db ?? (await getDb()), false);
}

export async function findPublishedTribute(slug: string | undefined): Promise<TributeView | null> {
  if (!slug || slug.length > 80) return null;
  return (await listPublishedTributes()).find((t) => t.slug === slug) ?? null;
}

/**
 * The bytes of an uploaded tribute photograph, or null. Photographs of hidden tributes are served too,
 * so the dashboard can preview them; they show the shop's own work, not customer data.
 */
export async function readTributePhoto(id: string): Promise<Buffer | null> {
  if (!SAFE_ID.test(id)) return null;
  const db = await getDb();
  const [row] = await db
    .select({ image: s.tributeImages.image })
    .from(s.tributeImages)
    .where(eq(s.tributeImages.id, id))
    .limit(1);
  return row?.image ?? null;
}
