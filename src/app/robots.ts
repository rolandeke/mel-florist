import type { MetadataRoute } from "next";
import { getEnv } from "@/config/env";
import { siteConfig } from "@/config/site";

// Evaluated per request so the mode is read at runtime, never frozen at build time.
export const dynamic = "force-dynamic";

const PRIVATE_PATHS = [
  "/admin",
  "/account",
  "/checkout",
  "/track-order",
  "/pay-balance",
  "/order-confirmation",
  "/api",
];

export default function robots(): MetadataRoute.Robots {
  // The private demonstration must never be indexed (spec §33).
  if (getEnv().isDemo) {
    return { rules: [{ userAgent: "*", disallow: "/" }] };
  }
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: PRIVATE_PATHS }],
    sitemap: `${siteConfig.url}/sitemap.xml`,
    host: siteConfig.url,
  };
}
