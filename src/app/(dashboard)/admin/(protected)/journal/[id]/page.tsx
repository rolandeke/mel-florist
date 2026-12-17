import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleForm } from "@/components/admin/settings/article-form";
import { formatDateTime } from "@/components/admin/settings/format";
import { PageHeader, Panel } from "@/components/admin/ui";
import { Badge, IllustrativeTag } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Notice } from "@/components/ui/misc";
import { getArticleById, getJournalImages } from "@/features/admin/settings-queries";
import { requireAdminPage } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Edit article" };

export default async function EditArticlePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  await requireAdminPage("content.manage");
  const [{ id }, { created }] = await Promise.all([params, searchParams]);
  const [article, images] = await Promise.all([getArticleById(id), getJournalImages()]);
  if (!article) notFound();
  const published = article.status === "published";
  // Keep the current cover selectable even if its file is no longer in the folder listing.
  const options =
    images.some((i) => i.url === article.image) || !article.image
      ? images
      : [...images, { url: article.image, label: "current image (file missing)" }];

  return (
    <>
      <PageHeader
        title="Edit article"
        description={article.title}
        back={{ href: "/admin/journal", label: "Journal" }}
        actions={
          published ? (
            <Link
              href={`/journal/${article.slug}`}
              className={buttonClasses({ variant: "outline", size: "sm" })}
            >
              View on the storefront
            </Link>
          ) : undefined
        }
      />
      {created && (
        <Notice tone="success" className="mb-6 max-w-4xl">
          Article created.{" "}
          {published ? "It is now live on the storefront." : "It is saved as a draft."}
        </Notice>
      )}
      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        {published ? (
          <Badge tone="success">Published</Badge>
        ) : (
          <Badge>Draft — not visible to customers</Badge>
        )}
        {article.isIllustrative && <IllustrativeTag>Illustrative cover image</IllustrativeTag>}
        <span className="text-muted">Last edited {formatDateTime(article.updatedAt)}</span>
      </div>
      <Panel className="max-w-4xl">
        <ArticleForm
          key={`${article.id}-${article.updatedAt.getTime()}`}
          article={article}
          images={options}
        />
      </Panel>
    </>
  );
}
