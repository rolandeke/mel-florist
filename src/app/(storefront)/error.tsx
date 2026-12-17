"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

/** Storefront error boundary. Shows a calm message and a retry; technical details are never rendered. */
export default function StorefrontError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // The digest identifies the server-side log entry without exposing details.
    console.error("Storefront error", error.digest ?? "(no digest)");
  }, [error]);

  return (
    <div className="container-page flex flex-col items-center py-20 text-center lg:py-28">
      <p className="eyebrow mb-4">Something went wrong</p>
      <h1 className="text-section max-w-[18ch]">
        We could not load <span className="display-italic">this page.</span>
      </h1>
      <p role="alert" className="text-foreground/85 mt-5 max-w-md text-lg">
        Sorry about that. Please try again. If you were in the middle of paying, check your order
        before paying again.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-x-7 gap-y-2">
        <Button size="lg" onClick={() => reset()}>
          Try again
        </Button>
        <Link href="/track-order" className="link-underline">
          Track an order
        </Link>
        <Link href="/" className="link-underline">
          Back to the homepage
        </Link>
      </div>
      {error.digest && (
        <p className="text-muted mt-8 text-xs">
          Reference for the shop: <span className="tabular-nums">{error.digest}</span>
        </p>
      )}
    </div>
  );
}
