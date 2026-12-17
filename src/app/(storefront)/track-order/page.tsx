import type { Metadata } from "next";
import Link from "next/link";
import { TrackLookupForm } from "@/components/orders/track-lookup-form";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Track your order",
  description:
    "Follow your Mels’ Florist order with your private tracking link. No account needed.",
};

export default async function TrackOrderPage() {
  const session = await getSession();
  return (
    <div className="container-page py-10 lg:py-16">
      <div className="max-w-xl">
        <p className="eyebrow mb-3">Order tracking</p>
        <h1 className="text-section">Track your order</h1>
        <p className="text-muted mt-3 mb-8">
          When you placed your order we gave you a private tracking link. Open it, or paste it here.
          For your privacy, an order number on its own is not enough to open an order.
        </p>
        <TrackLookupForm />
        <p className="text-muted mt-8 text-[0.95rem]">
          {session?.role === "customer" ? (
            <>
              Signed in?{" "}
              <Link href="/account/orders" className="text-primary underline underline-offset-4">
                See all your orders
              </Link>
              .
            </>
          ) : (
            <>
              Lost your link?{" "}
              <Link href="/contact" className="text-primary underline underline-offset-4">
                Contact the shop
              </Link>{" "}
              with your order number and the phone number you ordered with.
            </>
          )}
        </p>
      </div>
    </div>
  );
}
