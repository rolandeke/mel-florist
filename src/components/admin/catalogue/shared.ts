/**
 * Pure helpers shared by the catalogue admin forms (client) and their server
 * actions. No React, no database.
 */

export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[’'`]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Local, prepared images only: never a remote URL, never a path outside /images. */
export const LOCAL_IMAGE_PATTERN = /^\/images\/[a-z0-9][a-z0-9/_-]*\.(?:webp|avif|jpg|jpeg|png)$/;

/** Minor units → the text a person would type ("550" or "399.50"). Integer maths only. */
export function moneyToInput(minor: number): string {
  const major = Math.trunc(minor / 100);
  const rest = minor % 100;
  return rest === 0 ? String(major) : `${major}.${String(rest).padStart(2, "0")}`;
}

export interface ImageFileOption {
  url: string;
  /** Flagged as AI-generated / not a photograph of real stock by the image pipeline. */
  illustrative: boolean;
}

export interface ProductFormVariant {
  id: string | null;
  /** Stable React key; never sent to the database. */
  key: string;
  name: string;
  description: string;
  /** Price in NLe as typed. Parsed on the server. */
  price: string;
  stems: string;
  extraLeadHours: string;
  available: boolean;
  recipe: { key: string; sku: string; quantity: string }[];
}

export interface ProductFormImage {
  key: string;
  url: string;
  alt: string;
  isIllustrative: boolean;
}

export interface ProductFormValue {
  id: string | null;
  name: string;
  slug: string;
  shortDescription: string;
  description: string;
  categoryId: string;
  occasionIds: string[];
  flowerIds: string[];
  colours: string[];
  leadTimeHours: string;
  personalisable: boolean;
  defaultWrap: string;
  defaultRibbon: string;
  depositPercent: string;
  isIllustrative: boolean;
  variants: ProductFormVariant[];
  images: ProductFormImage[];
}

export interface ProductFormOptions {
  categories: { id: string; name: string; active: boolean }[];
  occasions: { id: string; name: string; active: boolean }[];
  flowers: { id: string; name: string }[];
  wraps: { slug: string; name: string }[];
  ribbons: { slug: string; name: string }[];
  inventory: { sku: string; name: string; unit: string }[];
  colours: { slug: string; name: string }[];
  imageFiles: ImageFileOption[];
  defaultDepositPercent: number;
}

export const ADJUSTMENT_REASONS = [
  { value: "restock", label: "Restock (delivery received)" },
  { value: "spoilage", label: "Spoilage (wilted or damaged)" },
  { value: "correction", label: "Correction after a stock count" },
  { value: "other", label: "Other" },
] as const;
export type AdjustmentReason = (typeof ADJUSTMENT_REASONS)[number]["value"];

export const INVENTORY_KINDS = [
  { value: "flower", label: "Flower" },
  { value: "wrap", label: "Wrapping" },
  { value: "ribbon", label: "Ribbon" },
  { value: "extra", label: "Gift or extra" },
  { value: "other", label: "Other" },
] as const;

export const EXTRA_KINDS = [
  { value: "gift", label: "Gift" },
  { value: "card", label: "Greeting card (opens the card composer)" },
  { value: "service", label: "Service" },
] as const;
