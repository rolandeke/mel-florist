"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { useCartStore } from "@/features/cart/store";
import type { Quote } from "@/features/checkout/quote";

/**
 * Promotional code entry for the bag and checkout summaries. The code is kept
 * with the bag; whether it applies, and by how much, always comes from the
 * server quote.
 */
export function PromoCodeField({
  quote,
  error,
  className = "",
}: {
  quote: Quote | null;
  /** A message from placing the order, e.g. the code was redeemed meanwhile. */
  error?: string | null;
  className?: string;
}) {
  const promoCode = useCartStore((s) => s.promoCode);
  const setPromo = useCartStore((s) => s.setPromo);
  const [code, setCode] = useState("");
  const status = quote?.promo && quote.promo.code === promoCode ? quote.promo : null;
  const message = error ?? status?.message ?? null;
  const ok = !error && status?.ok;

  return (
    <form
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const next = code.trim().toUpperCase();
        setPromo(next || null);
        setCode("");
      }}
    >
      <label htmlFor="promo-code" className="mb-1.5 block text-sm font-medium">
        Promotional code
      </label>
      <div className="flex gap-2">
        <Input
          id="promo-code"
          name="promoCode"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder={promoCode ?? "Enter code"}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          maxLength={30}
          aria-invalid={Boolean(message) && !ok}
          aria-describedby={message ? "promo-code-status" : undefined}
          className="min-h-11 py-2"
        />
        <Button type="submit" variant="outline" size="sm" className="min-h-11">
          Apply
        </Button>
      </div>
      {promoCode && (
        <p
          id="promo-code-status"
          role="status"
          className={`mt-2 text-sm ${message ? (ok ? "text-success" : "text-error") : "text-muted"}`}
        >
          {message ?? `Checking ${promoCode}…`}{" "}
          <button
            type="button"
            className="inline-flex min-h-11 items-center underline underline-offset-4 sm:min-h-0"
            onClick={() => (setPromo(null), setCode(""))}
          >
            Remove<span className="sr-only"> code {promoCode}</span>
          </button>
        </p>
      )}
    </form>
  );
}
