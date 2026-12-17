import { addMoney, assertNonNegative, formatMoney, percentOfCeil, type Money } from "@/lib/money";
import type {
  DepositInput,
  DepositLineInput,
  DepositLineResult,
  DepositResult,
  DepositRule,
  PaymentPolicyConfig,
} from "./types";

export class PolicyError extends Error {}

const isPercent = (n: unknown): n is number =>
  typeof n === "number" && Number.isInteger(n) && n > 0 && n <= 100;

/** Validates an admin-submitted policy. Returns a list of human-readable problems. */
export function validatePolicy(policy: PaymentPolicyConfig): string[] {
  const problems: string[] = [];
  if (!isPercent(policy.defaultDepositPercent)) {
    problems.push(
      "The default deposit must be a whole percentage greater than 0 and no more than 100.",
    );
  }
  if (!isPercent(policy.customBouquetDepositPercent)) {
    problems.push("The custom bouquet deposit must be between 1% and 100%.");
  }
  if (!isPercent(policy.sameDayDepositPercent)) {
    problems.push("The same-day deposit must be between 1% and 100%.");
  }
  if (!Number.isSafeInteger(policy.minimumDepositAmount) || policy.minimumDepositAmount < 0) {
    problems.push("The minimum deposit amount cannot be negative.");
  }
  if (
    !Number.isInteger(policy.paymentExpiryMinutes) ||
    policy.paymentExpiryMinutes < 5 ||
    policy.paymentExpiryMinutes > 24 * 60
  ) {
    problems.push("Payment sessions must expire after between 5 minutes and 24 hours.");
  }
  if (
    !Number.isInteger(policy.balanceDueHoursBefore) ||
    policy.balanceDueHoursBefore < 0 ||
    policy.balanceDueHoursBefore > 14 * 24
  ) {
    problems.push("The balance deadline must be between 0 hours and 14 days before fulfilment.");
  }
  return problems;
}

/**
 * Deterministic rule: every percentage that applies to a line is collected
 * and the HIGHEST one wins. Ties keep the first in this order:
 * same-day → custom bouquet → product → category → default.
 */
export function resolveLinePercent(
  line: DepositLineInput,
  sameDay: boolean,
  policy: PaymentPolicyConfig,
): { percent: number; rule: DepositRule } {
  const candidates: { percent: number; rule: DepositRule }[] = [];
  if (sameDay) candidates.push({ percent: policy.sameDayDepositPercent, rule: "same_day" });
  if (line.isCustom) {
    candidates.push({ percent: policy.customBouquetDepositPercent, rule: "custom_bouquet" });
  }
  if (isPercent(line.productDepositPercent)) {
    candidates.push({ percent: line.productDepositPercent, rule: "product" });
  }
  if (isPercent(line.categoryDepositPercent)) {
    candidates.push({ percent: line.categoryDepositPercent, rule: "category" });
  }
  candidates.push({ percent: policy.defaultDepositPercent, rule: "default" });

  let best = candidates[0]!;
  for (const c of candidates) if (c.percent > best.percent) best = c;
  return best;
}

/**
 * Calculates the mandatory minimum initial payment.
 *
 * 1. highest applicable percentage per eligible line
 * 2. line-level deposit, rounded UP to the minor unit
 * 3. + charges required in full upfront (delivery fee when configured;
 *    otherwise the fee is deposit-eligible at the default/same-day rate)
 * 4. minimum payment floor
 * 5. never more than the order total
 * 6. minus previously verified payments
 */
export function calculateDeposit(input: DepositInput): DepositResult {
  const { policy, sameDay } = input;
  const problems = validatePolicy(policy);
  if (problems.length > 0) throw new PolicyError(problems.join(" "));
  assertNonNegative(input.deliveryFee, "delivery fee");
  const previouslyPaid = input.previouslyPaid ?? 0;
  assertNonNegative(previouslyPaid, "previously paid");

  const lines: DepositLineResult[] = input.lines.map((line) => {
    assertNonNegative(line.amount, `amount for ${line.label}`);
    const { percent, rule } = resolveLinePercent(line, sameDay, policy);
    return {
      key: line.key,
      label: line.label,
      amount: line.amount,
      percent,
      rule,
      requiredDeposit: percentOfCeil(line.amount, percent),
    };
  });

  const merchandiseTotal = addMoney(...lines.map((l) => l.amount));
  const merchandiseDeposit = addMoney(...lines.map((l) => l.requiredDeposit));

  const deliveryPercent = sameDay
    ? Math.max(policy.sameDayDepositPercent, policy.defaultDepositPercent)
    : policy.defaultDepositPercent;
  const deliveryDueNow = policy.deliveryFeeUpfront
    ? input.deliveryFee
    : percentOfCeil(input.deliveryFee, deliveryPercent);

  const total = addMoney(merchandiseTotal, input.deliveryFee);
  let minimumDue = addMoney(merchandiseDeposit, deliveryDueNow);
  let floorApplied = false;
  if (total > 0 && minimumDue < policy.minimumDepositAmount) {
    minimumDue = policy.minimumDepositAmount;
    floorApplied = true;
  }
  if (minimumDue > total) minimumDue = total;

  const outstanding = Math.max(0, total - previouslyPaid);
  const remainingRequired = Math.min(outstanding, Math.max(0, minimumDue - previouslyPaid));
  const headlinePercent = lines.reduce((max, l) => Math.max(max, l.percent), 0) || deliveryPercent;

  return {
    lines,
    merchandiseTotal,
    merchandiseDeposit,
    deliveryFee: input.deliveryFee,
    deliveryDueNow,
    floorApplied,
    total,
    minimumDue,
    previouslyPaid,
    remainingRequired,
    outstanding,
    headlinePercent,
  };
}

export type PaymentChoice = "full" | "minimum" | "custom";

export interface PaymentOption {
  choice: PaymentChoice;
  amount: Money;
  remainingAfter: Money;
  label: string;
}

/** The choices offered on the payment step, driven entirely by policy. */
export function buildPaymentOptions(
  result: Pick<DepositResult, "remainingRequired" | "outstanding" | "headlinePercent">,
  policy: PaymentPolicyConfig,
): { options: PaymentOption[]; customRange: { min: Money; max: Money } | null } {
  const { remainingRequired: min, outstanding: max } = result;
  const options: PaymentOption[] = [];
  if (max === 0) return { options, customRange: null };

  const fullIsMandatory = min >= max;
  if (fullIsMandatory || policy.allowFullPayment) {
    options.push({ choice: "full", amount: max, remainingAfter: 0, label: "Pay in full" });
  }
  if (!fullIsMandatory && min > 0) {
    options.push({
      choice: "minimum",
      amount: min,
      remainingAfter: max - min,
      label: `Pay a ${result.headlinePercent}% deposit`,
    });
  }
  const customRange =
    !fullIsMandatory && policy.allowCustomAmount && max - min > 1 ? { min, max } : null;
  return { options, customRange };
}

export type AmountValidation =
  | { ok: true; amount: Money; remainingAfter: Money }
  | {
      ok: false;
      code: "invalid" | "below_minimum" | "above_total" | "not_allowed";
      message: string;
    };

/**
 * Server-side validation of the amount a customer asks to pay now.
 * `minimum` is the amount still required; `outstanding` the amount still owed.
 */
export function validatePaymentAmount(
  amount: unknown,
  ctx: { minimum: Money; outstanding: Money; policy: PaymentPolicyConfig },
): AmountValidation {
  if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount <= 0) {
    return { ok: false, code: "invalid", message: "Please enter a valid payment amount." };
  }
  const { minimum, outstanding, policy } = ctx;
  if (outstanding <= 0) {
    return { ok: false, code: "above_total", message: "This order has no outstanding balance." };
  }
  if (amount > outstanding) {
    return {
      ok: false,
      code: "above_total",
      message: `The most you can pay is ${formatMoney(outstanding)}, the amount outstanding on this order.`,
    };
  }
  if (amount < minimum) {
    return {
      ok: false,
      code: "below_minimum",
      message: `A minimum payment of ${formatMoney(minimum)} is required to secure this order.`,
    };
  }
  const isMinimum = amount === minimum;
  const isFull = amount === outstanding;
  if (isFull && !isMinimum && !policy.allowFullPayment) {
    return {
      ok: false,
      code: "not_allowed",
      message: `Please pay the required amount of ${formatMoney(minimum)}.`,
    };
  }
  if (!isFull && !isMinimum && !policy.allowCustomAmount) {
    return {
      ok: false,
      code: "not_allowed",
      message: `Please choose either ${formatMoney(minimum)} or the full ${formatMoney(outstanding)}.`,
    };
  }
  return { ok: true, amount, remainingAfter: outstanding - amount };
}
