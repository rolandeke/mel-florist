/**
 * Flower finder — deterministic, rule-based recommendations. Pure: takes the
 * answers and the catalogue, returns scored suggestions with a plain-language
 * reason. `Recommender` is the seam for a future AI-assisted implementation;
 * no AI provider is used in the MVP.
 */
import type { ProductView } from "@/features/catalogue/types";
import { formatMoney, type Money } from "@/lib/money";

export const RECIPIENTS = [
  { value: "partner", label: "Partner" },
  { value: "mother", label: "Mother" },
  { value: "father", label: "Father" },
  { value: "friend", label: "Friend" },
  { value: "family", label: "Family member" },
  { value: "colleague", label: "Colleague" },
  { value: "myself", label: "Myself" },
  { value: "someone-else", label: "Someone else" },
] as const;

/** Sentiments map onto catalogue occasions. */
export const SENTIMENTS = [
  {
    value: "birthday",
    label: "Birthday",
    occasions: ["birthdays"],
    phrase: "a thoughtful birthday surprise",
  },
  {
    value: "anniversary",
    label: "Anniversary",
    occasions: ["anniversaries"],
    phrase: "celebrating your anniversary",
  },
  {
    value: "love",
    label: "I love you",
    occasions: ["love-romance"],
    phrase: "saying “I love you”",
  },
  {
    value: "congratulations",
    label: "Congratulations",
    occasions: ["congratulations", "graduation"],
    phrase: "marking a proud moment",
  },
  {
    value: "thank-you",
    label: "Thank you",
    occasions: ["appreciation"],
    phrase: "a heartfelt thank-you",
  },
  { value: "sorry", label: "I’m sorry", occasions: ["apologies"], phrase: "a sincere apology" },
  {
    value: "get-well",
    label: "Get well soon",
    occasions: ["get-well-soon"],
    phrase: "wishing them a speedy recovery",
  },
  {
    value: "thinking-of-you",
    label: "Thinking of you",
    occasions: ["just-because", "appreciation"],
    phrase: "letting them know you are thinking of them",
  },
  { value: "sympathy", label: "Sympathy", occasions: ["sympathy"], phrase: "offering comfort" },
  {
    value: "just-because",
    label: "Just because",
    occasions: ["just-because"],
    phrase: "no reason at all",
  },
] as const;

export const STYLES = [
  { value: "romantic", label: "Romantic" },
  { value: "soft", label: "Soft and delicate" },
  { value: "bold", label: "Bold and colourful" },
  { value: "classic", label: "Classic" },
  { value: "minimal", label: "Minimal" },
  { value: "surprise", label: "Surprise me" },
] as const;

/** Budget ranges in whole NLe. Editable here until the owner asks for a settings screen. */
export const BUDGETS = [
  { value: "under-1000", label: "Up to NLe 1,000", max: 1000 },
  { value: "1000-2000", label: "NLe 1,000 – 2,000", max: 2000 },
  { value: "2000-3500", label: "NLe 2,000 – 3,500", max: 3500 },
  { value: "3500-plus", label: "NLe 3,500 and above", max: null },
] as const;

export interface FinderAnswers {
  recipient: string;
  sentiment: string;
  style: string;
  /** Hard ceiling in minor units; null = no limit. */
  maxBudget: Money | null;
  /** Hours until the flowers are needed (from the chosen date); null = flexible. */
  hoursAvailable: number | null;
}

export interface Recommendation {
  product: ProductView;
  /** The size suggested within budget. */
  variantId: string;
  variantName: string;
  price: Money;
  score: number;
  reason: string;
}

export interface FinderResult {
  matches: Recommendation[];
  /** True when nothing fitted and the list relaxes occasion/style (never the budget). */
  relaxed: boolean;
  message: string | null;
}

export const WEIGHTS = {
  occasion: 40,
  recipient: 20,
  style: 20,
  featured: 5,
  popularity: 10,
  budgetFit: 5,
};

export interface Recommender {
  recommend(answers: FinderAnswers, products: ProductView[]): FinderResult;
}

const describe = (p: ProductView): string => {
  const colours = p.colours.filter((c) => c !== "mixed");
  const flowers = p.flowers.includes("lilies") ? "roses and lilies" : "roses";
  if (!colours.length) return "A seasonal mix chosen by our florist";
  const list =
    colours.length > 1 ? `${colours.slice(0, -1).join(", ")} and ${colours.at(-1)}` : colours[0]!;
  return `${p.styles.includes("classic") ? "A classic combination of" : p.styles.includes("soft") ? "A gentle arrangement of" : "A striking bouquet of"} ${list} ${flowers}`;
};

export const ruleBasedRecommender: Recommender = {
  recommend(answers, products) {
    const sentiment = SENTIMENTS.find((x) => x.value === answers.sentiment);
    const wanted = sentiment?.occasions ?? [];

    const candidates = products.flatMap((product) => {
      if (!product.available) return [];
      // Hard filters: budget and preparation time are never relaxed.
      const sizes = product.variants.filter(
        (v) =>
          v.inStock &&
          (answers.maxBudget === null || v.price <= answers.maxBudget) &&
          (answers.hoursAvailable === null ||
            product.leadTimeHours + v.extraLeadHours <= answers.hoursAvailable),
      );
      if (!sizes.length) return [];
      // Suggest the fullest size that fits the budget.
      const variant = sizes.reduce((best, v) => (v.price > best.price ? v : best));
      return [{ product, variant }];
    });

    const score = (p: ProductView, price: Money) => {
      const occasion = wanted.some((o) => p.occasions.includes(o));
      const recipient = p.recipients.includes(answers.recipient);
      const style =
        answers.style === "surprise"
          ? p.styles.includes("surprise") || p.featured
          : p.styles.includes(answers.style);
      const budgetFit = answers.maxBudget
        ? Math.round((price / answers.maxBudget) * WEIGHTS.budgetFit)
        : 0;
      return {
        occasion,
        recipient,
        style,
        total:
          (occasion ? WEIGHTS.occasion : 0) +
          (recipient ? WEIGHTS.recipient : 0) +
          (style ? WEIGHTS.style : 0) +
          (p.featured ? WEIGHTS.featured : 0) +
          Math.round((p.popularity / 100) * WEIGHTS.popularity) +
          budgetFit,
      };
    };

    const scored = candidates
      .map(({ product, variant }) => {
        const sc = score(product, variant.price);
        const reason = `${describe(product)}${sc.occasion && sentiment ? ` for ${sentiment.phrase}` : ""}.`;
        return {
          product,
          variantId: variant.id,
          variantName: variant.name,
          price: variant.price,
          score: sc.total,
          reason,
          sc,
        };
      })
      .sort(
        (a, b) =>
          b.score - a.score || a.price - b.price || a.product.name.localeCompare(b.product.name),
      );

    const strict = scored.filter((r) => r.sc.occasion && (r.sc.style || r.sc.recipient));
    const strip = (r: (typeof scored)[number]): Recommendation => ({
      product: r.product,
      variantId: r.variantId,
      variantName: r.variantName,
      price: r.price,
      score: r.score,
      reason: r.reason,
    });

    if (strict.length >= 1)
      return { matches: strict.slice(0, 4).map(strip), relaxed: false, message: null };
    if (scored.length) {
      return {
        matches: scored.slice(0, 4).map(strip),
        relaxed: true,
        message:
          "We could not find an exact match, so here are the closest arrangements within your budget and timing.",
      };
    }
    const cheapest = products
      .filter((p) => p.available)
      .reduce<Money | null>(
        (min, p) => (min === null || p.basePrice < min ? p.basePrice : min),
        null,
      );
    return {
      matches: [],
      relaxed: true,
      message:
        answers.maxBudget !== null && cheapest !== null && cheapest > answers.maxBudget
          ? `Our arrangements currently start at ${formatMoney(cheapest)}. You could adjust your budget, or ask us for a custom bouquet.`
          : "Nothing can be prepared in time for that date. Try a later date, or contact us on WhatsApp.",
    };
  },
};
