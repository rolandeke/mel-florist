"use client";

import { Minus, Plus } from "lucide-react";
import { CARD_DESIGNS, CARD_SUGGESTIONS } from "@/features/cart/card-suggestions";
import type { ExtraView } from "@/features/catalogue/types";
import { CARD_MESSAGE_MAX, type CardInput } from "@/features/checkout/schema";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils/cn";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/field";
import { CardPreview } from "./card-preview";

export const EMPTY_CARD: CardInput = {
  design: "classic",
  recipientName: "",
  message: "",
  senderName: "",
  anonymous: false,
};

interface Props {
  idPrefix: string;
  extras: ExtraView[];
  selected: Record<string, number>;
  onChange: (next: Record<string, number>) => void;
  card: CardInput;
  onCardChange: (card: CardInput) => void;
  cardError?: string | null;
}

/** Optional gifts plus the greeting-card composer with a live preview. Shared by the product page and the bouquet builder. */
export function ExtrasPicker({
  idPrefix,
  extras,
  selected,
  onChange,
  card,
  onCardChange,
  cardError,
}: Props) {
  const gifts = extras.filter((e) => e.kind !== "card");
  const cards = extras.filter((e) => e.kind === "card");
  const chosenCard = cards.find((c) => (selected[c.slug] ?? 0) > 0) ?? null;
  const setQty = (slug: string, qty: number) => {
    const next = { ...selected };
    if (qty <= 0) delete next[slug];
    else next[slug] = qty;
    onChange(next);
  };
  const pickCard = (slug: string | null) => {
    const next = { ...selected };
    for (const c of cards) delete next[c.slug];
    if (slug) next[slug] = 1;
    onChange(next);
  };
  const step =
    "flex size-11 items-center justify-center text-wine hover:bg-blush-soft disabled:opacity-40";

  return (
    <div className="space-y-8">
      {gifts.length > 0 && (
        <fieldset>
          <legend className="font-display text-wine mb-3 text-2xl">Add a little extra</legend>
          <ul className="grid gap-2.5">
            {gifts.map((e) => {
              const qty = selected[e.slug] ?? 0;
              return (
                <li
                  key={e.slug}
                  className={cn(
                    "flex items-center gap-3 rounded-md border px-3.5 py-2.5",
                    qty > 0 ? "border-primary bg-blush-soft" : "border-border-strong",
                    !e.available && "opacity-55",
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{e.name}</p>
                    <p className="text-muted text-sm">
                      {e.available ? e.description : "Currently unavailable"}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm tabular-nums">+ {formatMoney(e.price)}</p>
                  {e.maxQuantity > 1 ? (
                    <div
                      className="border-border-strong bg-surface inline-flex shrink-0 items-center rounded-md border"
                      role="group"
                      aria-label={`${e.name} quantity`}
                    >
                      <button
                        type="button"
                        className={step}
                        disabled={qty === 0}
                        onClick={() => setQty(e.slug, qty - 1)}
                        aria-label={`Remove one ${e.name}`}
                      >
                        <Minus className="size-4" aria-hidden />
                      </button>
                      <span className="w-6 text-center tabular-nums" aria-live="polite">
                        {qty}
                      </span>
                      <button
                        type="button"
                        className={step}
                        disabled={!e.available || qty >= e.maxQuantity}
                        onClick={() => setQty(e.slug, qty + 1)}
                        aria-label={`Add one ${e.name}`}
                      >
                        <Plus className="size-4" aria-hidden />
                      </button>
                    </div>
                  ) : (
                    <label className="flex size-11 shrink-0 cursor-pointer items-center justify-center">
                      <input
                        type="checkbox"
                        className="size-5 accent-[var(--burgundy)]"
                        checked={qty > 0}
                        disabled={!e.available}
                        onChange={() => setQty(e.slug, qty ? 0 : 1)}
                      />
                      <span className="sr-only">Add {e.name}</span>
                    </label>
                  )}
                </li>
              );
            })}
          </ul>
        </fieldset>
      )}

      {cards.length > 0 && (
        <fieldset>
          <legend className="font-display text-wine mb-3 text-2xl">Greeting card</legend>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {[
              {
                slug: null as string | null,
                name: "No card",
                price: null as number | null,
                available: true,
              },
              ...cards.map((c) => ({
                slug: c.slug as string | null,
                name: c.name,
                price: c.price as number | null,
                available: c.available,
              })),
            ].map((opt) => {
              const on = (chosenCard?.slug ?? null) === opt.slug;
              return (
                <label
                  key={opt.slug ?? "none"}
                  className={cn(
                    "flex min-h-14 cursor-pointer flex-col justify-center rounded-md border px-3.5 py-2 text-[0.95rem]",
                    on ? "border-primary bg-blush-soft" : "border-border-strong",
                    !opt.available && "cursor-not-allowed opacity-55",
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <input
                      type="radio"
                      name={`${idPrefix}-card`}
                      className="size-4 accent-[var(--burgundy)]"
                      checked={on}
                      disabled={!opt.available}
                      onChange={() => pickCard(opt.slug)}
                    />
                    <span className="font-medium">{opt.name}</span>
                  </span>
                  {opt.price !== null && (
                    <span className="text-muted pl-[1.65rem] text-sm">
                      {opt.price === 0 ? "Complimentary" : `+ ${formatMoney(opt.price)}`}
                    </span>
                  )}
                </label>
              );
            })}
          </div>

          {chosenCard && (
            <div className="border-border bg-surface mt-5 grid gap-6 rounded-md border p-4 sm:p-6 xl:grid-cols-2">
              <div className="space-y-4">
                <Field label="To" htmlFor={`${idPrefix}-card-to`} optional>
                  <Input
                    id={`${idPrefix}-card-to`}
                    maxLength={40}
                    value={card.recipientName}
                    onChange={(e) => onCardChange({ ...card, recipientName: e.target.value })}
                    autoComplete="off"
                  />
                </Field>
                <Field
                  label="Your message"
                  htmlFor={`${idPrefix}-card-msg`}
                  error={cardError}
                  hint={`${card.message.length} / ${CARD_MESSAGE_MAX} characters`}
                >
                  <Textarea
                    id={`${idPrefix}-card-msg`}
                    maxLength={CARD_MESSAGE_MAX}
                    rows={4}
                    invalid={Boolean(cardError)}
                    value={card.message}
                    onChange={(e) => onCardChange({ ...card, message: e.target.value })}
                  />
                </Field>
                <div>
                  <p className="mb-2 text-sm font-medium" id={`${idPrefix}-sugg`}>
                    Need a starting point?
                  </p>
                  <ul className="flex flex-wrap gap-2" aria-labelledby={`${idPrefix}-sugg`}>
                    {CARD_SUGGESTIONS.map((s) => (
                      <li key={s.text}>
                        <button
                          type="button"
                          lang={s.lang === "Krio" ? "kri" : "en"}
                          onClick={() => onCardChange({ ...card, message: s.text })}
                          className="border-border-strong hover:border-primary hover:bg-blush-soft min-h-11 rounded-full border px-3.5 text-left text-sm"
                        >
                          {s.lang === "Krio" && (
                            <span className="text-primary mr-1.5 text-xs font-semibold tracking-wide uppercase">
                              Krio
                            </span>
                          )}
                          {s.text}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
                <Field label="From" htmlFor={`${idPrefix}-card-from`} optional>
                  <Input
                    id={`${idPrefix}-card-from`}
                    maxLength={40}
                    value={card.senderName}
                    disabled={card.anonymous}
                    onChange={(e) => onCardChange({ ...card, senderName: e.target.value })}
                    autoComplete="off"
                  />
                </Field>
                <Checkbox
                  id={`${idPrefix}-card-anon`}
                  label="Leave the card unsigned"
                  description="We still keep your contact details for the order."
                  checked={card.anonymous}
                  onChange={(e) => onCardChange({ ...card, anonymous: e.target.checked })}
                />
                <fieldset>
                  <legend className="mb-2 text-sm font-medium">Card design</legend>
                  <div className="flex flex-wrap gap-2">
                    {CARD_DESIGNS.map((d) => (
                      <label
                        key={d.value}
                        className={cn(
                          "flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm",
                          card.design === d.value
                            ? "border-primary bg-blush-soft"
                            : "border-border-strong",
                        )}
                      >
                        <input
                          type="radio"
                          name={`${idPrefix}-design`}
                          className="sr-only"
                          checked={card.design === d.value}
                          onChange={() => onCardChange({ ...card, design: d.value })}
                        />
                        {d.label}
                      </label>
                    ))}
                  </div>
                </fieldset>
              </div>
              <div className="xl:sticky xl:top-28 xl:self-start">
                <p className="eyebrow mb-3 !tracking-[0.2em]">Live preview</p>
                <CardPreview {...card} />
                <p className="text-muted mt-3 text-center text-xs">
                  A likeness of your card. Your words are printed exactly as written.
                </p>
              </div>
            </div>
          )}
        </fieldset>
      )}
    </div>
  );
}
