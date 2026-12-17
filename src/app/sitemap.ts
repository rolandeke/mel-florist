import type { MetadataRoute } from "next";
import { getEnv } from "@/config/env";
import { siteConfig } from "@/config/site";
import { loadCatalogue } from "@/features/catalogue/queries";
import { getPublishedArticles } from "@/features/content/queries";

// The embedded database must not be opened at build time.
export const dynamic = "force-dynamic";

const STATIC_PATHS = [
  "/",
  "/shop",
  "/occasions",
  "/help-me-choose",
  "/create",
  "/custom-order",
  "/flowers",
  "/journal",
  "/about",
  "/contact",
  "/faq",
  "/reviews",
  "/delivery-information",
  "/privacy",
  "/terms",
  "/refund-policy",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // The private demonstration publishes nothing for search engines.
  if (getEnv().isDemo) return [];

  const [catalogue, articles] = await Promise.all([loadCatalogue(), getPublishedArticles(500)]);
  const url = (path: string) => `${siteConfig.url}${path === "/" ? "" : path}`;

  return [
    ...STATIC_PATHS.map((path) => ({ url: url(path) })),
    ...catalogue.products.map((p) => ({ url: url(`/shop/${p.slug}`) })),
    ...catalogue.occasions.map((o) => ({ url: url(`/occasions/${o.slug}`) })),
    ...catalogue.flowers.map((f) => ({ url: url(`/flowers/${f.slug}`) })),
    ...articles.map((a) => ({
      url: url(`/journal/${a.slug}`),
      lastModified: a.updatedAt,
    })),
  ];
}
