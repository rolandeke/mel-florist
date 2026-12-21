import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { schema as s } from "@/db/client";
import { resetAndSeed } from "@/db/seeds";
import { quoteCart } from "@/features/checkout/quote";
import { nle } from "@/lib/money";
import { FUTURE_DATE, NOW, installTestDatabase } from "./helpers/db";
import { specLine } from "./helpers/orders";

// The shop as seeded, at Mel's price list from December 2026.
const { db } = installTestDatabase(resetAndSeed);

const quoteStems = (stems: { flower: string; colour: string; quantity: number }[]) =>
  quoteCart({ lines: [{ kind: "custom", id: "c", stems }], date: FUTURE_DATE }, undefined, NOW);

describe("the December price list", () => {
  it("prices each bouquet size by its number of stems", async () => {
    const variants = await db()
      .select()
      .from(s.productVariants)
      .where(eq(s.productVariants.productId, "prod_pure-affection"));
    const bySize = Object.fromEntries(variants.map((v) => [v.name, [v.stems, v.price]]));
    expect(bySize).toEqual({
      Petite: [4, nle(880)],
      Classic: [6, nle(1200)],
      Deluxe: [12, nle(2300)],
      Grand: [20, nle(3850)],
    });
  });

  it("charges the list price for a bouquet in the bag", async () => {
    const quote = await quoteCart(
      { lines: [specLine({ extras: [] })], date: FUTURE_DATE },
      undefined,
      NOW,
    );
    expect(quote.subtotal).toBe(nle(1200));
  });

  it("prices builder roses on the total across colours, with other flowers by the stem", async () => {
    const quote = await quoteStems([
      { flower: "roses", colour: "red", quantity: 4 },
      { flower: "roses", colour: "ivory", quantity: 2 },
      { flower: "lilies", colour: "white", quantity: 2 },
      { flower: "chrysanthemums", colour: "white", quantity: 3 },
      { flower: "babys-breath", colour: "white", quantity: 1 },
    ]);
    // 6 roses NLe 1,200 + 2 lilies × 250 + 3 mums × 200 + 1 baby's breath × 200 = NLe 2,500.
    expect(quote.valid).toBe(true);
    expect(quote.total).toBe(nle(2500));
    expect(quote.deposit.minimumDue).toBe(nle(1750));
  });

  it("prices a rose count between two lines at the next line up", async () => {
    const quote = await quoteStems([{ flower: "roses", colour: "pink", quantity: 11 }]);
    expect(quote.total).toBe(nle(2300));
  });

  it("keeps the seeded past orders at the prices they were placed at", async () => {
    const [mf1024] = await db().select().from(s.orders).where(eq(s.orders.reference, "MF-1024"));
    expect(mf1024?.total).toBe(nle(700));
  });
});
