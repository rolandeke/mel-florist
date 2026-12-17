"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, buttonClasses } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/misc";
import { useBagLines, useCartStore, useHydrated } from "@/features/cart/store";
import { useQuote } from "@/features/cart/use-quote";
import { BagLine } from "./bag-line";
import { QuoteTotals } from "./order-summary";

export function BagPage({ productNames }: { productNames: Record<string, string> }) {
  const hydrated = useHydrated();
  const lines = useBagLines();
  const saved = useCartStore((s) => s.saved);
  const moveToBag = useCartStore((s) => s.moveToBag);
  const removeSaved = useCartStore((s) => s.removeSaved);
  const promoCode = useCartStore((s) => s.promoCode);
  const setPromo = useCartStore((s) => s.setPromo);
  const [code, setCode] = useState("");
  const { quote, loading, error } = useQuote(lines, { enabled: hydrated });

  if (!hydrated)
    return (
      <p className="text-muted py-16" role="status">
        Loading your bag…
      </p>
    );

  const savedList = saved.length > 0 && (
    <section aria-labelledby="saved-heading" className="mt-12">
      <h2 id="saved-heading" className="text-title">
        Saved for later
      </h2>
      <ul className="divide-border border-border mt-4 divide-y border-y">
        {saved.map((l) => (
          <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <span className="font-display text-wine text-xl italic">
              {l.kind === "product"
                ? (productNames[l.productSlug] ?? "Bouquet")
                : "Your custom bouquet"}
            </span>
            <span className="flex gap-4">
              <button
                type="button"
                className="text-primary min-h-11 text-sm underline underline-offset-4"
                onClick={() => moveToBag(l.id)}
              >
                Move to bag
              </button>
              <button
                type="button"
                className="text-muted min-h-11 text-sm underline underline-offset-4"
                onClick={() => removeSaved(l.id)}
              >
                Remove
              </button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );

  if (lines.length === 0) {
    return (
      <>
        <div className="max-w-md py-10">
          <p className="font-display text-wine text-3xl italic">Your bag is empty.</p>
          <p className="text-muted mt-2">Find something beautiful for someone special.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/shop" className={buttonClasses()}>
              Shop flowers
            </Link>
            <Link href="/help-me-choose" className={buttonClasses({ variant: "outline" })}>
              Help me choose
            </Link>
          </div>
        </div>
        {savedList}
      </>
    );
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-16">
      <div>
        {error && (
          <Notice tone="error">
            We could not price your bag just now. Please refresh the page.
          </Notice>
        )}
        {quote ? (
          <ul className="divide-border border-border divide-y border-y" aria-busy={loading}>
            {quote.lines.map((l) => (
              <BagLine key={l.id} line={l} />
            ))}
          </ul>
        ) : (
          !error && (
            <p className="text-muted py-10" role="status">
              Pricing your bag…
            </p>
          )
        )}
        <Link href="/shop" className="link-underline mt-4">
          Continue shopping
        </Link>
        {savedList}
      </div>

      {quote && (
        <aside aria-label="Order summary" className="lg:sticky lg:top-28 lg:self-start">
          <div className="border-border bg-surface rounded-md border p-5 sm:p-6">
            <h2 className="text-title mb-4">Summary</h2>
            <form
              className="mb-5"
              onSubmit={(e) => {
                e.preventDefault();
                setPromo(code.trim() ? code.trim().toUpperCase() : null);
              }}
            >
              <label htmlFor="promo" className="mb-1.5 block text-sm font-medium">
                Promotional code
              </label>
              <div className="flex gap-2">
                <Input
                  id="promo"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder={promoCode ?? "Enter code"}
                  autoCapitalize="characters"
                  className="min-h-11 py-2"
                />
                <Button type="submit" variant="outline" size="sm">
                  Apply
                </Button>
              </div>
              {quote.promo && (
                <p
                  role="status"
                  className={`mt-2 text-sm ${quote.promo.ok ? "text-success" : "text-error"}`}
                >
                  {quote.promo.message}{" "}
                  <button
                    type="button"
                    className="underline underline-offset-4"
                    onClick={() => (setPromo(null), setCode(""))}
                  >
                    Remove
                  </button>
                </p>
              )}
            </form>
            <QuoteTotals quote={quote} showDelivery={false} />
            <p className="text-muted mt-3 text-sm">
              Delivery is calculated at checkout. Collection from the shop is free.
            </p>
            <Link
              href="/checkout"
              aria-disabled={!quote.valid}
              onClick={(e) => !quote.valid && e.preventDefault()}
              className={buttonClasses({ block: true, size: "lg" }) + " mt-5"}
            >
              Proceed to checkout
            </Link>
            {!quote.valid && (
              <p className="text-error mt-2 text-sm">
                Please resolve the highlighted items before checking out.
              </p>
            )}
          </div>
        </aside>
      )}
    </div>
  );
}
