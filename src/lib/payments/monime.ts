import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { ProviderEvent } from "@/features/payments/domain/process-event";
import {
  PaymentProviderError,
  type CheckoutSession,
  type CreateCheckoutInput,
  type PaymentProvider,
  type SessionState,
  type WebhookResult,
} from "./types";

/**
 * Monime adapter. Implements ONLY behaviour confirmed in docs/integrations/monime.md
 * (reviewed 2026-12-17, API release caph.2025-08-23): hosted Checkout Sessions,
 * session retrieval and HMAC webhook verification. Server-only; credentials are
 * passed in by the factory and never logged.
 *
 * Not yet exercised against Monime — live payments stay disabled until a test
 * token run has confirmed the open items listed in that document.
 */
export interface MonimeConfig {
  baseUrl: string;
  accessToken: string;
  spaceId: string;
  webhookSecret: string;
}

const API_VERSION = "caph.2025-08-23";
const PAST_TOLERANCE_S = 300;
const FUTURE_TOLERANCE_S = 60;

interface Envelope<T> {
  success: boolean;
  result?: T;
  error?: { code?: number; reason?: string; message?: string };
}
interface SessionResult {
  id: string;
  status: SessionState;
  redirectUrl?: string;
  expireTime?: string;
  lineItems?: { data?: { price?: { currency?: string; value?: number }; quantity?: number }[] };
}

export function verifyMonimeSignature(
  rawBody: string,
  header: string | null,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): boolean {
  if (!header) return false;
  const parts = Object.fromEntries(
    header.split(",").map((p) => {
      const i = p.indexOf("=");
      return [p.slice(0, i).trim(), p.slice(i + 1).trim()];
    }),
  );
  const t = Number(parts.t);
  const v1 = parts.v1;
  if (!Number.isInteger(t) || !v1) return false;
  if (nowSeconds - t > PAST_TOLERANCE_S || t - nowSeconds > FUTURE_TOLERANCE_S) return false;
  const expected = createHmac("sha256", secret).update(`${t}_${rawBody}`).digest();
  let received: Buffer;
  try {
    received = Buffer.from(v1, "base64");
  } catch {
    return false;
  }
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export class MonimePaymentProvider implements PaymentProvider {
  readonly name = "monime" as const;
  constructor(private readonly config: MonimeConfig) {}

  /** The API root, accepting a configured base URL with or without a trailing "/v1". */
  private get root(): string {
    return normaliseMonimeBaseUrl(this.config.baseUrl);
  }

  private async request<T>(
    method: "GET" | "POST",
    path: string,
    body?: unknown,
    idempotencyKey?: string,
  ): Promise<T> {
    const res = await fetch(`${this.root}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${this.config.accessToken}`,
        "Monime-Space-Id": this.config.spaceId,
        "Monime-Version": API_VERSION,
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
    const json = (await res.json().catch(() => null)) as Envelope<T> | null;
    if (!res.ok || !json?.success || !json.result) {
      // Only the provider's reason code is surfaced; never the request or credentials.
      throw new PaymentProviderError(
        `Monime request failed (${res.status}${json?.error?.reason ? `: ${json.error.reason}` : ""}).`,
      );
    }
    return json.result;
  }

  async createCheckout(input: CreateCheckoutInput): Promise<CheckoutSession> {
    const result = await this.request<SessionResult>(
      "POST",
      "/v1/checkout-sessions",
      {
        name: input.description.slice(0, 150),
        // Monime derives the total from line items, so a deposit or balance is one line.
        lineItems: [
          {
            type: "custom",
            name: input.description.slice(0, 100),
            price: { currency: input.currency, value: input.amount },
            quantity: 1,
            reference: input.attemptReference,
          },
        ],
        reference: input.attemptReference,
        successUrl: input.returnUrl,
        cancelUrl: input.cancelUrl,
        metadata: { order_ref: input.orderReference, attempt_ref: input.attemptReference },
      },
      input.idempotencyKey,
    );
    if (!result.redirectUrl)
      throw new PaymentProviderError("Monime did not return a checkout URL.");
    return {
      sessionId: result.id,
      redirectUrl: result.redirectUrl,
      expiresAt: result.expireTime ? new Date(result.expireTime) : undefined,
    };
  }

  async getSessionState(sessionId: string) {
    const result = await this.request<SessionResult>(
      "GET",
      `/v1/checkout-sessions/${encodeURIComponent(sessionId)}`,
    );
    const item = result.lineItems?.data?.[0];
    return {
      state: result.status,
      amount:
        typeof item?.price?.value === "number"
          ? item.price.value * (item.quantity ?? 1)
          : undefined,
      currency: item?.price?.currency,
    };
  }

  async parseWebhook(rawBody: string, headers: Headers): Promise<WebhookResult> {
    if (
      !verifyMonimeSignature(rawBody, headers.get("monime-signature"), this.config.webhookSecret)
    ) {
      return { ok: false, status: 401, reason: "Invalid signature." };
    }
    let payload: {
      event?: { id?: string; name?: string };
      object?: { id?: string };
      data?: Record<string, unknown>;
    };
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return { ok: false, status: 400, reason: "Body is not valid JSON." };
    }
    const eventId = payload.event?.id;
    const name = payload.event?.name;
    const sessionId = payload.object?.id;
    if (!eventId || !name || !sessionId)
      return { ok: false, status: 400, reason: "Unexpected payload shape." };

    const map: Record<string, ProviderEvent["type"]> = {
      "checkout_session.completed": "succeeded",
      "checkout_session.cancelled": "cancelled",
      "checkout_session.expired": "expired",
    };
    const type = map[name];
    if (!type) return { ok: true, event: null, raw: payload as Record<string, unknown> };

    const event: ProviderEvent = {
      provider: "monime",
      eventId,
      type,
      sessionId,
      providerRef: sessionId,
    };
    if (type === "succeeded") {
      // The webhook sample does not carry our reference or a trusted amount, so the
      // session is re-fetched and the amount taken from Monime's own record.
      const state = await this.getSessionState(sessionId);
      if (state.state !== "completed")
        return { ok: true, event: null, raw: payload as Record<string, unknown> };
      event.amount = state.amount;
      event.currency = state.currency;
    }
    return { ok: true, event, raw: payload as Record<string, unknown> };
  }

  async requestRefund() {
    // Monime exposes no refund endpoint; refunds are issued in the Monime dashboard.
    return { status: "unsupported" as const };
  }
}

/** "https://api.monime.io", "https://api.monime.io/" and "https://api.monime.io/v1" all mean the same root. */
export function normaliseMonimeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, "").replace(/\/v1$/, "");
}
