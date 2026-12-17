/**
 * Money is always an integer number of minor units (cents) of SLE.
 * NLe 550 === 55_000. No floating-point arithmetic is used for
 * authoritative calculations; percentages use integer maths with
 * explicit rounding direction.
 */
export type Money = number;

export const CURRENCY = "SLE" as const;
export const MINOR_PER_MAJOR = 100;

export class MoneyError extends Error {}

export function assertMoney(value: unknown, label = "amount"): asserts value is Money {
  if (typeof value !== "number" || !Number.isSafeInteger(value)) {
    throw new MoneyError(`${label} must be a safe integer number of minor units.`);
  }
}

export function assertNonNegative(value: unknown, label = "amount"): asserts value is Money {
  assertMoney(value, label);
  if (value < 0) throw new MoneyError(`${label} must not be negative.`);
}

/** Whole leones → minor units. `nle(550)` → 55000. */
export function nle(major: number): Money {
  if (!Number.isSafeInteger(major)) throw new MoneyError("nle() expects a whole number of leones.");
  return major * MINOR_PER_MAJOR;
}

export function addMoney(...values: Money[]): Money {
  let total = 0;
  for (const v of values) {
    assertMoney(v);
    total += v;
  }
  assertMoney(total, "sum");
  return total;
}

export function multiplyMoney(amount: Money, quantity: number): Money {
  assertMoney(amount);
  if (!Number.isSafeInteger(quantity) || quantity < 0) {
    throw new MoneyError("quantity must be a non-negative integer.");
  }
  const result = amount * quantity;
  assertMoney(result, "product");
  return result;
}

/**
 * `percent`% of `amount`, rounded UP to the next minor unit.
 * Used for required deposits so the business is never short by a fraction.
 */
export function percentOfCeil(amount: Money, percent: number): Money {
  assertNonNegative(amount);
  assertPercent(percent);
  return Math.ceil((amount * percent) / 100);
}

/** `percent`% of `amount`, rounded DOWN. Used for discounts (never over-discount). */
export function percentOfFloor(amount: Money, percent: number): Money {
  assertNonNegative(amount);
  assertPercent(percent);
  return Math.floor((amount * percent) / 100);
}

export function assertPercent(percent: unknown): asserts percent is number {
  if (typeof percent !== "number" || !Number.isInteger(percent) || percent < 0 || percent > 100) {
    throw new MoneyError("percentage must be an integer between 0 and 100.");
  }
}

/** "NLe 1,200" or "NLe 1,200.50". Minor units are shown only when non-zero. */
export function formatMoney(amount: Money): string {
  assertMoney(amount);
  const negative = amount < 0;
  const abs = Math.abs(amount);
  const major = Math.trunc(abs / MINOR_PER_MAJOR);
  const minor = abs % MINOR_PER_MAJOR;
  const grouped = String(major).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const text = minor === 0 ? grouped : `${grouped}.${String(minor).padStart(2, "0")}`;
  return `${negative ? "−" : ""}NLe ${text}`;
}

/**
 * Parses customer-entered amounts such as "400", "1,200" or "399.50"
 * into minor units without using floats. Returns null when invalid.
 */
export function parseMoneyInput(input: string): Money | null {
  const cleaned = input.replace(/[\s,]/g, "").replace(/^NLe/i, "");
  const match = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!match) return null;
  const major = Number(match[1]);
  const minor = Number((match[2] ?? "").padEnd(2, "0"));
  return major * MINOR_PER_MAJOR + minor;
}
