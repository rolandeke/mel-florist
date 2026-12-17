import type { ProductView } from "./types";

export const SORTS = [
  { value: "featured", label: "Featured" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "newest", label: "Newest" },
  { value: "popular", label: "Most popular" },
] as const;
export type SortKey = (typeof SORTS)[number]["value"];

export interface ShopFilters {
  q: string;
  occasions: string[];
  colours: string[];
  flowers: string[];
  sizes: string[];
  min: number | null;
  max: number | null;
  inStock: boolean;
  sort: SortKey;
}

type Params = Record<string, string | string[] | undefined>;
const list = (v: string | string[] | undefined): string[] =>
  (Array.isArray(v) ? v : (v ?? "").split(",")).map((x) => x.trim().toLowerCase()).filter(Boolean);
const num = (v: string | string[] | undefined): number | null => {
  const n = Number(Array.isArray(v) ? v[0] : v);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
};

/** Filters live in the URL so every view is shareable and survives reloads. */
export function parseFilters(params: Params): ShopFilters {
  const sort = (Array.isArray(params.sort) ? params.sort[0] : params.sort) as SortKey | undefined;
  return {
    q: (Array.isArray(params.q) ? (params.q[0] ?? "") : (params.q ?? "")).trim().slice(0, 60),
    occasions: list(params.occasion),
    colours: list(params.colour),
    flowers: list(params.flower),
    sizes: list(params.size),
    min: num(params.min),
    max: num(params.max),
    inStock: params.stock === "1",
    sort: SORTS.some((s) => s.value === sort) ? sort! : "featured",
  };
}

export function countActive(f: ShopFilters): number {
  return (
    f.occasions.length +
    f.colours.length +
    f.flowers.length +
    f.sizes.length +
    (f.min || f.max ? 1 : 0) +
    (f.inStock ? 1 : 0) +
    (f.q ? 1 : 0)
  );
}

/** Prices in the filter are whole NLe; product prices are minor units. */
export function filterProducts(products: ProductView[], f: ShopFilters): ProductView[] {
  const q = f.q.toLowerCase();
  const out = products.filter((p) => {
    if (
      q &&
      !`${p.name} ${p.shortDescription} ${p.colours.join(" ")} ${p.flowers.join(" ")} ${p.occasions.join(" ")}`
        .toLowerCase()
        .includes(q)
    )
      return false;
    if (f.occasions.length && !f.occasions.some((o) => p.occasions.includes(o))) return false;
    if (f.colours.length && !f.colours.some((c) => p.colours.includes(c))) return false;
    if (f.flowers.length && !f.flowers.some((c) => p.flowers.includes(c))) return false;
    if (f.sizes.length && !p.variants.some((v) => f.sizes.includes(v.name.toLowerCase())))
      return false;
    if (f.min !== null && p.maxPrice < f.min * 100) return false;
    if (f.max !== null && p.basePrice > f.max * 100) return false;
    if (f.inStock && !p.available) return false;
    return true;
  });
  const by: Record<SortKey, (a: ProductView, b: ProductView) => number> = {
    featured: (a, b) => Number(b.featured) - Number(a.featured) || b.popularity - a.popularity,
    "price-asc": (a, b) => a.basePrice - b.basePrice,
    "price-desc": (a, b) => b.basePrice - a.basePrice,
    newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
    popular: (a, b) => b.popularity - a.popularity,
  };
  return out.sort(by[f.sort]);
}
