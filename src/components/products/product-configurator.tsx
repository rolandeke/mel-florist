"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Check, Clock, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/field";
import { newLineId, useCardStore, useCartStore, useHydrated } from "@/features/cart/store";
import type { ExtraView, ProductView, RibbonView, WrapView } from "@/features/catalogue/types";
import type { CardInput } from "@/features/checkout/schema";
import { formatMoney, percentOfCeil } from "@/lib/money";
import { cn } from "@/lib/utils/cn";
import { EMPTY_CARD, ExtrasPicker } from "./extras-picker";
import { FavouriteButton } from "./favourite-button";

interface Props {
  product: ProductView;
  wraps: WrapView[];
  ribbons: RibbonView[];
  extras: ExtraView[];
  /** From the active payment policy — shown as an estimate; the server decides. */
  depositPercent: number;
  whatsappHref: string;
}

interface Initial {
  variantId: string;
  wrap: string | null;
  ribbon: string | null;
  selected: Record<string, number>;
  card: CardInput;
  notes: string;
  quantity: number;
}

/** Resolves the bag line being edited (if any) once the stores are ready, then mounts the form with that state. */
export function ProductConfigurator(props: Props) {
  const { product, wraps, ribbons } = props;
  const editParam = useSearchParams().get("edit");
  const hydrated = useHydrated();
  const editLine = useCartStore((s) =>
    hydrated && editParam
      ? s.lines.find(
          (l) => l.id === editParam && l.kind === "product" && l.productSlug === product.slug,
        )
      : undefined,
  );
  const savedCard = useCardStore((s) => (editLine ? s.cards[editLine.id] : undefined));

  const firstAvailable = product.variants.find((v) => v.inStock) ?? product.variants[0]!;
  const preferred =
    product.variants.find((v) => v.name === "Classic" && v.inStock) ?? firstAvailable;
  const initial: Initial =
    editLine && editLine.kind === "product"
      ? {
          variantId: editLine.variantId,
          wrap: editLine.wrap ?? null,
          ribbon: editLine.ribbon ?? null,
          selected: Object.fromEntries((editLine.extras ?? []).map((e) => [e.slug, e.quantity])),
          card: savedCard ?? EMPTY_CARD,
          notes: editLine.notes ?? "",
          quantity: editLine.quantity,
        }
      : {
          variantId: preferred.id,
          wrap: product.defaultWrap ?? wraps[0]?.slug ?? null,
          ribbon: product.defaultRibbon ?? ribbons[0]?.slug ?? null,
          selected: {},
          card: EMPTY_CARD,
          notes: "",
          quantity: 1,
        };
  return (
    <ConfiguratorForm
      key={editLine?.id ?? "new"}
      {...props}
      initial={initial}
      editId={editLine?.id ?? null}
    />
  );
}

function ConfiguratorForm({
  product,
  wraps,
  ribbons,
  extras,
  depositPercent,
  whatsappHref,
  initial,
  editId,
}: Props & { initial: Initial; editId: string | null }) {
  const router = useRouter();
  const add = useCartStore((s) => s.add);
  const update = useCartStore((s) => s.update);
  const openBag = useCartStore((s) => s.setDrawer);
  const setCard = useCardStore((s) => s.setCard);

  const firstAvailable = product.variants.find((v) => v.inStock) ?? product.variants[0]!;
  const [variantId, setVariantId] = useState(initial.variantId);
  const [wrap, setWrap] = useState<string | null>(initial.wrap);
  const [ribbon, setRibbon] = useState<string | null>(initial.ribbon);
  const [selected, setSelected] = useState<Record<string, number>>(initial.selected);
  const [card, setCardState] = useState<CardInput>(initial.card);
  const [notes, setNotes] = useState(initial.notes);
  const [quantity, setQuantity] = useState(initial.quantity);
  const [cardError, setCardError] = useState<string | null>(null);
  const [added, setAdded] = useState(false);

  const variant = product.variants.find((v) => v.id === variantId) ?? firstAvailable;
  const wrapOption = wraps.find((w) => w.slug === wrap);
  const hasCard = extras.some((e) => e.kind === "card" && (selected[e.slug] ?? 0) > 0);
  const unit = variant.price + (wrapOption?.priceDelta ?? 0);
  const extrasTotal = useMemo(
    () => extras.reduce((sum, e) => sum + e.price * (selected[e.slug] ?? 0), 0),
    [extras, selected],
  );
  const estimate = unit * quantity + extrasTotal;
  const canBuy = product.available && variant.inStock;
  const lead = product.leadTimeHours + variant.extraLeadHours;

  const submit = () => {
    if (!canBuy) return;
    if (hasCard && !card.message.trim()) {
      setCardError("Write a short message for the card, or choose “No card”.");
      document.getElementById("pdp-card-msg")?.focus();
      return;
    }
    setCardError(null);
    const line = {
      kind: "product" as const,
      productSlug: product.slug,
      variantId: variant.id,
      quantity,
      wrap,
      ribbon,
      extras: Object.entries(selected).map(([slug, q]) => ({ slug, quantity: q })),
      notes: notes.trim() || null,
      seenUnitPrice: variant.price,
    };
    const cardValue = hasCard ? { ...card, message: card.message.trim() } : null;
    if (editId && useCartStore.getState().lines.some((l) => l.id === editId)) {
      update(editId, line);
      setCard(editId, cardValue);
      router.push("/cart");
      return;
    }
    add({ ...line, id: newLineId(), card: cardValue });
    setAdded(true);
    openBag(true);
    setTimeout(() => setAdded(false), 2500);
  };

  const cta = !product.available
    ? "Currently unavailable"
    : !variant.inStock
      ? "This size is unavailable"
      : editId
        ? `Update bag · ${formatMoney(estimate)}`
        : `Add to bag · ${formatMoney(estimate)}`;

  return (
    <div>
      <div className="flex items-start justify-between gap-4">
        <div>
          {product.category && <p className="eyebrow mb-2">{product.category.name}</p>}
          <h1 className="display-italic text-[clamp(2.4rem,1.7rem+2.6vw,3.75rem)] leading-[1.02]">
            {product.name}
          </h1>
        </div>
        <FavouriteButton
          slug={product.slug}
          name={product.name}
          className="border-border mt-1 shrink-0 border shadow-none"
        />
      </div>
      <p className="mt-3 text-2xl font-medium tabular-nums" aria-live="polite">
        {formatMoney(unit)}
      </p>
      <p
        className={cn(
          "mt-2 inline-flex items-center gap-2 text-sm font-medium",
          canBuy ? "text-success" : "text-error",
        )}
      >
        <span
          className={cn("size-2 rounded-full", canBuy ? "bg-success" : "bg-error")}
          aria-hidden
        />
        {canBuy ? "Available to order" : "Currently unavailable"}
        {canBuy && (
          <span className="text-muted inline-flex items-center gap-1 font-normal">
            <Clock className="size-4" aria-hidden /> ready in about {lead} hours
          </span>
        )}
      </p>
      <p className="text-foreground/85 mt-4 text-[1.05rem]">{product.shortDescription}</p>

      <div className="mt-8 space-y-8">
        <fieldset>
          <legend className="font-display text-wine mb-3 text-2xl">Size</legend>
          <div className="grid grid-cols-2 gap-2.5">
            {product.variants.map((v) => {
              const on = v.id === variant.id;
              return (
                <label
                  key={v.id}
                  className={cn(
                    "relative flex min-h-[4.5rem] cursor-pointer flex-col justify-center rounded-md border px-4 py-2.5",
                    on
                      ? "border-primary bg-blush-soft ring-primary ring-1"
                      : "border-border-strong hover:border-primary/60",
                    !v.inStock && "cursor-not-allowed opacity-50",
                  )}
                >
                  <input
                    type="radio"
                    name="size"
                    className="sr-only"
                    checked={on}
                    disabled={!v.inStock}
                    onChange={() => setVariantId(v.id)}
                  />
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="font-medium">{v.name}</span>
                    <span className="text-sm tabular-nums">{formatMoney(v.price)}</span>
                  </span>
                  <span className="text-muted text-sm">
                    {v.inStock ? v.description : "Unavailable"}
                  </span>
                  {on && (
                    <Check
                      className="bg-primary text-primary-foreground absolute -top-2 -right-2 size-5 rounded-full p-0.5"
                      aria-hidden
                    />
                  )}
                </label>
              );
            })}
          </div>
        </fieldset>

        {product.personalisable && (
          <>
            <fieldset>
              <legend className="font-display text-wine mb-3 text-2xl">
                Wrapping{" "}
                <span className="text-muted font-sans text-sm">
                  · {wrapOption?.name ?? "Choose"}
                </span>
              </legend>
              <div className="flex flex-wrap gap-3">
                {wraps.map((w) => {
                  const on = w.slug === wrap;
                  return (
                    <label
                      key={w.slug}
                      className={cn(
                        "group flex w-[4.6rem] cursor-pointer flex-col items-center gap-1.5 text-center text-xs",
                        !w.available && "cursor-not-allowed opacity-45",
                      )}
                    >
                      <input
                        type="radio"
                        name="wrap"
                        className="peer sr-only"
                        checked={on}
                        disabled={!w.available}
                        onChange={() => setWrap(w.slug)}
                      />
                      <span
                        className={cn(
                          "ring-offset-background relative size-14 rounded-full border border-black/10 ring-offset-2 peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--focus-ring)]",
                          on && "ring-primary ring-2",
                        )}
                        style={{
                          background: `linear-gradient(135deg, ${w.hex} 0 58%, ${w.accentHex ?? w.hex} 58% 100%)`,
                        }}
                        aria-hidden
                      />
                      <span className={on ? "text-wine font-medium" : "text-muted"}>
                        {w.name}
                        {w.priceDelta > 0 && (
                          <span className="block">+ {formatMoney(w.priceDelta)}</span>
                        )}
                        {!w.available && <span className="block">Out of stock</span>}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <fieldset>
              <legend className="font-display text-wine mb-3 text-2xl">
                Ribbon{" "}
                <span className="text-muted font-sans text-sm">
                  · {ribbons.find((r) => r.slug === ribbon)?.name ?? "Choose"}
                </span>
              </legend>
              <div className="flex flex-wrap gap-3">
                {ribbons.map((r) => {
                  const on = r.slug === ribbon;
                  return (
                    <label
                      key={r.slug}
                      className="flex w-[4.2rem] cursor-pointer flex-col items-center gap-1.5 text-center text-xs"
                    >
                      <input
                        type="radio"
                        name="ribbon"
                        className="peer sr-only"
                        checked={on}
                        onChange={() => setRibbon(r.slug)}
                      />
                      <span
                        className={cn(
                          "ring-offset-background size-11 rounded-full border border-black/15 ring-offset-2 peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--focus-ring)]",
                          on && "ring-primary ring-2",
                        )}
                        style={{ background: r.hex }}
                        aria-hidden
                      />
                      <span className={on ? "text-wine font-medium" : "text-muted"}>{r.name}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <ExtrasPicker
              idPrefix="pdp"
              extras={extras}
              selected={selected}
              onChange={setSelected}
              card={card}
              onCardChange={setCardState}
              cardError={cardError}
            />

            <Field
              label="Anything we should know?"
              htmlFor="pdp-notes"
              optional
              hint="For example: “no red, please” or “make it extra full at the front”."
            >
              <Textarea
                id="pdp-notes"
                rows={2}
                maxLength={300}
                className="min-h-20"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </Field>
          </>
        )}
      </div>

      {/* Desktop purchase block */}
      <div className="border-border bg-surface mt-8 hidden rounded-md border p-5 lg:block">
        <PriceSummary estimate={estimate} depositPercent={depositPercent} />
        <div className="mt-4 flex gap-3">
          <QuantityStepper quantity={quantity} onChange={setQuantity} />
          <Button size="lg" className="flex-1" disabled={!canBuy} onClick={submit}>
            {added ? "Added to your bag" : cta}
          </Button>
        </div>
      </div>

      <p className="text-muted mt-5 text-sm">
        Sending a surprise? At checkout you can hide prices, keep your name private and ask us to
        contact you first.
      </p>
      <a
        href={whatsappHref}
        target="_blank"
        rel="noopener noreferrer"
        className="link-underline mt-1 text-sm"
      >
        <MessageCircle className="size-4" aria-hidden /> Ask about this bouquet on WhatsApp
      </a>
      <p className="sr-only" role="status">
        {added ? `${product.name} added to your bag.` : ""}
      </p>

      {/* Sticky mobile purchase bar */}
      <div className="no-print border-border bg-background/97 fixed inset-x-0 bottom-0 z-30 border-t px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <div className="min-w-0 shrink-0">
            <p className="text-lg leading-tight font-semibold tabular-nums">
              {formatMoney(estimate)}
            </p>
            <p className="text-muted text-xs">
              from {formatMoney(percentOfCeil(estimate, depositPercent))} today
            </p>
          </div>
          <Button className="flex-1" disabled={!canBuy} onClick={submit}>
            {added ? "Added" : !canBuy ? "Unavailable" : editId ? "Update bag" : "Add to bag"}
          </Button>
        </div>
      </div>
      {editId && (
        <p className="mt-4 text-sm">
          Editing an item in your bag ·{" "}
          <Link href="/cart" className="text-primary underline underline-offset-4">
            cancel
          </Link>
        </p>
      )}
    </div>
  );
}

function PriceSummary({ estimate, depositPercent }: { estimate: number; depositPercent: number }) {
  return (
    <div>
      <dl className="space-y-1">
        <div className="flex items-baseline justify-between">
          <dt className="font-medium">Your bouquet</dt>
          <dd className="text-2xl font-semibold tabular-nums" aria-live="polite">
            {formatMoney(estimate)}
          </dd>
        </div>
        <div className="text-muted flex items-baseline justify-between text-sm">
          <dt>Minimum payment to secure your order ({depositPercent}%)</dt>
          <dd className="tabular-nums">{formatMoney(percentOfCeil(estimate, depositPercent))}</dd>
        </div>
      </dl>
      {/* Outside the list: a <dl> may only contain term/description groups. */}
      <p className="text-muted pt-2 text-xs">
        Estimate before delivery. The final amount is confirmed at checkout.
      </p>
    </div>
  );
}

function QuantityStepper({
  quantity,
  onChange,
}: {
  quantity: number;
  onChange: (n: number) => void;
}) {
  const btn =
    "flex h-14 w-11 items-center justify-center text-lg text-wine hover:bg-blush-soft disabled:opacity-40";
  return (
    <div
      className="border-border-strong inline-flex items-center rounded-md border"
      role="group"
      aria-label="Quantity"
    >
      <button
        type="button"
        className={btn}
        onClick={() => onChange(Math.max(1, quantity - 1))}
        disabled={quantity <= 1}
        aria-label="Decrease quantity"
      >
        −
      </button>
      <span className="w-7 text-center tabular-nums" aria-live="polite">
        {quantity}
      </span>
      <button
        type="button"
        className={btn}
        onClick={() => onChange(Math.min(10, quantity + 1))}
        disabled={quantity >= 10}
        aria-label="Increase quantity"
      >
        +
      </button>
    </div>
  );
}
