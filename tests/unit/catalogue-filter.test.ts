import { describe, expect, it } from "vitest";
import {
  countActive,
  filterProducts,
  parseFilters,
  type ShopFilters,
} from "@/features/catalogue/filter";
import { nle } from "@/lib/money";
import { product, variant } from "../fixtures/products";

const none = parseFilters({});
const filters = (over: Partial<ShopFilters>): ShopFilters => ({ ...none, ...over });

const rose = product({
  slug: "rose",
  name: "Pure Affection",
  shortDescription: "Red and ivory roses",
  colours: ["red", "ivory"],
  flowers: ["roses"],
  occasions: ["birthdays", "love-romance"],
  variants: [
    variant({ id: "rose-petite", name: "Petite", price: nle(350) }),
    variant({ id: "rose-grand", name: "Grand", price: nle(1200) }),
  ],
  featured: true,
  popularity: 80,
  createdAt: "2026-11-01T00:00:00.000Z",
});
const lily = product({
  slug: "lily",
  name: "Sweet Serenity",
  shortDescription: "White lilies",
  colours: ["white"],
  flowers: ["lilies"],
  occasions: ["sympathy"],
  variants: [variant({ id: "lily-classic", name: "Classic", price: nle(600) })],
  popularity: 95,
  createdAt: "2026-12-10T00:00:00.000Z",
});
const posy = product({
  slug: "posy",
  name: "A Gentle Thought",
  shortDescription: "A petite pink posy",
  colours: ["pink"],
  flowers: ["roses"],
  occasions: ["just-because"],
  variants: [variant({ id: "posy-petite", name: "Petite", price: nle(250) })],
  available: false,
  popularity: 40,
  createdAt: "2026-12-01T00:00:00.000Z",
});
const all = [rose, lily, posy];
const slugs = (f: Partial<ShopFilters>) => filterProducts(all, filters(f)).map((p) => p.slug);

describe("parseFilters", () => {
  it("returns neutral defaults for an empty query string", () => {
    expect(none).toEqual({
      q: "",
      occasions: [],
      colours: [],
      flowers: [],
      sizes: [],
      min: null,
      max: null,
      inStock: false,
      sort: "featured",
    });
  });

  it("reads comma-separated and repeated values, trimmed and lower-cased", () => {
    const f = parseFilters({ colour: " Red, IVORY ,", occasion: ["Birthdays", "sympathy"] });
    expect(f.colours).toEqual(["red", "ivory"]);
    expect(f.occasions).toEqual(["birthdays", "sympathy"]);
  });

  it("trims the search text and caps it at 60 characters", () => {
    expect(parseFilters({ q: "  roses  " }).q).toBe("roses");
    expect(parseFilters({ q: "x".repeat(200) }).q).toHaveLength(60);
    expect(parseFilters({ q: ["lilies", "ignored"] }).q).toBe("lilies");
    expect(parseFilters({ q: [] }).q).toBe("");
  });

  it("accepts only positive prices, rounded to whole leones", () => {
    expect(parseFilters({ min: "300", max: "599.6" })).toMatchObject({ min: 300, max: 600 });
    expect(parseFilters({ min: "-5", max: "abc" })).toMatchObject({ min: null, max: null });
    expect(parseFilters({ min: "0" }).min).toBeNull();
    expect(parseFilters({ max: ["450", "900"] }).max).toBe(450);
  });

  it("falls back to the featured sort for an unknown sort key", () => {
    expect(parseFilters({ sort: "price-asc" }).sort).toBe("price-asc");
    expect(parseFilters({ sort: ["newest"] }).sort).toBe("newest");
    expect(parseFilters({ sort: "drop table" }).sort).toBe("featured");
  });

  it("only switches the in-stock filter on for stock=1", () => {
    expect(parseFilters({ stock: "1" }).inStock).toBe(true);
    expect(parseFilters({ stock: "true" }).inStock).toBe(false);
  });
});

describe("countActive", () => {
  it("is zero with no filters and ignores the sort order", () => {
    expect(countActive(filters({ sort: "newest" }))).toBe(0);
  });

  it("counts each chosen value, and the price range once", () => {
    const f = filters({
      q: "rose",
      occasions: ["birthdays", "sympathy"],
      colours: ["red"],
      flowers: ["roses"],
      sizes: ["petite"],
      min: 100,
      max: 900,
      inStock: true,
    });
    expect(countActive(f)).toBe(8);
    expect(countActive(filters({ max: 900 }))).toBe(1);
  });
});

describe("filterProducts", () => {
  it("returns everything when no filter is set", () => {
    expect(slugs({})).toHaveLength(3);
  });

  it("searches names, descriptions, colours, flowers and occasions without regard to case", () => {
    expect(slugs({ q: "AFFECTION" })).toEqual(["rose"]);
    expect(slugs({ q: "white lilies" })).toEqual(["lily"]);
    expect(slugs({ q: "sympathy" })).toEqual(["lily"]);
    expect(slugs({ q: "pink" })).toEqual(["posy"]);
    expect(slugs({ q: "orchid" })).toEqual([]);
  });

  it("matches any chosen value within a filter", () => {
    expect(slugs({ occasions: ["sympathy", "just-because"] }).sort()).toEqual(["lily", "posy"]);
    expect(slugs({ colours: ["ivory"] })).toEqual(["rose"]);
    expect(slugs({ flowers: ["lilies"] })).toEqual(["lily"]);
  });

  it("requires every filter to be satisfied together", () => {
    expect(slugs({ flowers: ["roses"], colours: ["pink"] })).toEqual(["posy"]);
    expect(slugs({ flowers: ["lilies"], colours: ["pink"] })).toEqual([]);
  });

  it("filters by size name", () => {
    expect(slugs({ sizes: ["grand"] })).toEqual(["rose"]);
    expect(slugs({ sizes: ["petite"] }).sort()).toEqual(["posy", "rose"]);
  });

  it("compares whole-leone price limits with minor-unit prices", () => {
    // A product matches when its price range (cheapest to dearest size) overlaps the limits.
    expect(slugs({ min: 1000 })).toEqual(["rose"]);
    expect(slugs({ max: 300 })).toEqual(["posy"]);
    expect(slugs({ min: 600, max: 600 }).sort()).toEqual(["lily", "rose"]);
    expect(slugs({ min: 1201 })).toEqual([]);
    expect(slugs({ max: 350 }).sort()).toEqual(["posy", "rose"]);
  });

  it("hides unavailable products only when asked", () => {
    expect(slugs({ inStock: true }).sort()).toEqual(["lily", "rose"]);
    expect(slugs({ inStock: false })).toContain("posy");
  });

  it("sorts featured first, then by popularity", () => {
    expect(slugs({ sort: "featured" })).toEqual(["rose", "lily", "posy"]);
  });

  it("sorts by price in both directions", () => {
    expect(slugs({ sort: "price-asc" })).toEqual(["posy", "rose", "lily"]);
    expect(slugs({ sort: "price-desc" })).toEqual(["lily", "rose", "posy"]);
  });

  it("sorts by newest and by popularity", () => {
    expect(slugs({ sort: "newest" })).toEqual(["lily", "posy", "rose"]);
    expect(slugs({ sort: "popular" })).toEqual(["lily", "rose", "posy"]);
  });

  it("does not reorder the caller's array", () => {
    const input = [...all];
    filterProducts(input, filters({ sort: "price-asc" }));
    expect(input).toEqual(all);
  });
});
