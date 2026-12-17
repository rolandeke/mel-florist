import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

/**
 * Private image storage for customer reference photos. Files live outside
 * `public/` and are only ever served through an authorised route. Uploads are
 * checked by content (not by file name), size-limited and re-encoded, which
 * also strips metadata such as location.
 *
 * Demo/local storage only: a live deployment needs private object storage
 * (see docs/deployment/production-readiness.md).
 */
const ROOT = path.join(process.cwd(), ".data", "uploads");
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

export async function savePrivateImage(
  file: File,
  folder: "requests" | "completed",
): Promise<string> {
  if (file.size === 0) throw new UploadError("The file is empty.");
  if (file.size > MAX_UPLOAD_BYTES)
    throw new UploadError("Please choose an image smaller than 5 MB.");
  const input = Buffer.from(await file.arrayBuffer());
  if (!sniff(input)) throw new UploadError("Please upload a JPEG, PNG or WebP photograph.");
  let output: Buffer;
  try {
    output = await sharp(input, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
  } catch {
    throw new UploadError("We could not read that image. Please try another photograph.");
  }
  const name = `${randomUUID()}.webp`;
  await mkdir(path.join(ROOT, folder), { recursive: true });
  await writeFile(path.join(ROOT, folder, name), output);
  return `${folder}/${name}`;
}

/** Reads a stored image by the key returned from `savePrivateImage`. Rejects anything that is not such a key. */
export async function readPrivateImage(key: string): Promise<Buffer | null> {
  if (!/^(requests|completed)\/[0-9a-f-]{36}\.webp$/.test(key)) return null;
  try {
    return await readFile(path.join(ROOT, key));
  } catch {
    return null;
  }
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
