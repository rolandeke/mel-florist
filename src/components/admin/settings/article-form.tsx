import { ActionForm } from "@/components/admin/action-form";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { saveArticleAction } from "@/features/admin/settings-actions";

export interface ArticleFormValues {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  image: string;
  imageAlt: string;
  readingMinutes: number;
  relatedProductSlugs: string[];
  seoDescription: string | null;
  status: "draft" | "published";
}

/** Journal article editor. The body uses the same light formatting the storefront renders. */
export function ArticleForm({
  article,
  images,
}: {
  article: ArticleFormValues | null;
  images: { url: string; label: string }[];
}) {
  const published = article?.status === "published";
  return (
    <ActionForm action={saveArticleAction} className="space-y-5">
      <input type="hidden" name="id" value={article?.id ?? ""} />
      <Field label="Title" htmlFor="title">
        <Input
          id="title"
          name="title"
          defaultValue={article?.title ?? ""}
          required
          maxLength={120}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Web address"
          htmlFor="slug"
          optional={!article}
          hint="Lowercase words joined by hyphens. Left empty, it is made from the title."
        >
          <Input id="slug" name="slug" defaultValue={article?.slug ?? ""} maxLength={90} />
        </Field>
        <Field label="Reading time (minutes)" htmlFor="readingMinutes">
          <Input
            id="readingMinutes"
            name="readingMinutes"
            inputMode="numeric"
            defaultValue={String(article?.readingMinutes ?? 3)}
            required
          />
        </Field>
      </div>
      <Field label="Summary" htmlFor="excerpt" hint="One or two sentences shown on article cards.">
        <Textarea
          id="excerpt"
          name="excerpt"
          defaultValue={article?.excerpt ?? ""}
          required
          maxLength={240}
          className="min-h-20"
        />
      </Field>
      <Field
        label="Article"
        htmlFor="body"
        hint="Leave a blank line between paragraphs. Start a line with “## ” for a heading and “- ” for a list item. Wrap words in **two asterisks** for bold."
      >
        <Textarea
          id="body"
          name="body"
          defaultValue={article?.body ?? ""}
          required
          rows={18}
          className="min-h-96 font-mono text-[0.9rem] leading-relaxed"
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Cover image"
          htmlFor="image"
          hint="Chosen from the images already prepared for the journal."
        >
          <Select id="image" name="image" defaultValue={article?.image ?? ""} required>
            <option value="" disabled>
              Choose an image
            </option>
            {images.map((i) => (
              <option key={i.url} value={i.url}>
                {i.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label="Image description"
          htmlFor="imageAlt"
          hint="Read aloud to people who cannot see the image."
        >
          <Input
            id="imageAlt"
            name="imageAlt"
            defaultValue={article?.imageAlt ?? ""}
            required
            maxLength={160}
          />
        </Field>
      </div>
      <Field
        label="Related products"
        htmlFor="related"
        optional
        hint="Product web addresses separated by commas, for example pure-affection, blush-whisper."
      >
        <Input
          id="related"
          name="related"
          defaultValue={article?.relatedProductSlugs.join(", ") ?? ""}
          maxLength={400}
        />
      </Field>
      <Field
        label="Search description"
        htmlFor="seoDescription"
        optional
        hint="Shown by search engines. Left empty, the summary is used."
      >
        <Input
          id="seoDescription"
          name="seoDescription"
          defaultValue={article?.seoDescription ?? ""}
          maxLength={200}
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          name="intent"
          value="save"
          variant={published ? "primary" : "outline"}
        >
          {published ? "Save changes" : "Save as draft"}
        </Button>
        {published ? (
          <Button type="submit" name="intent" value="unpublish" variant="outline">
            Unpublish
          </Button>
        ) : (
          <Button type="submit" name="intent" value="publish">
            Save and publish
          </Button>
        )}
      </div>
    </ActionForm>
  );
}
