import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { isDemoDatabase } from "@/db/seeds";
import { readPrivateImage, savePrivateImage, storePrivateImage } from "@/lib/uploads";
import { installTestDatabase } from "./helpers/db";

const { db } = installTestDatabase();

async function photo(): Promise<File> {
  const png = await sharp({
    create: { width: 40, height: 30, channels: 3, background: { r: 120, g: 15, b: 43 } },
  })
    .png()
    .toBuffer();
  return new File([new Uint8Array(png)], "bouquet.png", { type: "image/png" });
}

describe("private images", () => {
  it("re-encodes an upload to WebP and reads it back from the database", async () => {
    const key = await savePrivateImage(await photo(), "requests");
    expect(key).toMatch(/^requests\/[0-9a-f-]{36}\.webp$/);
    const bytes = await readPrivateImage(key);
    expect(bytes?.subarray(8, 12).toString("ascii")).toBe("WEBP");
  });

  it("stores inside a transaction", async () => {
    const webp = Buffer.from("RIFF0000WEBPVP8 ");
    const key = await db().transaction((tx) => storePrivateImage(tx, "completed", webp));
    expect((await readPrivateImage(key))?.equals(webp)).toBe(true);
  });

  it("refuses keys that are not image keys", async () => {
    expect(await readPrivateImage("../../etc/passwd")).toBeNull();
    expect(await readPrivateImage("requests/00000000-0000-0000-0000-000000000000.webp")).toBeNull();
  });

  it("marks the seeded database as demonstration data", async () => {
    expect(await isDemoDatabase(db())).toBe(true);
  });
});
