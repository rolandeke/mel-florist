"use server";

import { getEnv } from "@/config/env";
import { PaymentError, simulateMockOutcome } from "@/features/payments/services/payments";

const OUTCOMES = [
  "success",
  "failed",
  "cancelled",
  "expired",
  "pending",
  "underpaid",
  "duplicate",
] as const;
type Outcome = (typeof OUTCOMES)[number];

/**
 * The stand-in for a payment provider's hosted page. Demo/mock only: the
 * service refuses unless the mock provider is active, and live mode never
 * constructs the mock provider. The outcome travels through the same event
 * pipeline a real webhook would use; the redirect afterwards proves nothing.
 */
export async function mockCheckoutAction(
  sessionId: string,
  attemptReference: string,
  outcome: string,
): Promise<{ message?: string; returnUrl?: string }> {
  if (!getEnv().isDemo) return { message: "Simulated payments are not available." };
  if (!(OUTCOMES as readonly string[]).includes(outcome)) return { message: "Unknown outcome." };
  try {
    await simulateMockOutcome(sessionId, outcome as Outcome);
  } catch (err) {
    if (err instanceof PaymentError) return { message: err.message };
    throw err;
  }
  // The browser is sent back with a full navigation, exactly as a real provider would do it,
  // so the address bar ends on the order page rather than on this intermediate URL.
  return { returnUrl: `/api/payments/return?attempt=${encodeURIComponent(attemptReference)}` };
}
