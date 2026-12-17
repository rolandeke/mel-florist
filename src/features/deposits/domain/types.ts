import type { Money } from "@/lib/money";

/** Admin-configurable payment policy (stored versioned in payment_policies). */
export interface PaymentPolicyConfig {
  /** Mandatory minimum initial payment, 1–100. 100 = full payment required. */
  defaultDepositPercent: number;
  customBouquetDepositPercent: number;
  sameDayDepositPercent: number;
  /** When true the whole delivery fee is collected with the initial payment. */
  deliveryFeeUpfront: boolean;
  allowFullPayment: boolean;
  /** Customer may choose an amount between the minimum and the total. */
  allowCustomAmount: boolean;
  /** Floor for the initial payment (minor units). 0 = none. */
  minimumDepositAmount: Money;
  paymentExpiryMinutes: number;
  /** Balance must be settled this many hours before fulfilment. */
  balanceDueHoursBefore: number;
  balanceReminders: boolean;
  balanceRequiredBeforeDispatch: boolean;
  /** Collection orders may settle the balance at the shop on pickup. */
  allowBalanceAtPickup: boolean;
  refundPolicy: string;
}

export type DepositRule = "default" | "product" | "category" | "custom_bouquet" | "same_day";

export interface DepositLineInput {
  key: string;
  label: string;
  /** Line amount after discounts, minor units. */
  amount: Money;
  productDepositPercent?: number | null;
  categoryDepositPercent?: number | null;
  isCustom?: boolean;
}

export interface DepositInput {
  lines: DepositLineInput[];
  deliveryFee: Money;
  sameDay: boolean;
  policy: PaymentPolicyConfig;
  /** Verified qualifying payments already received (net of refunds). */
  previouslyPaid?: Money;
}

export interface DepositLineResult {
  key: string;
  label: string;
  amount: Money;
  percent: number;
  rule: DepositRule;
  requiredDeposit: Money;
}

export interface DepositResult {
  lines: DepositLineResult[];
  merchandiseTotal: Money;
  merchandiseDeposit: Money;
  deliveryFee: Money;
  /** Portion of the delivery fee required with the initial payment. */
  deliveryDueNow: Money;
  floorApplied: boolean;
  total: Money;
  /** Minimum initial payment for the whole order. */
  minimumDue: Money;
  previouslyPaid: Money;
  /** Still required now to satisfy the minimum (0 once met). */
  remainingRequired: Money;
  /** Total − previously paid. */
  outstanding: Money;
  /** Highest percentage applied (for display, e.g. "50% deposit"). */
  headlinePercent: number;
}

/** Stored immutably on each order when it is created. */
export interface PolicySnapshot {
  policyVersion: number;
  config: PaymentPolicyConfig;
  lines: DepositLineResult[];
  deliveryDueNow: Money;
  floorApplied: boolean;
  minimumDue: Money;
  total: Money;
  headlinePercent: number;
  sameDay: boolean;
  capturedAt: string;
}

export const DEMO_POLICY: PaymentPolicyConfig = {
  defaultDepositPercent: 50,
  customBouquetDepositPercent: 70,
  sameDayDepositPercent: 100,
  deliveryFeeUpfront: true,
  allowFullPayment: true,
  allowCustomAmount: true,
  minimumDepositAmount: 0,
  paymentExpiryMinutes: 30,
  balanceDueHoursBefore: 2,
  balanceReminders: true,
  balanceRequiredBeforeDispatch: true,
  allowBalanceAtPickup: true,
  refundPolicy:
    "Deposits secure your flowers and the florist's time. Orders cancelled before preparation begins are refunded in full; once preparation has started the deposit is non-refundable. Refunds are reviewed by the shop and returned by the original payment method where possible.",
};
