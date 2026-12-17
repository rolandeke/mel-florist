import type { Metadata } from "next";
import { ArticleForm } from "@/components/admin/settings/article-form";
import { PageHeader, Panel } from "@/components/admin/ui";
import { getJournalImages } from "@/features/admin/settings-queries";
import { requireAdminPage } from "@/lib/auth/session";

export const metadata: Metadata = { title: "New article" };

export default async function NewArticlePage() {
  await requireAdminPage("content.manage");
  const images = await getJournalImages();
  return (
    <>
      <PageHeader
        title="New article"
        description="Save it as a draft while you work; publish when it is ready."
        back={{ href: "/admin/journal", label: "Journal" }}
      />
      <Panel className="max-w-4xl">
        <ArticleForm article={null} images={images} />
      </Panel>
    </>
  );
}
