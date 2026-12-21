import sharp from "sharp";
import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it, vi } from "vitest";
import { schema as s } from "@/db/client";
import { removeTributeAction, saveTributeAction } from "@/features/tributes/actions";
import {
  findPublishedTribute,
  listPublishedTributes,
  readTributePhoto,
} from "@/features/tributes/service";
import { installTestDatabase } from "./helpers/db";
import { form, signInAs, signOut } from "./helpers/session";

vi.mock("next/headers", async () => (await import("./helpers/session")).headersMock);
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));

const { db } = installTestDatabase();
afterEach(() => signOut());

const photo = async (name = "spray.jpg") =>
  new File(
    [
      new Uint8Array(
        await sharp({
          create: { width: 300, height: 400, channels: 3, background: { r: 250, g: 250, b: 245 } },
        })
          .jpeg()
          .toBuffer(),
      ),
    ],
    name,
    { type: "image/jpeg" },
  );

const withFile = (fields: Record<string, string>, file?: File, extra: [string, string][] = []) => {
  const fd = form(fields);
  if (file) fd.set("newPhoto", file);
  for (const [k, v] of extra) fd.append(k, v);
  return fd;
};

const base = {
  name: "Standing wreath",
  slug: "",
  description: "A round wreath on a stand.",
  flowers: "White roses and fern.",
  sortOrder: "1",
  published: "on",
};

describe("funeral tributes", () => {
  it("shows the seeded casket spray with Mel's two photographs", async () => {
    const [spray] = await listPublishedTributes(db());
    expect(spray).toMatchObject({ slug: "white-casket-spray", name: "White casket spray" });
    expect(spray?.images.map((i) => i.url)).toEqual([
      "/images/tributes/casket-spray-1.webp",
      "/images/tributes/casket-spray-2.webp",
    ]);
  });

  it("only lets catalogue managers change them", async () => {
    await signInAs("user_staff");
    const res = await saveTributeAction(
      null,
      withFile(base, await photo(), [["newPhotoAlt", "A wreath"]]),
    );
    expect(res?.ok).toBe(false);
    expect((await listPublishedTributes(db())).map((t) => t.slug)).toEqual(["white-casket-spray"]);
  });

  it("adds a tribute with an uploaded photograph, re-encoded to WebP", async () => {
    await signInAs("user_owner");
    const res = await saveTributeAction(
      null,
      withFile({ ...base, newPhotoAlt: "A white wreath on a stand" }, await photo()),
    );
    expect(res).toEqual({ ok: true, message: "Tribute “Standing wreath” added." });
    const wreath = await findPublishedTribute("standing-wreath");
    expect(wreath?.images).toHaveLength(1);
    expect(wreath?.images[0]?.url).toMatch(/^\/tributes\/photo\//);
    const bytes = await readTributePhoto(wreath!.images[0]!.id);
    expect((await sharp(bytes!).metadata()).format).toBe("webp");
    const [entry] = await db()
      .select()
      .from(s.auditLogs)
      .where(eq(s.auditLogs.action, "tribute.created"));
    expect(entry?.entityId).toBe(wreath?.id);
  });

  it("refuses a photograph without a description, a file that is not an image, and showing one with no photographs", async () => {
    await signInAs("user_owner");
    expect(
      await saveTributeAction(null, withFile({ ...base, name: "No alt" }, await photo())),
    ).toMatchObject({ ok: false, message: expect.stringContaining("Describe the new photograph") });
    const fake = new File([new TextEncoder().encode("<svg/>")], "x.jpg", { type: "image/jpeg" });
    expect(
      await saveTributeAction(null, withFile({ ...base, name: "Bad", newPhotoAlt: "x" }, fake)),
    ).toMatchObject({ ok: false, message: expect.stringContaining("JPEG, PNG or WebP") });
    expect(await saveTributeAction(null, withFile({ ...base, name: "Empty" }))).toMatchObject({
      ok: false,
      message: expect.stringContaining("Add a photograph"),
    });
  });

  it("edits descriptions, reorders by removal, hides and removes", async () => {
    await signInAs("user_owner");
    const spray = (await findPublishedTribute("white-casket-spray"))!;
    const [first, second] = spray.images;
    const res = await saveTributeAction(
      null,
      withFile(
        {
          id: spray.id,
          name: "White casket spray",
          slug: "white-casket-spray",
          description: spray.description,
          flowers: spray.flowers,
          sortOrder: "0",
          published: "",
        },
        undefined,
        [
          ["photoId", first!.id],
          ["photoAlt", "Seen from above"],
          ["photoId", second!.id],
          ["photoAlt", "Seen from the side"],
          ["photoRemove", first!.id],
        ],
      ),
    );
    expect(res).toEqual({ ok: true, message: "Tribute saved." });
    expect(await findPublishedTribute("white-casket-spray")).toBeNull();
    const images = await db()
      .select()
      .from(s.tributeImages)
      .where(eq(s.tributeImages.tributeId, spray.id));
    expect(images.map((i) => [i.alt, i.sortOrder])).toEqual([["Seen from the side", 0]]);

    expect(await removeTributeAction(null, form({ id: spray.id }))).toMatchObject({ ok: false });
    expect(await removeTributeAction(null, form({ id: spray.id, confirm: "on" }))).toEqual({
      ok: true,
      message: "Tribute removed.",
    });
    expect(
      await db().select().from(s.tributeImages).where(eq(s.tributeImages.tributeId, spray.id)),
    ).toEqual([]);
  });

  it("never serves a photograph for a malformed id", async () => {
    expect(await readTributePhoto("../etc/passwd")).toBeNull();
  });
});
