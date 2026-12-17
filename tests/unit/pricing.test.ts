import { describe, expect, it } from "vitest";
import { nle } from "@/lib/money";
import {
  PricingError,
  allocateDiscount,
  evaluatePromotion,
  priceLine,
  priceOrder,
} from "@/features/pricing/domain/pricing";

describe("line pricing", () => {
  it("prices a variation with extras", () => {
    const l = priceLine({
      key: "a",
      unitPrice: nle(550),
      quantity: 1,
      extras: [
        { unitPrice: nle(150), quantity: 1 },
        { unitPrice: 0, quantity: 1 },
      ],
    });
    expect(l).toEqual({
      key: "a",
      bouquetTotal: nle(550),
      extrasTotal: nle(150),
      lineTotal: nle(700),
    });
  });
  it("multiplies bouquet and wrap by quantity but not extras", () => {
    const l = priceLine({
      key: "a",
      unitPrice: nle(350),
      wrapDelta: nle(30),
      quantity: 3,
      extras: [{ unitPrice: nle(80), quantity: 2 }],
    });
    expect(l.bouquetTotal).toBe(nle(1140));
    expect(l.extrasTotal).toBe(nle(160));
    expect(l.lineTotal).toBe(nle(1300));
  });
  it("rejects invalid configurations", () => {
    expect(() => priceLine({ key: "a", unitPrice: nle(100), quantity: 0 })).toThrow(PricingError);
    expect(() => priceLine({ key: "a", unitPrice: nle(100), quantity: 51 })).toThrow(PricingError);
    expect(() => priceLine({ key: "a", unitPrice: nle(100), quantity: 1.5 })).toThrow(PricingError);
    expect(() => priceLine({ key: "a", unitPrice: -1, quantity: 1 })).toThrow();
    expect(() =>
      priceLine({ key: "a", unitPrice: 1, quantity: 1, extras: [{ unitPrice: 1, quantity: 0 }] }),
    ).toThrow(PricingError);
  });
});

describe("promotions", () => {
  it("applies percentage discounts rounded down", () => {
    expect(
      evaluatePromotion({ code: "X", type: "percent", value: 10, minSubtotal: 0 }, 33_333),
    ).toEqual({ ok: true, discount: 3_333 });
  });
  it("caps fixed discounts at the subtotal", () => {
    expect(
      evaluatePromotion({ code: "X", type: "fixed", value: nle(500), minSubtotal: 0 }, nle(300)),
    ).toEqual({ ok: true, discount: nle(300) });
  });
  it("enforces minimum spend", () => {
    expect(
      evaluatePromotion(
        { code: "X", type: "fixed", value: nle(50), minSubtotal: nle(500) },
        nle(300),
      ).ok,
    ).toBe(false);
  });
});

describe("discount allocation", () => {
  it("sums exactly to the discount", () => {
    const parts = allocateDiscount([nle(550), nle(350), nle(100)], nle(100));
    expect(parts.reduce((a, b) => a + b, 0)).toBe(nle(100));
    expect(parts).toEqual([5_500, 3_500, 1_000]);
  });
  it("distributes remainders deterministically", () => {
    const parts = allocateDiscount([100, 100, 100], 100);
    expect(parts).toEqual([34, 33, 33]);
    expect(allocateDiscount([1, 1, 1], 2)).toEqual([1, 1, 0]);
  });
  it("handles zero and over-large discounts", () => {
    expect(allocateDiscount([100, 200], 0)).toEqual([0, 0]);
    expect(allocateDiscount([0, 0], 50)).toEqual([0, 0]);
    expect(allocateDiscount([100, 200], 999)).toEqual([100, 200]);
  });
});

describe("order pricing", () => {
  it("reproduces the spec example totals", () => {
    const t = priceOrder(
      [
        {
          key: "pa",
          unitPrice: nle(550),
          quantity: 1,
          extras: [{ unitPrice: nle(150), quantity: 1 }],
        },
      ],
      { deliveryFee: nle(50) },
    );
    expect(t.subtotal).toBe(nle(700));
    expect(t.total).toBe(nle(750));
    expect(t.discount).toBe(0);
  });
  it("applies a promotion before delivery", () => {
    const t = priceOrder(
      [
        { key: "a", unitPrice: nle(550), quantity: 1 },
        { key: "b", unitPrice: nle(350), quantity: 1 },
      ],
      {
        deliveryFee: nle(50),
        promotion: { code: "WELCOME10", type: "percent", value: 10, minSubtotal: nle(300) },
      },
    );
    expect(t.discount).toBe(nle(90));
    expect(t.total).toBe(nle(860));
    expect(t.lines.map((l) => l.net)).toEqual([nle(495), nle(315)]);
  });
  it("ignores a promotion that does not qualify", () => {
    const t = priceOrder([{ key: "a", unitPrice: nle(250), quantity: 1 }], {
      promotion: { code: "BIG", type: "fixed", value: nle(50), minSubtotal: nle(500) },
    });
    expect(t.discount).toBe(0);
    expect(t.total).toBe(nle(250));
  });
});
