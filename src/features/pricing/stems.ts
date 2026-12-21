import type { Money } from "@/lib/money";

/** A price for a bouquet of exactly `stems` stems of one flower, e.g. 6 roses = NLe 1,200. */
export interface StemPriceTier {
  stems: number;
  price: Money;
}

export interface StemPricing {
  pricePerStem: Money;
  /** When set, the flower is priced by stem count rather than per stem. */
  stemPriceTiers: StemPriceTier[];
}

/**
 * The price of `quantity` stems of one flower. Pure and shared by the server quote (authoritative)
 * and the bouquet builder's on-screen estimate.
 *
 * With a stem-count price list, a count that falls between two listed counts takes the next listed
 * count up (11 roses are priced as 12). Beyond the last listed count, each extra stem costs that
 * line's average per stem, rounded up. Without a list, the price is per stem.
 */
export function stemsPrice(flower: StemPricing, quantity: number): Money {
  if (quantity <= 0) return 0;
  const tiers = [...flower.stemPriceTiers].sort((a, b) => a.stems - b.stems);
  if (tiers.length === 0) return flower.pricePerStem * quantity;
  const tier = tiers.find((t) => t.stems >= quantity);
  if (tier) return tier.price;
  const last = tiers[tiers.length - 1]!;
  return last.price + Math.ceil(last.price / last.stems) * (quantity - last.stems);
}

/** Writes a price list for the admin form, one `stems = price` line each, in whole or decimal leones. */
export function formatStemPriceList(tiers: StemPriceTier[]): string {
  return [...tiers]
    .sort((a, b) => a.stems - b.stems)
    .map((t) => `${t.stems} = ${t.price % 100 === 0 ? t.price / 100 : (t.price / 100).toFixed(2)}`)
    .join("\n");
}

/**
 * Reads the admin form's price list: one `stems = price` line each (e.g. `6 = 1200`), blank lines
 * ignored. Returns the tiers in minor units, or the first problem found.
 */
export function parseStemPriceList(
  text: string,
): { ok: true; tiers: StemPriceTier[] } | { ok: false; error: string } {
  const tiers: StemPriceTier[] = [];
  const rows = text
    .split(/\r?\n/)
    .map((r) => r.trim())
    .filter(Boolean);
  if (rows.length > 60) return { ok: false, error: "Keep the price list to 60 lines or fewer." };
  for (const row of rows) {
    const m = /^(\d{1,3})\s*(?:=|:|stems?\s*=?)\s*(?:NLe\s*)?([\d,]+(?:\.\d{1,2})?)$/i.exec(row);
    if (!m) return { ok: false, error: `“${row}” should look like “6 = 1200”.` };
    const stems = Number(m[1]);
    const price = Math.round(Number(m[2]!.replace(/,/g, "")) * 100);
    if (stems < 1 || stems > 200)
      return { ok: false, error: `“${row}”: the stem count must be 1 to 200.` };
    if (!Number.isSafeInteger(price) || price <= 0)
      return { ok: false, error: `“${row}”: the price must be more than zero.` };
    if (tiers.some((t) => t.stems === stems))
      return { ok: false, error: `${stems} stems is listed twice.` };
    tiers.push({ stems, price });
  }
  return { ok: true, tiers: tiers.sort((a, b) => a.stems - b.stems) };
}
