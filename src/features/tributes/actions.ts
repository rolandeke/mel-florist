"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray, ne } from "drizzle-orm";
import { z } from "zod";
import { SLUG_PATTERN, slugify } from "@/components/admin/catalogue/shared";
import { getDb, schema as s } from "@/db/client";
import { guarded, UserError, type ActionState } from "@/features/admin/guard";
import { audit } from "@/features/orders/services/core";
import type { Session } from "@/lib/auth/session";
import { prepareUploadedImage, UploadError } from "@/lib/uploads";

const MAX_PHOTOS = 8;

const flag = z.preprocess((v) => v === true || v === "on" || v === "true", z.boolean());
const altField = z
  .string()
  .trim()
  .max(200, "Keep each photograph description under 200 characters.");

const tributeSchema = z.object({
  id: z.string().max(80).optional(),
  name: z
    .string({ error: "Enter a name." })
    .trim()
    .min(2, "Enter a name (at least 2 characters).")
    .max(120, "The name is too long."),
  slug: z
    .string()
    .trim()
    .max(80, "The web address name is too long.")
    .refine((v) => v === "" || SLUG_PATTERN.test(v), {
      message: "The web address name may only use lower-case letters, numbers and hyphens.",
    }),
  description: z.string().trim().max(1000, "The description is too long."),
  flowers: z.string().trim().max(300, "Keep the flowers line under 300 characters."),
  published: flag,
  sortOrder: z.coerce
    .number({ error: "Sort order must be a whole number." })
    .int("Sort order must be a whole number.")
    .min(0)
    .max(9999),
  newPhotoAlt: altField.default(""),
});

const actorOf = (session: Session) => ({
  userId: session.userId,
  name: session.name,
  role: session.role,
});

function refresh(): void {
  revalidatePath("/admin/tributes");
  revalidatePath("/occasions/[slug]", "page");
  revalidatePath("/custom-order");
}

/**
 * Adds or updates a funeral tribute: its words, whether it is shown, the descriptions and order of
 * its photographs, photographs ticked for removal, and at most one new photograph per save.
 */
export async function saveTributeAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return guarded("catalogue.manage", async (session) => {
    const fields = Object.fromEntries(
      [...formData.entries()].filter(([, v]) => typeof v === "string"),
    );
    const input = tributeSchema.parse(fields);
    const slug = input.slug || slugify(input.name);
    if (!slug || !SLUG_PATTERN.test(slug))
      throw new UserError("Enter a web address name using letters, numbers and hyphens.");

    // Existing photographs arrive as parallel lists.
    const photoIds = formData.getAll("photoId").map(String);
    const photoAlts = formData.getAll("photoAlt").map(String);
    const removeIds = new Set(formData.getAll("photoRemove").map(String));
    const kept = photoIds
      .map((id, i) => ({ id, alt: altField.parse(photoAlts[i] ?? "") }))
      .filter((p) => !removeIds.has(p.id));
    for (const p of kept)
      if (!p.alt) throw new UserError("Describe each photograph for people who cannot see it.");

    const file = formData.get("newPhoto");
    let upload: Buffer | null = null;
    if (file instanceof File && file.size > 0) {
      if (!input.newPhotoAlt)
        throw new UserError("Describe the new photograph for people who cannot see it.");
      try {
        upload = await prepareUploadedImage(file);
      } catch (err) {
        if (err instanceof UploadError) throw new UserError(err.message);
        throw err;
      }
    }
    if (kept.length + (upload ? 1 : 0) > MAX_PHOTOS)
      throw new UserError(`A tribute can have at most ${MAX_PHOTOS} photographs.`);
    if (input.published && kept.length + (upload ? 1 : 0) === 0)
      throw new UserError("Add a photograph before showing this tribute on the website.");

    const db = await getDb();
    await db.transaction(async (tx) => {
      const [clash] = await tx
        .select({ id: s.tributes.id })
        .from(s.tributes)
        .where(
          input.id
            ? and(eq(s.tributes.slug, slug), ne(s.tributes.id, input.id))
            : eq(s.tributes.slug, slug),
        )
        .limit(1);
      if (clash)
        throw new UserError(`The web address name “${slug}” is already in use. Choose another.`);

      const values = {
        name: input.name,
        slug,
        description: input.description,
        flowers: input.flowers,
        published: input.published,
        sortOrder: input.sortOrder,
        updatedAt: new Date(),
      };
      let tributeId: string;
      if (input.id) {
        const [row] = await tx
          .update(s.tributes)
          .set(values)
          .where(eq(s.tributes.id, input.id))
          .returning({ id: s.tributes.id });
        if (!row) throw new UserError("This tribute no longer exists.");
        tributeId = row.id;
      } else {
        const [row] = await tx.insert(s.tributes).values(values).returning({ id: s.tributes.id });
        tributeId = row!.id;
      }

      const current = await tx
        .select({ id: s.tributeImages.id })
        .from(s.tributeImages)
        .where(eq(s.tributeImages.tributeId, tributeId));
      const currentIds = new Set(current.map((r) => r.id));
      if (kept.some((p) => !currentIds.has(p.id)))
        throw new UserError(
          "The photographs changed while you were editing. Reload and try again.",
        );
      const keptIds = new Set(kept.map((p) => p.id));
      const removed = current.filter((r) => !keptIds.has(r.id)).map((r) => r.id);
      if (removed.length)
        await tx.delete(s.tributeImages).where(inArray(s.tributeImages.id, removed));
      for (const [n, p] of kept.entries())
        await tx
          .update(s.tributeImages)
          .set({ alt: p.alt, sortOrder: n })
          .where(eq(s.tributeImages.id, p.id));
      if (upload)
        await tx.insert(s.tributeImages).values({
          tributeId,
          image: upload,
          alt: input.newPhotoAlt,
          sortOrder: kept.length,
        });

      await audit(tx, {
        actor: actorOf(session),
        action: input.id ? "tribute.updated" : "tribute.created",
        entityType: "tribute",
        entityId: tributeId,
        summary: `${input.id ? "Updated" : "Added"} funeral tribute “${input.name}”`,
        meta: {
          slug,
          published: input.published,
          photosRemoved: removed.length,
          photoAdded: Boolean(upload),
        },
      });
    });
    refresh();
    return input.id ? "Tribute saved." : `Tribute “${input.name}” added.`;
  });
}

/** Removes a tribute and its photographs, after a ticked confirmation. */
export async function removeTributeAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return guarded("catalogue.manage", async (session) => {
    const { id, confirm } = z
      .object({ id: z.string().min(1).max(80), confirm: flag })
      .parse(Object.fromEntries(formData));
    if (!confirm) throw new UserError("Tick the box to confirm. Removing cannot be undone.");
    const db = await getDb();
    await db.transaction(async (tx) => {
      const [row] = await tx
        .delete(s.tributes)
        .where(eq(s.tributes.id, id))
        .returning({ name: s.tributes.name });
      if (!row) throw new UserError("This tribute no longer exists.");
      await audit(tx, {
        actor: actorOf(session),
        action: "tribute.removed",
        entityType: "tribute",
        entityId: id,
        summary: `Removed funeral tribute “${row.name}”`,
      });
    });
    refresh();
    return "Tribute removed.";
  });
}
