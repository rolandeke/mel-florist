import {
  addMoney,
  assertNonNegative,
  multiplyMoney,
  percentOfFloor,
  type Money,
} from "@/lib/money";

export interface PricedExtraInput {
  unitPrice: Money;
  quantity: number;
}

export interface LineInput {
  key: string;
  unitPrice: Money;
  /** Wrap surcharge per bouquet. */
  wrapDelta?: Money;
  quantity: number;
  /** Extras are per line (not multiplied by bouquet quantity). */
  extras?: PricedExtraInput[];
}

export interface PricedLine {
  key: string;
  bouquetTotal: Money;
  extrasTotal: Money;
  lineTotal: Money;
}

export class PricingError extends Error {}

export function priceLine(line: LineInput): PricedLine {
  assertNonNegative(line.unitPrice, "unit price");
  assertNonNegative(line.wrapDelta ?? 0, "wrap surcharge");
  if (!Number.isSafeInteger(line.quantity) || line.quantity < 1 || line.quantity > 50) {
    throw new PricingError("Quantity must be between 1 and 50.");
  }
  const bouquetTotal = multiplyMoney(addMoney(line.unitPrice, line.wrapDelta ?? 0), line.quantity);
  const extrasTotal = addMoney(
    ...(line.extras ?? []).map((e) => {
      assertNonNegative(e.unitPrice, "extra price");
      if (!Number.isSafeInteger(e.quantity) || e.quantity < 1) {
        throw new PricingError("Extra quantity must be at least 1.");
      }
      return multiplyMoney(e.unitPrice, e.quantity);
    }),
  );
  return {
    key: line.key,
    bouquetTotal,
    extrasTotal,
    lineTotal: addMoney(bouquetTotal, extrasTotal),
  };
}

export interface Promotion {
  code: string;
  type: "percent" | "fixed";
  /** Percent (1–100) or fixed amount in minor units. */
  value: number;
  minSubtotal: Money;
}

export type PromotionCheck = { ok: true; discount: Money } | { ok: false; message: string };

export function evaluatePromotion(promo: Promotion, subtotal: Money): PromotionCheck {
  if (subtotal < promo.minSubtotal) {
    return { ok: false, message: "Your bag does not yet meet the minimum spend for this code." };
  }
  const raw = promo.type === "percent" ? percentOfFloor(subtotal, promo.value) : promo.value;
  return { ok: true, discount: Math.min(raw, subtotal) };
}

/**
 * Spreads an order-level discount across lines in proportion to their value
 * (largest-remainder method) so that line deposits are calculated on amounts
 * after discount and the parts always sum exactly to the discount.
 */
export function allocateDiscount(lineTotals: Money[], discount: Money): Money[] {
  assertNonNegative(discount, "discount");
  const subtotal = addMoney(...lineTotals);
  if (discount === 0 || subtotal === 0) return lineTotals.map(() => 0);
  const capped = Math.min(discount, subtotal);
  const shares = lineTotals.map((t) => {
    const exact = t * capped;
    return { floor: Math.floor(exact / subtotal), remainder: exact % subtotal };
  });
  let left = capped - shares.reduce((s, x) => s + x.floor, 0);
  const order = shares
    .map((s, i) => ({ i, remainder: s.remainder }))
    .sort((a, b) => b.remainder - a.remainder || a.i - b.i);
  const result = shares.map((s) => s.floor);
  for (const { i } of order) {
    if (left <= 0) break;
    result[i]! += 1;
    left -= 1;
  }
  return result;
}

export interface OrderTotals {
  lines: (PricedLine & { discount: Money; net: Money })[];
  subtotal: Money;
  discount: Money;
  deliveryFee: Money;
  total: Money;
}

export function priceOrder(
  lines: LineInput[],
  options: { deliveryFee?: Money; promotion?: Promotion | null } = {},
): OrderTotals {
  const priced = lines.map(priceLine);
  const subtotal = addMoney(...priced.map((l) => l.lineTotal));
  const deliveryFee = options.deliveryFee ?? 0;
  assertNonNegative(deliveryFee, "delivery fee");
  let discount = 0;
  if (options.promotion) {
    const check = evaluatePromotion(options.promotion, subtotal);
    if (check.ok) discount = check.discount;
  }
  const allocation = allocateDiscount(
    priced.map((l) => l.lineTotal),
    discount,
  );
  return {
    lines: priced.map((l, i) => ({
      ...l,
      discount: allocation[i] ?? 0,
      net: l.lineTotal - (allocation[i] ?? 0),
    })),
    subtotal,
    discount,
    deliveryFee,
    total: subtotal - discount + deliveryFee,
  };
}
