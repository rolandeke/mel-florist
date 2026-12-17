import type { Money } from "@/lib/money";

export const ORDER_STATUSES = [
  "DRAFT",
  "AWAITING_PAYMENT",
  "AWAITING_CONFIRMATION",
  "CONFIRMED",
  "PREPARING",
  "READY_FOR_PICKUP",
  "READY_FOR_DISPATCH",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "COLLECTED",
  "COMPLETED",
  "DECLINED",
  "CANCELLED",
  "EXPIRED",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = [
  "UNPAID",
  "PENDING",
  "PARTIALLY_PAID",
  "DEPOSIT_PAID",
  "FULLY_PAID",
  "REFUND_PENDING",
  "PARTIALLY_REFUNDED",
  "REFUNDED",
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export type Fulfilment = "collection" | "delivery";
export type DeliveryType = "scheduled" | "same_day" | "express";
export type Actor = "customer" | "staff" | "system";

export interface PurchaserSnapshot {
  name: string;
  phone: string;
  whatsapp?: string | null;
  email?: string | null;
}

export interface RecipientSnapshot {
  name: string;
  phone?: string | null;
  address?: string | null;
  area?: string | null;
  landmark?: string | null;
  instructions?: string | null;
  locationPin?: string | null;
}

export interface OrderPreferences {
  hidePrices: boolean;
  unsignedCard: boolean;
  senderPrivate: boolean;
  contactPurchaserFirst: boolean;
}

export interface CustomisationSnapshot {
  wrap?: { slug: string; name: string; priceDelta: Money } | null;
  ribbon?: { slug: string; name: string } | null;
  /** Bouquet-builder composition, when the line is a designed bouquet. */
  stems?: { flower: string; colour: string; quantity: number; unitPrice: Money }[];
  notes?: string | null;
}

export interface ExtraSnapshot {
  id: string;
  slug: string;
  name: string;
  unitPrice: Money;
  quantity: number;
}

export interface CardSnapshot {
  design: string;
  recipientName: string;
  message: string;
  senderName: string;
  anonymous: boolean;
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  DRAFT: "Draft",
  AWAITING_PAYMENT: "Awaiting payment",
  AWAITING_CONFIRMATION: "Awaiting confirmation",
  CONFIRMED: "Confirmed",
  PREPARING: "Preparing",
  READY_FOR_PICKUP: "Ready for pickup",
  READY_FOR_DISPATCH: "Ready for dispatch",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  COLLECTED: "Collected",
  COMPLETED: "Completed",
  DECLINED: "Declined",
  CANCELLED: "Cancelled",
  EXPIRED: "Expired",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  UNPAID: "Unpaid",
  PENDING: "Payment pending",
  PARTIALLY_PAID: "Partially paid",
  DEPOSIT_PAID: "Deposit paid",
  FULLY_PAID: "Paid in full",
  REFUND_PENDING: "Refund pending",
  PARTIALLY_REFUNDED: "Partially refunded",
  REFUNDED: "Refunded",
};
