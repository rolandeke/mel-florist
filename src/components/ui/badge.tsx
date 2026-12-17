import { cn } from "@/lib/utils/cn";
import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  type OrderStatus,
  type PaymentStatus,
} from "@/features/orders/domain/types";

type Tone = "neutral" | "success" | "warning" | "error" | "info" | "brand";
const TONES: Record<Tone, string> = {
  neutral: "bg-muted-surface text-foreground border-border",
  success: "bg-success-surface text-success border-success/25",
  warning: "bg-warning-surface text-warning border-warning/25",
  error: "bg-error-surface text-error border-error/25",
  info: "bg-blush-soft text-wine border-blush",
  brand: "bg-primary text-primary-foreground border-primary",
};

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: Tone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const ORDER_TONE: Record<OrderStatus, Tone> = {
  DRAFT: "neutral",
  AWAITING_PAYMENT: "warning",
  AWAITING_CONFIRMATION: "warning",
  CONFIRMED: "info",
  PREPARING: "info",
  READY_FOR_PICKUP: "success",
  READY_FOR_DISPATCH: "success",
  OUT_FOR_DELIVERY: "info",
  DELIVERED: "success",
  COLLECTED: "success",
  COMPLETED: "success",
  DECLINED: "error",
  CANCELLED: "neutral",
  EXPIRED: "neutral",
};
const PAYMENT_TONE: Record<PaymentStatus, Tone> = {
  UNPAID: "warning",
  PENDING: "warning",
  PARTIALLY_PAID: "warning",
  DEPOSIT_PAID: "info",
  FULLY_PAID: "success",
  REFUND_PENDING: "warning",
  PARTIALLY_REFUNDED: "neutral",
  REFUNDED: "neutral",
};

/** Status is always conveyed by text, never colour alone. */
export function OrderStatusBadge({ status }: { status: string }) {
  const s = status as OrderStatus;
  return <Badge tone={ORDER_TONE[s] ?? "neutral"}>{ORDER_STATUS_LABELS[s] ?? status}</Badge>;
}
export function PaymentStatusBadge({ status }: { status: string }) {
  const s = status as PaymentStatus;
  return <Badge tone={PAYMENT_TONE[s] ?? "neutral"}>{PAYMENT_STATUS_LABELS[s] ?? status}</Badge>;
}

/** Marks imagery or content that is not a verified photograph / genuine review. */
export function IllustrativeTag({
  children = "Illustrative",
  className,
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "text-wine ring-border inline-flex items-center rounded-sm bg-white/90 px-2 py-0.5 text-[0.68rem] font-medium tracking-wide uppercase ring-1",
        className,
      )}
    >
      {children}
    </span>
  );
}
