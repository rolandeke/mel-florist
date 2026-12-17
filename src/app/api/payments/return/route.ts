import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db/client";
import { reconcileAttempt } from "@/features/payments/services/payments";

export const dynamic = "force-dynamic";

/**
 * Where a payment provider sends the customer afterwards. Arriving here is
 * NOT proof of payment: nothing in the URL is trusted. We ask the provider
 * for the authoritative state (where it supports that), then show whatever
 * the database says.
 */
async function handle(request: NextRequest): Promise<NextResponse> {
  // A relative Location keeps the browser on the host it is already using. Rebuilding an
  // absolute URL from request.url can switch host (127.0.0.1 → localhost, or a proxy's
  // internal name) and lose the device's host-scoped order cookie.
  const to = (path: string) => new NextResponse(null, { status: 303, headers: { Location: path } });
  const reference = request.nextUrl.searchParams.get("attempt") ?? "";
  if (!/^[A-Za-z0-9_-]{6,60}$/.test(reference)) return to("/track-order");

  try {
    await reconcileAttempt(reference);
  } catch {
    // The provider could not be reached; the webhook or a later reconciliation will settle it.
  }
  const db = await getDb();
  const [row] = await db
    .select({ status: s.paymentAttempts.status, order: s.orders.reference })
    .from(s.paymentAttempts)
    .innerJoin(s.orders, eq(s.orders.id, s.paymentAttempts.orderId))
    .where(eq(s.paymentAttempts.reference, reference))
    .limit(1);
  if (!row) return to("/track-order");
  const note =
    row.status === "SUCCEEDED"
      ? "received"
      : row.status === "FAILED"
        ? "failed"
        : row.status === "CANCELLED"
          ? "cancelled"
          : row.status === "EXPIRED"
            ? "expired"
            : "pending";
  return to(`/order-confirmation/${row.order}?payment=${note}`);
}

export const GET = handle;
export const POST = handle;
