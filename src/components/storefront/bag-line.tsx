"use client";

import Link from "next/link";
import { Minus, Plus } from "lucide-react";
import { Photo } from "@/components/ui/photo";
import { useCartStore } from "@/features/cart/store";
import type { QuotedLine } from "@/features/checkout/quote";
import { formatMoney } from "@/lib/money";

export function lineSummary(line: QuotedLine): string[] {
  const out: string[] = [];
  if (line.customisation.stems?.length)
    out.push(
      line.customisation.stems
        .map((s) => `${s.quantity} × ${s.colour.toLowerCase()} ${s.flower.toLowerCase()}`)
        .join(", "),
    );
  if (line.customisation.wrap)
    out.push(
      `${line.customisation.wrap.name} wrap${line.customisation.wrap.priceDelta ? ` (+${formatMoney(line.customisation.wrap.priceDelta)})` : ""}`,
    );
  if (line.customisation.ribbon) out.push(`${line.customisation.ribbon.name} ribbon`);
  for (const e of line.extras)
    out.push(
      `${e.quantity > 1 ? `${e.quantity} × ` : ""}${e.name}${e.unitPrice ? ` (+${formatMoney(e.unitPrice * e.quantity)})` : ""}`,
    );
  if (line.card) out.push("Greeting card message added");
  return out;
}

/** One bag row: used in the drawer and on the bag page. Quantities change locally; prices come from the server quote. */
export function BagLine({ line, compact = false }: { line: QuotedLine; compact?: boolean }) {
  const setQuantity = useCartStore((s) => s.setQuantity);
  const remove = useCartStore((s) => s.remove);
  const save = useCartStore((s) => s.saveForLater);
  const qtyBtn =
    "flex size-11 items-center justify-center text-wine hover:bg-blush-soft disabled:opacity-40";
  return (
    <li className="flex gap-4 py-5">
      <Photo
        src={line.image}
        alt=""
        ratio="aspect-[4/5]"
        sizes="112px"
        className={compact ? "w-20 shrink-0 rounded-sm" : "w-24 shrink-0 rounded-sm sm:w-28"}
        placeholderLabel=" "
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-display text-wine text-xl leading-tight italic">
              {line.productSlug ? (
                <Link href={`/shop/${line.productSlug}`}>{line.name}</Link>
              ) : (
                line.name
              )}
            </p>
            {line.variantName && <p className="text-muted text-sm">{line.variantName}</p>}
          </div>
          <p className="shrink-0 font-medium tabular-nums">{formatMoney(line.lineTotal)}</p>
        </div>
        <ul className="text-muted mt-1.5 space-y-0.5 text-sm">
          {lineSummary(line).map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        {[...line.issues, ...line.notices].map((m) => (
          <p
            key={m}
            role="alert"
            className={`mt-2 text-sm font-medium ${line.issues.includes(m) ? "text-error" : "text-warning"}`}
          >
            {m}
          </p>
        ))}
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
          {line.kind === "product" && (
            <div
              className="border-border-strong inline-flex items-center rounded-md border"
              role="group"
              aria-label={`Quantity for ${line.name}`}
            >
              <button
                type="button"
                className={qtyBtn}
                onClick={() => setQuantity(line.id, line.quantity - 1)}
                disabled={line.quantity <= 1}
                aria-label="Decrease quantity"
              >
                <Minus className="size-4" aria-hidden />
              </button>
              <span className="w-8 text-center tabular-nums" aria-live="polite">
                {line.quantity}
              </span>
              <button
                type="button"
                className={qtyBtn}
                onClick={() => setQuantity(line.id, line.quantity + 1)}
                disabled={line.quantity >= 10}
                aria-label="Increase quantity"
              >
                <Plus className="size-4" aria-hidden />
              </button>
            </div>
          )}
          {!compact && line.productSlug && (
            <Link
              href={`/shop/${line.productSlug}?edit=${line.id}`}
              className="text-primary min-h-11 content-center text-sm underline underline-offset-4"
            >
              Edit
            </Link>
          )}
          {!compact && (
            <button
              type="button"
              onClick={() => save(line.id)}
              className="text-primary min-h-11 text-sm underline underline-offset-4"
            >
              Save for later
            </button>
          )}
          <button
            type="button"
            onClick={() => remove(line.id)}
            className="text-muted hover:text-error min-h-11 text-sm underline underline-offset-4"
          >
            Remove<span className="sr-only"> {line.name}</span>
          </button>
        </div>
      </div>
    </li>
  );
}
