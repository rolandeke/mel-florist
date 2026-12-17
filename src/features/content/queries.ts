import "server-only";
import { desc, eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db/client";

export async function getPublishedArticles(limit = 50) {
  const db = await getDb();
  return db
    .select()
    .from(s.articles)
    .where(eq(s.articles.status, "published"))
    .orderBy(desc(s.articles.publishedAt))
    .limit(limit);
}

export async function getArticle(slug: string) {
  const db = await getDb();
  const [article] = await db.select().from(s.articles).where(eq(s.articles.slug, slug)).limit(1);
  return article && article.status === "published" ? article : null;
}
