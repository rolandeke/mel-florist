import "server-only";
import { randomUUID } from "node:crypto";
import type { CheckoutSession, CreateCheckoutInput, PaymentProvider, WebhookResult } from "./types";

/**
 * Simulated provider for the demonstration. It never contacts a network and
 * never moves money. Outcomes are chosen on the hosted-style page at
 * /checkout/mock/[session] or from the demo control panel, and are delivered
 * to the application through the same event pipeline a real webhook uses.
 */
export class MockPaymentProvider implements PaymentProvider {
  readonly name = "mock" as const;

  async createCheckout(_input: CreateCheckoutInput): Promise<CheckoutSession> {
    const sessionId = `mock_sess_${randomUUID().replace(/-/g, "").slice(0, 20)}`;
    return {
      sessionId,
      redirectUrl: `/checkout/mock/${sessionId}`,
      expiresAt: new Date(Date.now() + 30 * 60_000),
    };
  }

  async getSessionState(): Promise<{ state: "pending" }> {
    // The mock has no remote state: the application's own attempt row is the record.
    return { state: "pending" };
  }

  async parseWebhook(): Promise<WebhookResult> {
    return { ok: false, status: 400, reason: "The mock provider does not accept webhooks." };
  }

  async requestRefund(input: { providerRef: string }) {
    return {
      status: "completed" as const,
      reference: `mock_refund_${input.providerRef.slice(-8)}_${Date.now().toString(36)}`,
    };
  }
}
