import "server-only";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import { getDb, schema as s, type DbOrTx } from "@/db/client";

/**
 * Private image storage for customer photos. Images are stored in the
 * database (never under `public/`) and only ever served through an authorised route. Uploads are
 * checked by content (not by file name), size-limited and re-encoded, which
 * also strips metadata such as location.
 *
 * Database storage suits the demo's volume; a live shop with many photos would
 * move them to private object storage (see docs/deployment/production-readiness.md).
 */
const KEY_PATTERN = /^(requests|completed)\/[0-9a-f-]{36}\.webp$/;
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export class UploadError extends Error {}

function sniff(buf: Buffer): boolean {
  const jpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const png = buf
    .subarray(0, 8)
    .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const webp =
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP";
  return jpeg || png || webp;
}

/**
 * Checks an uploaded photograph (size, and format from its own bytes) and re-encodes it to WebP,
 * which drops metadata such as location and anything that is not image data.
 */
export async function prepareUploadedImage(file: File): Promise<Buffer> {
  if (file.size === 0) throw new UploadError("The file is empty.");
  if (file.size > MAX_UPLOAD_BYTES)
    throw new UploadError("Please choose an image smaller than 5 MB.");
  const input = Buffer.from(await file.arrayBuffer());
  if (!sniff(input)) throw new UploadError("Please upload a JPEG, PNG or WebP photograph.");
  try {
    return await sharp(input, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
  } catch {
    throw new UploadError("We could not read that image. Please try another photograph.");
  }
}

export async function savePrivateImage(
  file: File,
  folder: "requests" | "completed",
): Promise<string> {
  return storePrivateImage(await getDb(), folder, await prepareUploadedImage(file));
}

/** Stores an already validated and re-encoded WebP image; returns its key. Pass `tx` inside a transaction. */
export async function storePrivateImage(
  db: DbOrTx,
  folder: "requests" | "completed",
  webp: Buffer,
): Promise<string> {
  const key = `${folder}/${randomUUID()}.webp`;
  await db.insert(s.privateImages).values({ key, bytes: webp });
  return key;
}

/** Reads a stored image by the key returned from `savePrivateImage`. Rejects anything that is not such a key. */
export async function readPrivateImage(key: string): Promise<Buffer | null> {
  if (!KEY_PATTERN.test(key)) return null;
  const db = await getDb();
  const [row] = await db
    .select({ bytes: s.privateImages.bytes })
    .from(s.privateImages)
    .where(eq(s.privateImages.key, key))
    .limit(1);
  return row?.bytes ?? null;
}

export function imageResponse(bytes: Buffer | null): Response {
  if (!bytes) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "image/webp",
      "Content-Length": String(bytes.byteLength),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
