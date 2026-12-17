"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { ArrowLeft, Check, RotateCcw } from "lucide-react";
import { FavouriteButton } from "@/components/products/favourite-button";
import { IllustrativeTag } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Steps } from "@/components/ui/misc";
import { Photo } from "@/components/ui/photo";
import type { ProductView } from "@/features/catalogue/types";
import {
  BUDGETS,
  RECIPIENTS,
  ruleBasedRecommender,
  SENTIMENTS,
  STYLES,
  type FinderAnswers,
  type Recommendation,
} from "@/features/flower-finder/engine";
import { formatMoney, parseMoneyInput } from "@/lib/money";
import { cn } from "@/lib/utils/cn";

interface DayOption {
  date: string;
  label: string;
  open: boolean;
}
interface Props {
  products: ProductView[];
  days: DayOption[];
  /** Server time when the page was rendered, so lead-time maths is not skewed by the visitor's clock. */
  nowIso: string;
  closingMinutes: number;
}

const QUESTIONS = [
  "Who are you shopping for?",
  "What is the occasion?",
  "What is their style?",
  "What is your budget?",
  "When do you need the flowers?",
] as const;
const STEP_LABELS = ["Who", "Occasion", "Style", "Budget", "When"];

export function FlowerFinder({ products, days, nowIso, closingMinutes }: Props) {
  const [step, setStep] = useState(0);
  const [recipient, setRecipient] = useState("");
  const [sentiment, setSentiment] = useState("");
  const [style, setStyle] = useState("");
  const [budget, setBudget] = useState<string>("");
  const [customBudget, setCustomBudget] = useState("");
  const [when, setWhen] = useState<string>("");
  const [showAll, setShowAll] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const go = (n: number) => {
    setStep(n);
    setShowAll(false);
    requestAnimationFrame(() => headingRef.current?.focus());
  };
  const choose = (setter: (v: string) => void, value: string, next: number) => {
    setter(value);
    go(next);
  };

  // One representative photograph per style, taken from the real catalogue.
  const styleImages = useMemo(() => {
    const used = new Set<string>();
    return Object.fromEntries(
      STYLES.map((st) => {
        const p =
          products.find(
            (x) =>
              x.images[0] &&
              !used.has(x.slug) &&
              (st.value === "surprise"
                ? x.slug === "the-florists-choice" || x.colours.includes("mixed")
                : x.styles.includes(st.value)),
          ) ?? products.find((x) => x.images[0] && !used.has(x.slug));
        if (p) used.add(p.slug);
        return [st.value, p?.images[0] ?? null];
      }),
    );
  }, [products]);

  const maxBudget =
    budget === "custom"
      ? parseMoneyInput(customBudget)
      : budget
        ? (BUDGETS.find((b) => b.value === budget)?.max ?? null) === null
          ? null
          : (BUDGETS.find((b) => b.value === budget)!.max as number) * 100
        : null;

  const result = useMemo(() => {
    if (step < 5) return null;
    const hoursAvailable =
      when && when !== "flexible"
        ? Math.max(
            (Date.parse(`${when}T00:00:00Z`) + closingMinutes * 60_000 - Date.parse(nowIso)) /
              3_600_000,
            0,
          )
        : null;
    const answers: FinderAnswers = { recipient, sentiment, style, maxBudget, hoursAvailable };
    return ruleBasedRecommender.recommend(answers, products);
  }, [step, recipient, sentiment, style, maxBudget, when, products, nowIso, closingMinutes]);

  const tile =
    "flex min-h-14 w-full items-center justify-between gap-3 rounded-md border border-border-strong bg-surface px-4 py-3 text-left text-[1.02rem] transition-colors hover:border-primary hover:bg-blush-soft";
  const selected = "border-primary bg-blush-soft ring-1 ring-primary";

  if (step === 5 && result) {
    const shown = showAll ? result.matches : result.matches.slice(0, 3);
    const answersSummary = [
      RECIPIENTS.find((r) => r.value === recipient)?.label,
      SENTIMENTS.find((s) => s.value === sentiment)?.label,
      STYLES.find((s) => s.value === style)?.label,
      budget === "custom" && maxBudget
        ? `Up to ${formatMoney(maxBudget)}`
        : BUDGETS.find((b) => b.value === budget)?.label,
      when === "flexible" ? "Flexible date" : days.find((d) => d.date === when)?.label,
    ].filter(Boolean);
    return (
      <div>
        <p className="eyebrow mb-3">Our suggestions</p>
        <h2 ref={headingRef} tabIndex={-1} className="text-section outline-none">
          {result.matches.length
            ? result.relaxed
              ? "The closest we have"
              : "We think they will love these"
            : "Nothing fits just yet"}
        </h2>
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Your answers">
          {answersSummary.map((a, i) => (
            <li key={a}>
              <button
                type="button"
                onClick={() => go(i)}
                className="border-border-strong hover:border-primary min-h-11 rounded-full border px-4 text-sm"
              >
                {a} <span className="text-primary underline underline-offset-4">change</span>
              </button>
            </li>
          ))}
        </ul>
        {result.message && (
          <p className="border-blush bg-blush-soft mt-5 max-w-2xl rounded-md border px-4 py-3">
            {result.message}
          </p>
        )}

        <ul className="mt-8 grid gap-6 md:grid-cols-3">
          {shown.map((m: Recommendation, i) => (
            <li
              key={m.product.slug}
              className="border-border bg-surface flex flex-col overflow-hidden rounded-md border"
            >
              <div className="relative">
                <Photo
                  src={m.product.images[0]?.url}
                  alt={m.product.images[0]?.alt ?? m.product.name}
                  sizes="(min-width: 768px) 30vw, 100vw"
                  priority={i === 0}
                />
                {i === 0 && !result.relaxed && (
                  <span className="bg-primary text-primary-foreground absolute top-3 left-3 rounded-full px-3 py-1 text-xs font-medium tracking-wide uppercase">
                    Best match
                  </span>
                )}
                {m.product.isIllustrative && (
                  <IllustrativeTag className="absolute bottom-3 left-3">
                    Illustrative image
                  </IllustrativeTag>
                )}
                <FavouriteButton
                  slug={m.product.slug}
                  name={m.product.name}
                  className="absolute top-3 right-3"
                />
              </div>
              <div className="flex flex-1 flex-col p-5">
                <h3 className="font-display text-wine text-3xl italic">{m.product.name}</h3>
                <p className="text-muted mt-1 text-sm">
                  {m.variantName} · {formatMoney(m.price)}
                </p>
                <p className="font-display mt-3 flex-1 text-xl leading-snug">“{m.reason}”</p>
                <Link
                  href={`/shop/${m.product.slug}`}
                  className={buttonClasses({ block: true }) + " mt-5"}
                >
                  Personalise this bouquet
                </Link>
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          {!showAll && result.matches.length > 3 && (
            <Button variant="outline" onClick={() => setShowAll(true)}>
              View {result.matches.length - 3} more{" "}
              {result.matches.length - 3 === 1 ? "alternative" : "alternatives"}
            </Button>
          )}
          <Button
            variant="ghost"
            onClick={() => {
              setRecipient("");
              setSentiment("");
              setStyle("");
              setBudget("");
              setCustomBudget("");
              setWhen("");
              go(0);
            }}
          >
            <RotateCcw className="size-4" aria-hidden /> Start again
          </Button>
          <Link href="/custom-order" className="link-underline">
            Ask our florist to design something
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Steps steps={STEP_LABELS} current={step} />
      <div className="mt-8 flex items-start gap-2">
        {step > 0 && (
          <button
            type="button"
            onClick={() => go(step - 1)}
            className="text-wine hover:bg-blush-soft -ml-2 flex size-11 shrink-0 items-center justify-center rounded-full"
            aria-label="Previous question"
          >
            <ArrowLeft className="size-5" aria-hidden />
          </button>
        )}
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="display-italic pt-1 text-[clamp(2rem,1.5rem+2vw,3rem)] leading-tight outline-none"
        >
          {QUESTIONS[step]}
        </h2>
      </div>
      <p className="sr-only" role="status">
        Question {step + 1} of 5
      </p>

      <div className="mt-6">
        {step === 0 && (
          <ul className="grid gap-3 sm:grid-cols-2">
            {RECIPIENTS.map((r) => (
              <li key={r.value}>
                <button
                  type="button"
                  aria-pressed={recipient === r.value}
                  onClick={() => choose(setRecipient, r.value, 1)}
                  className={cn(tile, recipient === r.value && selected)}
                >
                  {r.label}
                  {recipient === r.value && <Check className="text-primary size-5" aria-hidden />}
                </button>
              </li>
            ))}
          </ul>
        )}

        {step === 1 && (
          <ul className="grid gap-3 sm:grid-cols-2">
            {SENTIMENTS.map((s) => (
              <li key={s.value}>
                <button
                  type="button"
                  aria-pressed={sentiment === s.value}
                  onClick={() => choose(setSentiment, s.value, 2)}
                  className={cn(tile, sentiment === s.value && selected)}
                >
                  {s.label}
                  {sentiment === s.value && <Check className="text-primary size-5" aria-hidden />}
                </button>
              </li>
            ))}
          </ul>
        )}

        {step === 2 && (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {STYLES.map((st) => {
              const img = styleImages[st.value];
              const on = style === st.value;
              return (
                <li key={st.value}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => choose(setStyle, st.value, 3)}
                    className={cn(
                      "group bg-surface relative block w-full overflow-hidden rounded-md border text-left",
                      on
                        ? "border-primary ring-primary ring-2"
                        : "border-border-strong hover:border-primary",
                    )}
                  >
                    <span className="bg-ivory-deep relative block aspect-[4/5]">
                      {img && (
                        <Image
                          src={img.url}
                          alt=""
                          fill
                          sizes="(min-width: 640px) 240px, 45vw"
                          className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                      )}
                    </span>
                    <span className="flex min-h-12 items-center justify-between gap-2 px-3 py-2 font-medium">
                      {st.label}
                      {on && <Check className="text-primary size-5 shrink-0" aria-hidden />}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {step === 3 && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (budget === "custom" && parseMoneyInput(customBudget) === null) return;
              if (budget) go(4);
            }}
          >
            <ul className="grid gap-3 sm:grid-cols-2">
              {BUDGETS.map((b) => (
                <li key={b.value}>
                  <button
                    type="button"
                    aria-pressed={budget === b.value}
                    onClick={() => choose(setBudget, b.value, 4)}
                    className={cn(tile, budget === b.value && selected)}
                  >
                    {b.label}
                    {budget === b.value && <Check className="text-primary size-5" aria-hidden />}
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-5 flex flex-wrap items-end gap-3">
              <Field
                label="Or set your own limit (NLe)"
                htmlFor="finder-budget"
                className="min-w-52 flex-1"
                hint="We will never suggest anything above it."
              >
                <Input
                  id="finder-budget"
                  inputMode="decimal"
                  value={customBudget}
                  onChange={(e) => {
                    setCustomBudget(e.target.value);
                    setBudget("custom");
                  }}
                  placeholder="500"
                />
              </Field>
              <Button
                type="submit"
                variant="outline"
                disabled={budget !== "custom" || parseMoneyInput(customBudget) === null}
              >
                Use this limit
              </Button>
            </div>
          </form>
        )}

        {step === 4 && (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {days.map((d) => (
              <li key={d.date}>
                <button
                  type="button"
                  disabled={!d.open}
                  aria-pressed={when === d.date}
                  onClick={() => choose(setWhen, d.date, 5)}
                  className={cn(
                    tile,
                    "justify-center text-center disabled:cursor-not-allowed disabled:opacity-45",
                    when === d.date && selected,
                  )}
                >
                  {d.label}
                  {!d.open && <span className="sr-only"> — unavailable</span>}
                </button>
              </li>
            ))}
            <li className="col-span-2 sm:col-span-4">
              <button
                type="button"
                aria-pressed={when === "flexible"}
                onClick={() => choose(setWhen, "flexible", 5)}
                className={cn(tile, "justify-center", when === "flexible" && selected)}
              >
                I am flexible on the date
              </button>
            </li>
          </ul>
        )}
      </div>
    </div>
  );
}
