import type { OrderStatus } from "@/features/orders/domain/types";

/** Display helpers for the operations screens. Shop time is Africa/Freetown (UTC+0 all year). */

const dateTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
const dateOnly = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
  year: "numeric",
});

export const formatDateTime = (d: Date): string => dateTime.format(d);
export const formatDate = (d: Date): string => dateOnly.format(d);

/** First value of a search parameter, trimmed and length-limited. */
export function param(value: string | string[] | undefined, max = 80): string {
  const first = Array.isArray(value) ? value[0] : value;
  return (first ?? "").trim().slice(0, max);
}

export function pageParam(value: string | string[] | undefined): number {
  const n = Number.parseInt(param(value, 6), 10);
  return Number.isSafeInteger(n) && n > 0 ? Math.min(n, 5000) : 1;
}

export const isDateParam = (value: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

const METHOD_LABELS: Record<string, string> = {
  mock: "Mock provider (demo)",
  monime: "Monime",
  offline_cash: "Offline · cash",
  offline_mobile_money: "Offline · mobile money",
  offline_bank: "Offline · bank transfer",
};
/** Offline payments are always labelled offline — never as a provider. */
export const methodLabel = (method: string): string => METHOD_LABELS[method] ?? method;
export const isOfflineMethod = (method: string): boolean => method.startsWith("offline_");

export const PURPOSE_LABELS: Record<string, string> = {
  initial: "Initial payment",
  balance: "Balance payment",
  additional: "Additional payment",
};

export const ATTEMPT_STATUS_LABELS: Record<string, string> = {
  CREATED: "Created",
  PENDING: "Pending",
  SUCCEEDED: "Succeeded",
  FAILED: "Failed",
  CANCELLED: "Cancelled",
  EXPIRED: "Expired",
};

export const DEPOSIT_RULE_LABELS: Record<string, string> = {
  default: "standard rate",
  product: "product rate",
  category: "category rate",
  custom_bouquet: "custom bouquet rate",
  same_day: "same-day rate",
};

/** Button wording for each status a member of staff can move an order to. */
export const TRANSITION_LABELS: Partial<Record<OrderStatus, string>> = {
  AWAITING_CONFIRMATION: "Reinstate order",
  CONFIRMED: "Confirm order",
  DECLINED: "Decline order",
  PREPARING: "Start preparing",
  READY_FOR_PICKUP: "Mark ready for pickup",
  READY_FOR_DISPATCH: "Mark ready for dispatch",
  OUT_FOR_DELIVERY: "Record dispatch",
  DELIVERED: "Record delivered",
  COLLECTED: "Record collection",
  COMPLETED: "Complete order",
  CANCELLED: "Cancel order",
};

export const fulfilmentLabel = (fulfilment: string): string =>
  fulfilment === "delivery" ? "Delivery" : "Collection";

/** Builds a link that keeps the current filters and changes the given keys. */
export function withParams(
  base: string,
  current: Record<string, string | number | undefined>,
  changes: Record<string, string | number | undefined> = {},
): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...current, ...changes })) {
    if (value === undefined || value === "" || (key === "page" && Number(value) <= 1)) continue;
    query.set(key, String(value));
  }
  const text = query.toString();
  return text ? `${base}?${text}` : base;
}
