import type { Metadata } from "next";
import Link from "next/link";
import { formatDate } from "@/components/admin/settings/format";
import { DataTable, PageHeader, Panel, type Column } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { getAllArticles } from "@/features/admin/settings-queries";
import { requireAdminPage } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Journal" };

type Article = Awaited<ReturnType<typeof getAllArticles>>[number];

export default async function JournalPage() {
  await requireAdminPage("content.manage");
  const articles = await getAllArticles();

  const columns: Column<Article>[] = [
    {
      key: "title",
      header: "Article",
      primary: true,
      cell: (a) => (
        <Link
          href={`/admin/journal/${a.id}`}
          className="text-primary inline-flex min-h-11 items-center underline underline-offset-4"
        >
          {a.title}
        </Link>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (a) =>
        a.status === "published" ? <Badge tone="success">Published</Badge> : <Badge>Draft</Badge>,
    },
    {
      key: "published",
      header: "Published",
      cell: (a) => (a.status === "published" && a.publishedAt ? formatDate(a.publishedAt) : "—"),
    },
    { key: "updated", header: "Last edited", cell: (a) => formatDate(a.updatedAt) },
    {
      key: "reading",
      header: "Reading time",
      align: "right",
      cell: (a) => `${a.readingMinutes} min`,
    },
  ];

  return (
    <>
      <PageHeader
        title="Journal"
        description="Flower guides and advice shown on the storefront. Drafts are never visible to customers."
        actions={
          <Link href="/admin/journal/new" className={buttonClasses({ size: "sm" })}>
            New article
          </Link>
        }
      />
      <Panel padded={false}>
        <DataTable
          columns={columns}
          rows={articles}
          rowKey={(a) => a.id}
          empty="No articles yet. Write the first one to start the journal."
          caption="Journal articles"
        />
      </Panel>
    </>
  );
}
