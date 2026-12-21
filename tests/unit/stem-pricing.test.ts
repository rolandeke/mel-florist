import { describe, expect, it } from "vitest";
import { ROSE_PRICE_LIST } from "@/db/seeds/content";
import { formatStemPriceList, parseStemPriceList, stemsPrice } from "@/features/pricing/stems";
import { nle } from "@/lib/money";

const roses = {
  pricePerStem: nle(250),
  stemPriceTiers: ROSE_PRICE_LIST.map(([stems, leones]) => ({ stems, price: nle(leones) })),
};

describe("stemsPrice", () => {
  it("uses the price list for a listed count", () => {
    expect(stemsPrice(roses, 1)).toBe(nle(250));
    expect(stemsPrice(roses, 6)).toBe(nle(1200));
    expect(stemsPrice(roses, 12)).toBe(nle(2300));
    expect(stemsPrice(roses, 50)).toBe(nle(9900));
  });

  it("prices a count between two lines at the next line up", () => {
    expect(stemsPrice(roses, 11)).toBe(nle(2300));
    expect(stemsPrice(roses, 13)).toBe(nle(3000));
    expect(stemsPrice(roses, 25)).toBe(nle(5800));
  });

  it("adds the last line's average per stem beyond the list, rounded up", () => {
    // 9,900 / 50 = 198 a stem.
    expect(stemsPrice(roses, 52)).toBe(nle(9900) + 2 * nle(198));
  });

  it("is order-independent in the stored list", () => {
    expect(stemsPrice({ ...roses, stemPriceTiers: [...roses.stemPriceTiers].reverse() }, 7)).toBe(
      nle(1400),
    );
  });

  it("falls back to the per-stem price without a list", () => {
    expect(stemsPrice({ pricePerStem: nle(200), stemPriceTiers: [] }, 3)).toBe(nle(600));
  });

  it("is zero for no stems", () => {
    expect(stemsPrice(roses, 0)).toBe(0);
  });
});

describe("the admin price list", () => {
  it("reads one line per count, in any order, with commas and NLe", () => {
    expect(parseStemPriceList("6 = 1,200\n\n1 = NLe 250\n12: 2300.50")).toEqual({
      ok: true,
      tiers: [
        { stems: 1, price: nle(250) },
        { stems: 6, price: nle(1200) },
        { stems: 12, price: 230050 },
      ],
    });
  });

  it("is empty when left blank", () => {
    expect(parseStemPriceList("  \n")).toEqual({ ok: true, tiers: [] });
  });

  it("explains a line it cannot read, a repeated count and a zero price", () => {
    expect(parseStemPriceList("six roses 1200")).toMatchObject({ ok: false });
    expect(parseStemPriceList("6 = 1200\n6 = 1300")).toEqual({
      ok: false,
      error: "6 stems is listed twice.",
    });
    expect(parseStemPriceList("6 = 0")).toMatchObject({ ok: false });
    expect(parseStemPriceList("0 = 100")).toMatchObject({ ok: false });
  });

  it("writes back what it reads", () => {
    const text = formatStemPriceList(roses.stemPriceTiers);
    expect(text.split("\n")[5]).toBe("6 = 1200");
    expect(parseStemPriceList(text)).toEqual({ ok: true, tiers: roses.stemPriceTiers });
  });
});
