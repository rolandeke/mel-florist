"use client";

import { stemsPrice } from "@/features/pricing/stems";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { EMPTY_CARD, ExtrasPicker } from "@/components/products/extras-picker";
import { IllustrativeTag } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/field";
import { Notice, Steps } from "@/components/ui/misc";
import { Photo } from "@/components/ui/photo";
import { newLineId, useCartStore, useHydrated } from "@/features/cart/store";
import type { ExtraView, FlowerView, RibbonView, WrapView } from "@/features/catalogue/types";
import type { CardInput } from "@/features/checkout/schema";
import { formatMoney, percentOfCeil } from "@/lib/money";
import { cn } from "@/lib/utils/cn";

interface Props {
  flowers: FlowerView[];
  wraps: WrapView[];
  ribbons: RibbonView[];
  extras: ExtraView[];
  depositPercent: number;
  demo: boolean;
}

const MIN_STEMS = 3;
const MAX_STEMS = 40;
const STEP_LABELS = ["Flowers", "Wrap", "Extras", "Review"];
const key = (flower: string, colour: string) => `${flower}|${colour}`;

export function BouquetBuilder({ flowers, wraps, ribbons, extras, depositPercent, demo }: Props) {
  const router = useRouter();
  const hydrated = useHydrated();
  const add = useCartStore((s) => s.add);
  const openBag = useCartStore((s) => s.setDrawer);
  const [step, setStep] = useState(0);
  const [stems, setStems] = useState<Record<string, number>>({});
  const [wrap, setWrap] = useState<string | null>(wraps.find((w) => w.available)?.slug ?? null);
  const [ribbon, setRibbon] = useState<string | null>(ribbons[0]?.slug ?? null);
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [card, setCard] = useState<CardInput>(EMPTY_CARD);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const chosen = useMemo(
    () =>
      flowers.flatMap((f) =>
        f.builderVariants.flatMap((v) => {
          const quantity = stems[key(f.slug, v.slug)] ?? 0;
          return quantity > 0 ? [{ flower: f, colour: v, quantity }] : [];
        }),
      ),
    [flowers, stems],
  );
  const totalStems = chosen.reduce((n, c) => n + c.quantity, 0);
  const wrapOption = wraps.find((w) => w.slug === wrap);
  const hasCard = extras.some((e) => e.kind === "card" && (selected[e.slug] ?? 0) > 0);
  // An estimate only: the server prices the bouquet again, with the same rule, in the bag.
  const bouquetPrice = flowers.reduce(
    (sum, f) =>
      sum +
      stemsPrice(
        f,
        chosen.filter((c) => c.flower.slug === f.slug).reduce((n, c) => n + c.quantity, 0),
      ),
    0,
  );
  const estimate =
    bouquetPrice +
    (wrapOption?.priceDelta ?? 0) +
    extras.reduce((sum, e) => sum + e.price * (selected[e.slug] ?? 0), 0);

  const setQty = (flower: FlowerView, colour: string, next: number) => {
    const k = key(flower.slug, colour);
    const current = stems[k] ?? 0;
    const flowerTotal = flower.builderVariants.reduce(
      (n, v) => n + (stems[key(flower.slug, v.slug)] ?? 0),
      0,
    );
    const clamped = Math.max(
      0,
      Math.min(next, current + (MAX_STEMS - totalStems), current + (flower.maxStems - flowerTotal)),
    );
    setStems({ ...stems, [k]: clamped });
    setError(null);
  };

  const go = (n: number) => {
    if (n > 0 && totalStems < MIN_STEMS) {
      setError(`Choose at least ${MIN_STEMS} stems to make a bouquet.`);
      return;
    }
    if (n > 2 && hasCard && !card.message.trim()) {
      setError("Write a short message for the card, or choose “No card”.");
      return;
    }
    setError(null);
    setStep(n);
    requestAnimationFrame(() => headingRef.current?.focus());
  };

  const addToBag = () => {
    add({
      kind: "custom",
      id: newLineId(),
      stems: chosen.map((c) => ({
        flower: c.flower.slug,
        colour: c.colour.slug,
        quantity: c.quantity,
      })),
      wrap,
      ribbon,
      extras: Object.entries(selected).map(([slug, quantity]) => ({ slug, quantity })),
      notes: notes.trim() || null,
      seenUnitPrice: bouquetPrice,
      card: hasCard ? { ...card, message: card.message.trim() } : null,
    });
    openBag(true);
    router.push("/cart");
  };

  /** Sends the design to the florist for a quotation instead of pricing it automatically. */
  const quoteHref = `/custom-order?design=${encodeURIComponent(JSON.stringify({ stems: chosen.map((c) => `${c.quantity} ${c.colour.name} ${c.flower.name}`), wrap: wrapOption?.name ?? null, ribbon: ribbons.find((r) => r.slug === ribbon)?.name ?? null }))}`;

  const summary = (
    <aside
      aria-label="Your bouquet so far"
      className="border-border bg-surface rounded-md border p-5 lg:sticky lg:top-28 lg:self-start"
    >
      <h2 className="font-display text-wine text-2xl">Your bouquet</h2>
      {chosen.length === 0 ? (
        <p className="text-muted mt-2">Add flowers to begin.</p>
      ) : (
        <ul className="mt-3 space-y-1.5 text-[0.95rem]">
          {flowers.map((f) => {
            const parts = chosen.filter((c) => c.flower.slug === f.slug);
            const count = parts.reduce((n, c) => n + c.quantity, 0);
            if (count === 0) return null;
            return (
              <li key={f.slug} className="flex items-start justify-between gap-3">
                <span>
                  {count} {f.name.toLowerCase()}
                  <span className="text-muted block text-sm">
                    {parts.map((c, i) => (
                      <span key={c.colour.slug} className="inline-flex items-center gap-1.5">
                        {i > 0 && <span aria-hidden>·</span>}
                        <span
                          className="size-3 rounded-full border border-black/10"
                          style={{ background: c.colour.hex }}
                          aria-hidden
                        />
                        {c.quantity} {c.colour.name.toLowerCase()}
                      </span>
                    ))}
                  </span>
                </span>
                <span className="tabular-nums">{formatMoney(stemsPrice(f, count))}</span>
              </li>
            );
          })}
        </ul>
      )}
      <dl className="border-border mt-4 space-y-1.5 border-t pt-4 text-[0.95rem]">
        <div className="flex justify-between">
          <dt className="text-muted">Stems</dt>
          <dd>
            {totalStems} <span className="text-muted">of {MAX_STEMS} max</span>
          </dd>
        </div>
        {step > 0 && (
          <>
            <div className="flex justify-between">
              <dt className="text-muted">Wrapping</dt>
              <dd>
                {wrapOption?.name ?? "—"}
                {wrapOption && wrapOption.priceDelta > 0
                  ? ` (+ ${formatMoney(wrapOption.priceDelta)})`
                  : ""}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Ribbon</dt>
              <dd>{ribbons.find((r) => r.slug === ribbon)?.name ?? "—"}</dd>
            </div>
          </>
        )}
        <div className="flex justify-between">
          <dt className="text-muted">Ready in about</dt>
          <dd>5 hours</dd>
        </div>
        <div className="border-border flex items-baseline justify-between border-t pt-3">
          <dt className="font-medium">Estimated price</dt>
          <dd className="text-2xl font-semibold tabular-nums" aria-live="polite">
            {formatMoney(estimate)}
          </dd>
        </div>
        <div className="text-muted flex justify-between text-sm">
          <dt>Minimum payment ({depositPercent}%)</dt>
          <dd className="tabular-nums">{formatMoney(percentOfCeil(estimate, depositPercent))}</dd>
        </div>
      </dl>
      <p className="text-muted mt-3 text-xs">
        An estimate — the price is confirmed in your bag.{demo && " Demonstration prices."}
      </p>
    </aside>
  );

  return (
    <div>
      <Steps steps={STEP_LABELS} current={step} />
      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-12">
        <div>
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="display-italic text-[clamp(1.9rem,1.5rem+1.6vw,2.75rem)] leading-tight outline-none"
          >
            {
              [
                "Choose your flowers",
                "Wrapping and ribbon",
                "Extras and your message",
                "Review your bouquet",
              ][step]
            }
          </h2>
          {error && (
            <Notice tone="error" className="mt-4">
              {error}
            </Notice>
          )}

          {step === 0 && (
            <ul className="mt-6 space-y-5">
              {flowers.map((f) => (
                <li
                  key={f.slug}
                  className="border-border bg-surface grid grid-cols-[5.5rem_minmax(0,1fr)] gap-4 rounded-md border p-4 sm:grid-cols-[8rem_minmax(0,1fr)]"
                >
                  <div className="relative self-start">
                    <Photo src={f.image} alt="" className="rounded-sm" sizes="128px" />
                    {f.isIllustrative && (
                      <IllustrativeTag className="absolute bottom-1 left-1 !px-1.5 !text-[0.55rem]">
                        Illustrative
                      </IllustrativeTag>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <h3 className="font-display text-wine text-2xl">{f.name}</h3>
                      <p className="text-sm tabular-nums">
                        {f.stemPriceTiers.length > 0
                          ? `From ${formatMoney(stemsPrice(f, 1))} · priced by count`
                          : `${formatMoney(f.pricePerStem)} a stem`}
                      </p>
                    </div>
                    <p className="text-muted text-sm">{f.summary}</p>
                    <ul className="mt-3 space-y-2">
                      {f.builderVariants.map((v) => {
                        const qty = stems[key(f.slug, v.slug)] ?? 0;
                        const btn =
                          "flex size-11 items-center justify-center text-wine hover:bg-blush-soft disabled:opacity-35";
                        return (
                          <li
                            key={v.slug}
                            className={cn(
                              // Wraps on narrow phones so the stepper never pushes the page wider.
                              "flex flex-wrap items-center justify-between gap-x-3 gap-y-1",
                              !v.available && "opacity-55",
                            )}
                          >
                            <span className="flex items-center gap-2.5">
                              <span
                                className="size-6 rounded-full border border-black/10"
                                style={{ background: v.hex }}
                                aria-hidden
                              />
                              {v.name}
                              {!v.available && (
                                <span className="text-muted text-sm">· out of stock</span>
                              )}
                            </span>
                            <span
                              className="border-border-strong inline-flex items-center rounded-md border"
                              role="group"
                              aria-label={`${v.name} ${f.name} stems`}
                            >
                              <button
                                type="button"
                                className={btn}
                                disabled={qty === 0}
                                onClick={() => setQty(f, v.slug, qty - 1)}
                                aria-label={`One fewer ${v.name} ${f.name}`}
                              >
                                <Minus className="size-4" aria-hidden />
                              </button>
                              <span className="w-8 text-center tabular-nums" aria-live="polite">
                                {qty}
                              </span>
                              <button
                                type="button"
                                className={btn}
                                disabled={!v.available || totalStems >= MAX_STEMS}
                                onClick={() => setQty(f, v.slug, qty + 1)}
                                aria-label={`One more ${v.name} ${f.name}`}
                              >
                                <Plus className="size-4" aria-hidden />
                              </button>
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {step === 1 && (
            <div className="mt-6 space-y-8">
              <fieldset>
                <legend className="font-display text-wine mb-3 text-2xl">Wrapping</legend>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {wraps.map((w) => (
                    <label
                      key={w.slug}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-md border p-3",
                        wrap === w.slug
                          ? "border-primary bg-blush-soft ring-primary ring-1"
                          : "border-border-strong",
                        !w.available && "cursor-not-allowed opacity-45",
                      )}
                    >
                      <input
                        type="radio"
                        name="b-wrap"
                        className="sr-only"
                        checked={wrap === w.slug}
                        disabled={!w.available}
                        onChange={() => setWrap(w.slug)}
                      />
                      <span
                        className="size-10 shrink-0 rounded-full border border-black/10"
                        style={{
                          background: `linear-gradient(135deg, ${w.hex} 0 58%, ${w.accentHex ?? w.hex} 58% 100%)`,
                        }}
                        aria-hidden
                      />
                      <span className="text-sm">
                        <span className="block font-medium">{w.name}</span>
                        <span className="text-muted">
                          {!w.available
                            ? "Out of stock"
                            : w.priceDelta > 0
                              ? `+ ${formatMoney(w.priceDelta)}`
                              : "Included"}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend className="font-display text-wine mb-3 text-2xl">Ribbon</legend>
                <div className="flex flex-wrap gap-3">
                  {ribbons.map((r) => (
                    <label
                      key={r.slug}
                      className={cn(
                        "flex min-h-11 cursor-pointer items-center gap-2.5 rounded-full border py-1 pr-4 pl-1.5 text-sm",
                        ribbon === r.slug ? "border-primary bg-blush-soft" : "border-border-strong",
                      )}
                    >
                      <input
                        type="radio"
                        name="b-ribbon"
                        className="sr-only"
                        checked={ribbon === r.slug}
                        onChange={() => setRibbon(r.slug)}
                      />
                      <span
                        className="size-8 rounded-full border border-black/15"
                        style={{ background: r.hex }}
                        aria-hidden
                      />
                      {r.name}
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
          )}

          {step === 2 && (
            <div className="mt-6 space-y-6">
              <ExtrasPicker
                idPrefix="builder"
                extras={extras.filter((e) => e.slug !== "additional-roses")}
                selected={selected}
                onChange={setSelected}
                card={card}
                onCardChange={setCard}
              />
              <Field label="Anything our florist should know?" htmlFor="b-notes" optional>
                <Textarea
                  id="b-notes"
                  rows={2}
                  className="min-h-20"
                  maxLength={300}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </Field>
            </div>
          )}

          {step === 3 && (
            <div className="mt-6 space-y-5">
              <Notice tone="info" title="Made by hand, not by a picture">
                There is no photograph of a bouquet that does not exist yet. Our florist arranges
                your chosen stems by eye, and can send you a photo of the finished bouquet before it
                leaves the shop.
              </Notice>
              <dl className="divide-border border-border divide-y border-y">
                <div className="grid grid-cols-[7rem_1fr] gap-3 py-3">
                  <dt className="text-muted">Flowers</dt>
                  <dd>
                    {chosen
                      .map(
                        (c) =>
                          `${c.quantity} ${c.colour.name.toLowerCase()} ${c.flower.name.toLowerCase()}`,
                      )
                      .join(", ")}
                  </dd>
                </div>
                <div className="grid grid-cols-[7rem_1fr] gap-3 py-3">
                  <dt className="text-muted">Wrapping</dt>
                  <dd>
                    {wrapOption?.name ?? "Florist’s choice"},{" "}
                    {ribbons.find((r) => r.slug === ribbon)?.name.toLowerCase() ?? "no"} ribbon
                  </dd>
                </div>
                {Object.keys(selected).length > 0 && (
                  <div className="grid grid-cols-[7rem_1fr] gap-3 py-3">
                    <dt className="text-muted">Extras</dt>
                    <dd>
                      {extras
                        .filter((e) => selected[e.slug])
                        .map(
                          (e) =>
                            `${e.name}${(selected[e.slug] ?? 0) > 1 ? ` × ${selected[e.slug]}` : ""}`,
                        )
                        .join(", ")}
                    </dd>
                  </div>
                )}
                {hasCard && (
                  <div className="grid grid-cols-[7rem_1fr] gap-3 py-3">
                    <dt className="text-muted">Card</dt>
                    <dd className="font-display text-lg italic">“{card.message}”</dd>
                  </div>
                )}
                {notes.trim() && (
                  <div className="grid grid-cols-[7rem_1fr] gap-3 py-3">
                    <dt className="text-muted">Note</dt>
                    <dd>{notes}</dd>
                  </div>
                )}
              </dl>
              <p className="text-muted text-sm">
                Custom bouquets need a {depositPercent}% minimum payment. Prefer the florist to
                refine the design and price it for you?{" "}
                <Link href={quoteHref} className="text-primary underline underline-offset-4">
                  Send this design for a quotation instead
                </Link>
                .
              </p>
            </div>
          )}

          <div className="mt-8 flex flex-wrap gap-3">
            {step > 0 && (
              <Button variant="outline" onClick={() => go(step - 1)}>
                Back
              </Button>
            )}
            {step < 3 ? (
              <Button onClick={() => go(step + 1)}>Continue</Button>
            ) : (
              <Button size="lg" onClick={addToBag} disabled={!hydrated}>
                Add to bag · {formatMoney(estimate)}
              </Button>
            )}
          </div>
        </div>
        {summary}
      </div>
    </div>
  );
}
