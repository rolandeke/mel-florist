"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, buttonClasses } from "@/components/ui/button";
import { Photo } from "@/components/ui/photo";
import { Sheet } from "@/components/ui/sheet";
import { newLineId, useCartStore } from "@/features/cart/store";
import type { ProductView } from "@/features/catalogue/types";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils/cn";

/** Lightweight preview: choose a size and add to bag, or go on to personalise. */
export function QuickView({ product }: { product: ProductView }) {
  const [open, setOpen] = useState(false);
  const first = product.variants.find((v) => v.inStock) ?? product.variants[0];
  const [variantId, setVariantId] = useState(first?.id ?? "");
  const add = useCartStore((s) => s.add);
  const openBag = useCartStore((s) => s.setDrawer);
  const variant = product.variants.find((v) => v.id === variantId) ?? first;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-wine min-h-11 w-full rounded-md bg-white/95 text-sm font-medium shadow-[0_1px_4px_rgb(76_16_32/0.2)] hover:bg-white"
      >
        Quick view<span className="sr-only">: {product.name}</span>
      </button>
      <Sheet open={open} onOpenChange={setOpen} title={product.name} side="center">
        <div className="grid gap-6 sm:grid-cols-[minmax(0,0.85fr)_1fr]">
          <Photo
            src={product.images[0]?.url}
            alt={product.images[0]?.alt ?? product.name}
            className="rounded-md"
            sizes="320px"
          />
          <div className="flex flex-col gap-4">
            <p className="text-muted">{product.shortDescription}</p>
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Size</legend>
              <div className="grid gap-2">
                {product.variants.map((v) => (
                  <label
                    key={v.id}
                    className={cn(
                      "flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-md border px-3.5 py-2 text-[0.95rem]",
                      v.id === variantId ? "border-primary bg-blush-soft" : "border-border-strong",
                      !v.inStock && "cursor-not-allowed opacity-50",
                    )}
                  >
                    <span className="flex items-center gap-3">
                      <input
                        type="radio"
                        name={`qv-${product.slug}`}
                        className="size-4 accent-[var(--burgundy)]"
                        checked={v.id === variantId}
                        disabled={!v.inStock}
                        onChange={() => setVariantId(v.id)}
                      />
                      <span>
                        <span className="font-medium">{v.name}</span>
                        <span className="text-muted block text-sm">
                          {v.inStock ? v.description : "Unavailable"}
                        </span>
                      </span>
                    </span>
                    <span className="tabular-nums">{formatMoney(v.price)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="mt-auto grid gap-2">
              <Button
                disabled={!variant?.inStock || !product.available}
                onClick={() => {
                  if (!variant) return;
                  add({
                    kind: "product",
                    id: newLineId(),
                    productSlug: product.slug,
                    variantId: variant.id,
                    quantity: 1,
                    wrap: product.defaultWrap,
                    ribbon: product.defaultRibbon,
                    extras: [],
                    card: null,
                    notes: null,
                    seenUnitPrice: variant.price,
                  });
                  setOpen(false);
                  openBag(true);
                }}
              >
                {product.available
                  ? `Add to bag · ${formatMoney(variant?.price ?? 0)}`
                  : "Currently unavailable"}
              </Button>
              <Link
                href={`/shop/${product.slug}`}
                className={buttonClasses({ variant: "outline" })}
              >
                Personalise this bouquet
              </Link>
            </div>
          </div>
        </div>
      </Sheet>
    </>
  );
}
