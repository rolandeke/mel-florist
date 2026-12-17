import "server-only";
import { getEnv, type AppEnv } from "@/config/env";
import { MockPaymentProvider } from "./mock";
import { MonimePaymentProvider } from "./monime";
import type { PaymentProvider } from "./types";

let provider: PaymentProvider | undefined;

/**
 * Selects the provider from validated configuration. Live mode can only ever
 * resolve to Monime: env validation refuses to start otherwise, and the guard
 * here is a second line of defence against a simulated success in production.
 */
/**
 * False while the shop runs live with online payment still switched off
 * (ENABLE_LIVE_PAYMENTS is not "true"): orders cannot be paid for online yet.
 */
export function onlinePaymentsOpen(env: AppEnv = getEnv()): boolean {
  return env.PAYMENT_MODE === "monime" ? env.ENABLE_LIVE_PAYMENTS : !env.isLive;
}

export function getPaymentProvider(): PaymentProvider {
  if (provider) return provider;
  const env = getEnv();
  if (env.PAYMENT_MODE === "monime") {
    if (!env.ENABLE_LIVE_PAYMENTS) throw new Error("Monime payments are not enabled.");
    provider = new MonimePaymentProvider({
      baseUrl: env.MONIME_API_BASE_URL || "https://api.monime.io",
      accessToken: env.MONIME_ACCESS_TOKEN!,
      spaceId: env.MONIME_SPACE_ID!,
      webhookSecret: env.MONIME_WEBHOOK_SECRET!,
    });
  } else {
    if (env.isLive) throw new Error("The mock payment provider cannot be used in live mode.");
    provider = new MockPaymentProvider();
  }
  return provider;
}

export type { PaymentProvider } from "./types";
