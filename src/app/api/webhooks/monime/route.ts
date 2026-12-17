import { NextResponse, type NextRequest } from "next/server";
import { getEnv } from "@/config/env";
import { handleProviderEvent } from "@/features/payments/services/payments";
import { getPaymentProvider } from "@/lib/payments";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Monime webhook receiver. The raw body is verified against the signing
 * secret before anything is parsed. Verified events are stored and processed
 * idempotently; an event we cannot match is recorded and flagged rather than
 * dropped. Payloads are never logged.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const env = getEnv();
  if (env.PAYMENT_MODE !== "monime" || !env.ENABLE_LIVE_PAYMENTS)
    return new NextResponse(null, { status: 404 });

  const raw = await request.text();
  if (raw.length > 100_000)
    return NextResponse.json({ error: "Payload too large." }, { status: 413 });

  const parsed = await getPaymentProvider().parseWebhook(raw, request.headers);
  if (!parsed.ok) return NextResponse.json({ error: "Rejected." }, { status: parsed.status });
  if (!parsed.event) return NextResponse.json({ received: true, handled: false });

  try {
    const result = await handleProviderEvent(parsed.event, parsed.raw);
    return NextResponse.json({ received: true, outcome: result.outcome });
  } catch {
    // A 5xx asks the provider to retry; processing is idempotent.
    return NextResponse.json({ error: "Temporarily unable to process." }, { status: 500 });
  }
}
