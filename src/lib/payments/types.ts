import type { ProviderEvent } from "@/features/payments/domain/process-event";
import type { Money } from "@/lib/money";

export interface CreateCheckoutInput {
  attemptReference: string;
  orderReference: string;
  amount: Money;
  currency: "SLE";
  description: string;
  idempotencyKey: string;
  /** Where the provider sends the customer afterwards. Never proof of payment. */
  returnUrl: string;
  cancelUrl: string;
}

export interface CheckoutSession {
  sessionId: string;
  /** URL the customer is redirected to in order to pay. */
  redirectUrl: string;
  expiresAt?: Date;
}

export type SessionState = "pending" | "completed" | "cancelled" | "expired";

export type WebhookResult =
  | { ok: true; event: ProviderEvent | null; raw: Record<string, unknown> }
  | { ok: false; status: 400 | 401; reason: string };

export interface PaymentProvider {
  readonly name: "mock" | "monime";
  createCheckout(input: CreateCheckoutInput): Promise<CheckoutSession>;
  /** Authoritative status straight from the provider (reconciliation). */
  getSessionState(
    sessionId: string,
  ): Promise<{ state: SessionState; amount?: Money; currency?: string }>;
  /** Verifies the signature of a raw webhook body and maps it to a neutral event. */
  parseWebhook(rawBody: string, headers: Headers): Promise<WebhookResult>;
  /** Refund capability. Providers without a refund API return `unsupported`. */
  requestRefund(input: {
    providerRef: string;
    amount: Money;
  }): Promise<{ status: "completed" | "unsupported"; reference?: string }>;
}

export class PaymentProviderError extends Error {}
