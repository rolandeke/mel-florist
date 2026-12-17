import { describe, expect, it } from "vitest";
import { ruleBasedRecommender, WEIGHTS, type FinderAnswers } from "@/features/flower-finder/engine";
import { nle } from "@/lib/money";
import { product, variant } from "../fixtures/products";

const answers = (over: Partial<FinderAnswers> = {}): FinderAnswers => ({
  recipient: "partner",
  sentiment: "birthday",
  style: "classic",
  maxBudget: null,
  hoursAvailable: null,
  ...over,
});
const recommend = ruleBasedRecommender.recommend;

const sized = (slug: string, over: Parameters<typeof product>[0] | object = {}) =>
  product({
    slug,
    variants: [
      variant({ id: `${slug}-petite`, name: "Petite", price: nle(350) }),
      variant({ id: `${slug}-classic`, name: "Classic", price: nle(550) }),
      variant({ id: `${slug}-deluxe`, name: "Deluxe", price: nle(800), extraLeadHours: 2 }),
    ],
    ...over,
  });

describe("hard filters", () => {
  it("never recommends a size above the budget", () => {
    const catalogue = [sized("a"), sized("b", { featured: true }), sized("c", { popularity: 99 })];
    for (const maxBudget of [nle(350), nle(400), nle(549), nle(550), nle(799), nle(5000)]) {
      const result = recommend(answers({ maxBudget }), catalogue);
      expect(result.matches.length).toBeGreaterThan(0);
      for (const m of result.matches) expect(m.price).toBeLessThanOrEqual(maxBudget);
    }
  });

  it("suggests the fullest size that fits the budget", () => {
    const [match] = recommend(answers({ maxBudget: nle(600) }), [sized("a")]).matches;
    expect(match).toMatchObject({
      variantId: "a-classic",
      variantName: "Classic",
      price: nle(550),
    });
  });

  it("keeps the budget even when relaxing occasion and style", () => {
    const offTopic = sized("a", { occasions: ["sympathy"], styles: ["bold"], recipients: [] });
    const result = recommend(answers({ maxBudget: nle(400) }), [offTopic]);
    expect(result.relaxed).toBe(true);
    expect(result.matches.map((m) => m.price)).toEqual([nle(350)]);
  });

  it("excludes unavailable products", () => {
    const result = recommend(answers(), [sized("off", { available: false }), sized("on")]);
    expect(result.matches.map((m) => m.product.slug)).toEqual(["on"]);
  });

  it("excludes sizes that are out of stock", () => {
    const p = product({
      slug: "a",
      variants: [
        variant({ id: "a-petite", name: "Petite", price: nle(350) }),
        variant({ id: "a-deluxe", name: "Deluxe", price: nle(800), inStock: false }),
      ],
    });
    expect(recommend(answers(), [p]).matches[0]?.variantId).toBe("a-petite");
  });

  it("drops a product when none of its sizes can be made", () => {
    const p = product({
      slug: "a",
      variants: [variant({ id: "a-classic", price: nle(500), inStock: false })],
    });
    expect(recommend(answers(), [p]).matches).toEqual([]);
  });

  it("excludes sizes that cannot be prepared in the time available", () => {
    // Lead time 4 h; Deluxe needs 2 h more.
    const fiveHours = recommend(answers({ hoursAvailable: 5 }), [sized("a")]).matches[0];
    const sixHours = recommend(answers({ hoursAvailable: 6 }), [sized("a")]).matches[0];
    expect(fiveHours?.variantId).toBe("a-classic");
    expect(sixHours?.variantId).toBe("a-deluxe");
  });

  it("excludes a product whose lead time is longer than the time available", () => {
    const result = recommend(answers({ hoursAvailable: 3 }), [
      sized("slow", { leadTimeHours: 24 }),
      sized("quick", { leadTimeHours: 2 }),
    ]);
    expect(result.matches.map((m) => m.product.slug)).toEqual(["quick"]);
  });
});

describe("matching and fallback", () => {
  it("returns strict matches without a message", () => {
    const result = recommend(answers(), [sized("a")]);
    expect(result).toMatchObject({ relaxed: false, message: null });
    expect(result.matches[0]?.reason).toBe(
      "A classic combination of red roses for a thoughtful birthday surprise.",
    );
  });

  it("requires the occasion plus either the style or the recipient for a strict match", () => {
    const occasionOnly = sized("a", { styles: ["bold"], recipients: ["mother"] });
    const byRecipient = sized("b", { styles: ["bold"] });
    expect(recommend(answers(), [occasionOnly]).relaxed).toBe(true);
    expect(recommend(answers(), [byRecipient]).relaxed).toBe(false);
  });

  it("prefers strict matches and leaves the others out", () => {
    const result = recommend(answers(), [sized("off", { occasions: ["sympathy"] }), sized("on")]);
    expect(result.matches.map((m) => m.product.slug)).toEqual(["on"]);
  });

  it("falls back to the closest arrangements with an honest message", () => {
    const result = recommend(answers({ sentiment: "sympathy" }), [sized("a"), sized("b")]);
    expect(result.relaxed).toBe(true);
    expect(result.matches).toHaveLength(2);
    expect(result.message).toBe(
      "We could not find an exact match, so here are the closest arrangements within your budget and timing.",
    );
    expect(result.matches[0]?.reason).not.toContain(" for ");
  });

  it("explains when the budget is below the cheapest arrangement", () => {
    const result = recommend(answers({ maxBudget: nle(100) }), [sized("a"), sized("b")]);
    expect(result).toMatchObject({ matches: [], relaxed: true });
    expect(result.message).toContain("start at NLe 350");
  });

  it("explains when nothing can be prepared in time", () => {
    const result = recommend(answers({ hoursAvailable: 1 }), [sized("a")]);
    expect(result.matches).toEqual([]);
    expect(result.message).toContain("Nothing can be prepared in time");
  });

  it("does not quote a starting price from unavailable products", () => {
    const result = recommend(answers({ maxBudget: nle(100) }), [sized("a", { available: false })]);
    expect(result.message).toContain("Nothing can be prepared in time");
  });

  it("returns at most four suggestions", () => {
    const catalogue = ["a", "b", "c", "d", "e", "f"].map((slug) => sized(slug));
    expect(recommend(answers(), catalogue).matches).toHaveLength(4);
    expect(recommend(answers({ sentiment: "sympathy" }), catalogue).matches).toHaveLength(4);
  });

  it("treats an unknown sentiment as having no occasion", () => {
    expect(recommend(answers({ sentiment: "nonsense" }), [sized("a")]).relaxed).toBe(true);
  });

  it("matches 'surprise me' to surprise-style or featured products", () => {
    const featured = sized("featured", { styles: ["bold"], recipients: [], featured: true });
    const plain = sized("plain", { styles: ["bold"], recipients: [] });
    const result = recommend(answers({ style: "surprise" }), [plain, featured]);
    expect(result.matches.map((m) => m.product.slug)).toEqual(["featured"]);
  });
});

describe("scoring and ordering", () => {
  it("adds up the documented weights", () => {
    const p = sized("a", { featured: true, popularity: 100 });
    const [match] = recommend(answers({ maxBudget: nle(800) }), [p]).matches;
    expect(match?.score).toBe(
      WEIGHTS.occasion +
        WEIGHTS.recipient +
        WEIGHTS.style +
        WEIGHTS.featured +
        WEIGHTS.popularity +
        WEIGHTS.budgetFit,
    );
  });

  it("orders by score, then lower price, then name", () => {
    const catalogue = [
      sized("zinnia", { name: "Zinnia" }),
      sized("aster", { name: "Aster" }),
      sized("popular", { name: "Popular", popularity: 100 }),
      product({
        slug: "cheap",
        name: "Cheap",
        variants: [variant({ id: "cheap-petite", name: "Petite", price: nle(300) })],
      }),
    ];
    const order = recommend(answers(), catalogue).matches.map((m) => m.product.name);
    expect(order).toEqual(["Popular", "Cheap", "Aster", "Zinnia"]);
  });

  it("gives the same answer whatever order the catalogue arrives in", () => {
    const catalogue = [
      sized("a", { name: "Alpha" }),
      sized("b", { name: "Bravo", featured: true }),
      sized("c", { name: "Charlie", popularity: 90 }),
      sized("d", { name: "Delta" }),
      sized("e", { name: "Echo", occasions: ["sympathy"] }),
    ];
    const forwards = recommend(answers({ maxBudget: nle(600) }), catalogue);
    const backwards = recommend(answers({ maxBudget: nle(600) }), [...catalogue].reverse());
    expect(backwards).toEqual(forwards);
    expect(recommend(answers({ maxBudget: nle(600) }), catalogue)).toEqual(forwards);
  });
});

describe("plain-language reasons", () => {
  it("lists colours naturally and mentions lilies when present", () => {
    const p = sized("a", { colours: ["red", "ivory", "pink"], flowers: ["roses", "lilies"] });
    expect(recommend(answers(), [p]).matches[0]?.reason).toContain(
      "red, ivory and pink roses and lilies",
    );
  });

  it("describes soft and bold styles differently", () => {
    const soft = sized("a", { styles: ["soft"] });
    const bold = sized("b", { styles: ["bold"] });
    expect(recommend(answers(), [soft]).matches[0]?.reason).toMatch(/^A gentle arrangement of/);
    expect(recommend(answers(), [bold]).matches[0]?.reason).toMatch(/^A striking bouquet of/);
  });

  it("describes a mixed bouquet as the florist's seasonal choice", () => {
    const p = sized("a", { colours: ["mixed"] });
    expect(recommend(answers(), [p]).matches[0]?.reason).toMatch(
      /^A seasonal mix chosen by our florist/,
    );
  });
});
