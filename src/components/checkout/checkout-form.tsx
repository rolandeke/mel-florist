"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Store, Truck } from "lucide-react";
import { QuoteTotals } from "@/components/storefront/order-summary";
import { PromoCodeField } from "@/components/storefront/promo-code-field";
import { lineSummary } from "@/components/storefront/bag-line";
import { Button, buttonClasses } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/misc";
import { useBagLines, useCardStore, useCartStore, useHydrated } from "@/features/cart/store";
import { useQuote } from "@/features/cart/use-quote";
import { placeOrderAction, scheduleAction } from "@/features/checkout/actions";
import { checkoutSchema, type CheckoutInput } from "@/features/checkout/schema";
import type { DayAvailability } from "@/features/scheduling/domain";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils/cn";

export interface ZoneOption {
  slug: string;
  name: string;
  fee: number;
  sameDay: boolean;
  verified: boolean;
}

interface Props {
  zones: ZoneOption[];
  prefill: { name: string; phone: string; whatsapp: string; email: string } | null;
  shopAddress: string;
  refundPolicy: string;
  demo: boolean;
}

type Errors = Record<string, string>;
const STEP_TITLES = [
  "Your details",
  "Collection or delivery",
  "Date and time",
  "Review and confirm",
] as const;

const dayLabel = (date: string, isToday: boolean) => {
  const d = new Date(`${date}T00:00:00Z`);
  return {
    weekday: isToday
      ? "Today"
      : new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short" }).format(d),
    day: new Intl.DateTimeFormat("en-GB", {
      timeZone: "UTC",
      day: "numeric",
      month: "short",
    }).format(d),
  };
};

const DRAFT_KEY = "mels-checkout";
interface Draft {
  step: number;
  purchaser: { name: string; phone: string; whatsapp: string; email: string };
  forSelf: boolean;
  recipient: {
    name: string;
    phone: string;
    address: string;
    landmark: string;
    instructions: string;
    locationPin: string;
  };
  fulfilment: "collection" | "delivery";
  zoneSlug: string;
  preferences: {
    hidePrices: boolean;
    unsignedCard: boolean;
    senderPrivate: boolean;
    contactPurchaserFirst: boolean;
  };
}

/** The draft lives in sessionStorage only: it survives a look at the terms page, and is gone when the tab closes. */
function readDraft(): Partial<Draft> {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === "object" ? (parsed as Partial<Draft>) : {};
  } catch {
    return {};
  }
}

export function CheckoutForm(props: Props) {
  const hydrated = useHydrated();
  if (!hydrated)
    return (
      <p className="text-muted py-16" role="status">
        Loading checkout…
      </p>
    );
  return <CheckoutFormInner {...props} />;
}

function CheckoutFormInner({ zones, prefill, shopAddress, refundPolicy, demo }: Props) {
  const router = useRouter();
  const hydrated = true;
  const [draft] = useState(readDraft);
  const lines = useBagLines();
  const promoCode = useCartStore((s) => s.promoCode);

  const [step, setStep] = useState(Math.min(draft.step ?? 0, 2));
  const [purchaser, setPurchaser] = useState(
    draft.purchaser ?? {
      name: prefill?.name ?? "",
      phone: prefill?.phone ?? "",
      whatsapp: prefill?.whatsapp ?? "",
      email: prefill?.email ?? "",
    },
  );
  const [forSelf, setForSelf] = useState(draft.forSelf ?? false);
  const [recipient, setRecipient] = useState(
    draft.recipient ?? {
      name: "",
      phone: "",
      address: "",
      landmark: "",
      instructions: "",
      locationPin: "",
    },
  );
  const [fulfilment, setFulfilment] = useState<"collection" | "delivery">(
    draft.fulfilment ?? "collection",
  );
  const [zoneSlug, setZoneSlug] = useState<string>(
    draft.zoneSlug && zones.some((z) => z.slug === draft.zoneSlug) ? draft.zoneSlug : "",
  );
  const [date, setDate] = useState<string | null>(null);
  const [slotId, setSlotId] = useState<string>("");
  const [preferences, setPreferences] = useState(
    draft.preferences ?? {
      hidePrices: false,
      unsignedCard: false,
      senderPrivate: false,
      contactPurchaserFirst: false,
    },
  );
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [days, setDays] = useState<DayAvailability[] | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const placed = useRef(false);

  const { quote, loading } = useQuote(lines, {
    enabled: hydrated,
    fulfilment,
    zoneSlug: fulfilment === "delivery" ? zoneSlug || null : null,
    date,
  });

  // Bookable times depend on the bag's lead time, the fulfilment method and the area.
  const scheduleKey = JSON.stringify([lines, fulfilment, zoneSlug]);
  useEffect(() => {
    if (!hydrated || lines.length === 0 || step < 2) return;
    let live = true;
    scheduleAction({
      lines,
      promoCode,
      fulfilment,
      zoneSlug: fulfilment === "delivery" ? zoneSlug || null : null,
    })
      .then((d) => live && setDays(d))
      .catch(() => live && setDays([]));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scheduleKey, hydrated, step >= 2]);

  useEffect(() => {
    if (placed.current) return;
    const value: Draft = { step, purchaser, forSelf, recipient, fulfilment, zoneSlug, preferences };
    try {
      window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(value));
    } catch {
      // Storage may be unavailable (private mode); the form still works without the draft.
    }
  }, [step, purchaser, forSelf, recipient, fulfilment, zoneSlug, preferences]);

  const day = useMemo(() => days?.find((d) => d.date === date) ?? null, [days, date]);
  const recipientValue = forSelf
    ? { ...recipient, name: purchaser.name, phone: purchaser.phone }
    : recipient;

  const goTo = (n: number) => {
    setStep(n);
    setFormError(null);
    requestAnimationFrame(() => headingRef.current?.focus());
  };

  const input = (): CheckoutInput => ({
    lines,
    promoCode,
    fulfilment,
    zoneSlug: fulfilment === "delivery" ? zoneSlug || null : null,
    express: false,
    date: date ?? "",
    slotId,
    purchaser,
    recipient: recipientValue,
    preferences,
    termsAccepted: terms as true,
  });

  /** Validates with the same schema the server uses and keeps only this step's fields. */
  const validateStep = (n: number): boolean => {
    const parsed = checkoutSchema.safeParse(input());
    const all: Errors = {};
    if (!parsed.success)
      for (const issue of parsed.error.issues) all[issue.path.join(".")] ??= issue.message;
    if (fulfilment === "delivery") {
      if (!zoneSlug) all["zoneSlug"] = "Choose a delivery area.";
      if (!recipientValue.address.trim()) all["recipient.address"] = "Enter the delivery address.";
      if (!recipientValue.phone.trim())
        all["recipient.phone"] ??= "Enter a phone number we can reach at the delivery address.";
    }
    const owns = (key: string) =>
      n === 0
        ? key.startsWith("purchaser.")
        : n === 1
          ? key.startsWith("recipient.") || key === "zoneSlug"
          : n === 2
            ? key === "date" || key === "slotId"
            : key === "termsAccepted";
    const mine = Object.fromEntries(Object.entries(all).filter(([k]) => owns(k)));
    setErrors(mine);
    const first = Object.keys(mine)[0];
    if (first) {
      requestAnimationFrame(() =>
        document.getElementById(`co-${first.replace(/\./g, "-")}`)?.focus(),
      );
      return false;
    }
    return true;
  };

  const next = () => validateStep(step) && goTo(step + 1);

  const submit = async () => {
    for (let n = 0; n <= 3; n++) {
      if (!validateStep(n)) {
        if (n !== step) setStep(n);
        return;
      }
    }
    if (!quote?.valid) {
      setFormError("Something in your bag needs attention before we can take your order.");
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const result = await placeOrderAction(input());
      if (!result.ok) {
        setFormError(result.message);
        if (result.fieldErrors) setErrors(result.fieldErrors);
        setSubmitting(false);
        return;
      }
      placed.current = true;
      window.sessionStorage.removeItem(DRAFT_KEY);
      useCartStore.getState().clear();
      useCardStore.getState().clear();
      router.push(`/checkout/payment?order=${encodeURIComponent(result.reference)}`);
      return;
    } catch {
      setFormError(
        "We could not place your order just now. Nothing has been charged — please try again.",
      );
      setSubmitting(false);
    }
  };

  if (lines.length === 0 && !submitting) {
    return (
      <div className="max-w-md py-10">
        <p className="font-display text-wine text-3xl italic">Your bag is empty.</p>
        <p className="text-muted mt-2">Add a bouquet before checking out.</p>
        <Link href="/shop" className={buttonClasses() + " mt-6"}>
          Shop flowers
        </Link>
      </div>
    );
  }

  const err = (key: string) => errors[key] ?? null;
  const fid = (key: string) => `co-${key.replace(/\./g, "-")}`;
  const zone = zones.find((z) => z.slug === zoneSlug);

  const summaries: (string | null)[] = [
    purchaser.name ? `${purchaser.name} · ${purchaser.phone}` : null,
    fulfilment === "collection"
      ? `Collection from the shop · for ${recipientValue.name || "…"}`
      : `Delivery to ${zone?.name ?? "…"} · for ${recipientValue.name || "…"}`,
    date && day
      ? `${dayLabel(date, day.isToday).weekday} ${dayLabel(date, day.isToday).day} · ${day.slots.find((s) => s.id === slotId)?.label ?? ""}`
      : null,
    null,
  ];

  const section = (n: number, body: React.ReactNode) => {
    const open = step === n;
    const done = step > n;
    return (
      <section
        key={n}
        aria-labelledby={`co-step-${n}`}
        className={cn("border-border border-b py-5", open && "pb-8")}
      >
        <div className="flex items-center gap-3">
          <span
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-full border text-sm font-medium",
              done
                ? "border-primary bg-primary text-primary-foreground"
                : open
                  ? "border-primary bg-blush text-wine"
                  : "border-border-strong text-muted",
            )}
            aria-hidden
          >
            {done ? <Check className="size-4" /> : n + 1}
          </span>
          <h2
            id={`co-step-${n}`}
            ref={open ? headingRef : undefined}
            tabIndex={-1}
            className={cn(
              "font-display flex-1 text-2xl outline-none sm:text-[1.7rem]",
              !open && !done && "text-muted",
            )}
          >
            {STEP_TITLES[n]}
          </h2>
          {done && (
            <button
              type="button"
              onClick={() => goTo(n)}
              className="text-primary min-h-11 px-2 text-sm underline underline-offset-4"
            >
              Change<span className="sr-only"> {STEP_TITLES[n]?.toLowerCase()}</span>
            </button>
          )}
        </div>
        {done && summaries[n] && (
          <p className="text-muted mt-1 pl-11 text-[0.95rem]">{summaries[n]}</p>
        )}
        {open && <div className="mt-5 sm:pl-11">{body}</div>}
      </section>
    );
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-16">
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (step < 3) next();
          else void submit();
        }}
      >
        <p className="sr-only" role="status" aria-live="polite">
          Step {step + 1} of 4: {STEP_TITLES[step]}
        </p>

        {section(
          0,
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Your full name"
              htmlFor={fid("purchaser.name")}
              error={err("purchaser.name")}
              className="sm:col-span-2"
            >
              <Input
                id={fid("purchaser.name")}
                autoComplete="name"
                value={purchaser.name}
                invalid={!!err("purchaser.name")}
                onChange={(e) => setPurchaser({ ...purchaser, name: e.target.value })}
              />
            </Field>
            <Field
              label="Phone number"
              htmlFor={fid("purchaser.phone")}
              error={err("purchaser.phone")}
              hint="Include the country code if you are outside Sierra Leone."
            >
              <Input
                id={fid("purchaser.phone")}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="+232 …"
                value={purchaser.phone}
                invalid={!!err("purchaser.phone")}
                onChange={(e) => setPurchaser({ ...purchaser, phone: e.target.value })}
              />
            </Field>
            <Field
              label="WhatsApp number"
              htmlFor={fid("purchaser.whatsapp")}
              optional
              error={err("purchaser.whatsapp")}
              hint="If different from your phone number."
            >
              <Input
                id={fid("purchaser.whatsapp")}
                type="tel"
                inputMode="tel"
                value={purchaser.whatsapp}
                invalid={!!err("purchaser.whatsapp")}
                onChange={(e) => setPurchaser({ ...purchaser, whatsapp: e.target.value })}
              />
            </Field>
            <Field
              label="Email address"
              htmlFor={fid("purchaser.email")}
              optional
              error={err("purchaser.email")}
              hint="For your receipt and order updates."
              className="sm:col-span-2"
            >
              <Input
                id={fid("purchaser.email")}
                type="email"
                inputMode="email"
                autoComplete="email"
                value={purchaser.email}
                invalid={!!err("purchaser.email")}
                onChange={(e) => setPurchaser({ ...purchaser, email: e.target.value })}
              />
            </Field>
            <div className="sm:col-span-2">
              <Button type="submit">Continue</Button>
            </div>
          </div>,
        )}

        {section(
          1,
          <div className="space-y-6">
            <fieldset>
              <legend className="sr-only">How would you like to receive the order?</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {(
                  [
                    {
                      value: "collection",
                      title: "Collect from the shop",
                      text: `Free · ${shopAddress}`,
                      Icon: Store,
                    },
                    {
                      value: "delivery",
                      title: "Delivery in Freetown",
                      text: "To selected areas · fee by area",
                      Icon: Truck,
                    },
                  ] as const
                ).map(({ value, title, text, Icon }) => (
                  <label
                    key={value}
                    className={cn(
                      "flex cursor-pointer gap-3 rounded-md border p-4",
                      fulfilment === value
                        ? "border-primary bg-blush-soft ring-primary ring-1"
                        : "border-border-strong",
                    )}
                  >
                    <input
                      type="radio"
                      name="fulfilment"
                      className="mt-1 size-4 accent-[var(--burgundy)]"
                      checked={fulfilment === value}
                      onChange={() => {
                        setFulfilment(value);
                        setDate(null);
                        setSlotId("");
                        setDays(null);
                      }}
                    />
                    <span>
                      <span className="flex items-center gap-2 font-medium">
                        <Icon className="text-primary size-4" aria-hidden /> {title}
                      </span>
                      <span className="text-muted mt-0.5 block text-sm">{text}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div>
              <h3 className="font-display text-wine mb-3 text-xl">Who are the flowers for?</h3>
              <Checkbox
                id="co-for-self"
                label="They are for me"
                checked={forSelf}
                onChange={(e) => setForSelf(e.target.checked)}
              />
              {!forSelf && (
                <div className="mt-3 grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Recipient’s name"
                    htmlFor={fid("recipient.name")}
                    error={err("recipient.name")}
                  >
                    <Input
                      id={fid("recipient.name")}
                      autoComplete="off"
                      value={recipient.name}
                      invalid={!!err("recipient.name")}
                      onChange={(e) => setRecipient({ ...recipient, name: e.target.value })}
                    />
                  </Field>
                  <Field
                    label="Recipient’s phone"
                    htmlFor={fid("recipient.phone")}
                    optional={fulfilment === "collection"}
                    error={err("recipient.phone")}
                    hint={
                      fulfilment === "delivery"
                        ? "So the rider can find them. We will not spoil the surprise."
                        : undefined
                    }
                  >
                    <Input
                      id={fid("recipient.phone")}
                      type="tel"
                      inputMode="tel"
                      autoComplete="off"
                      value={recipient.phone}
                      invalid={!!err("recipient.phone")}
                      onChange={(e) => setRecipient({ ...recipient, phone: e.target.value })}
                    />
                  </Field>
                </div>
              )}
            </div>

            {fulfilment === "delivery" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Delivery area"
                  htmlFor={fid("zoneSlug")}
                  error={err("zoneSlug")}
                  hint={
                    demo
                      ? "Demonstration areas and fees — coverage is confirmed by the shop."
                      : undefined
                  }
                  className="sm:col-span-2"
                >
                  <Select
                    id={fid("zoneSlug")}
                    value={zoneSlug}
                    invalid={!!err("zoneSlug")}
                    onChange={(e) => {
                      setZoneSlug(e.target.value);
                      setDate(null);
                      setSlotId("");
                      setDays(null);
                    }}
                  >
                    <option value="">Choose an area…</option>
                    {zones.map((z) => (
                      <option key={z.slug} value={z.slug}>
                        {z.name} — {formatMoney(z.fee)}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field
                  label="Street address"
                  htmlFor={fid("recipient.address")}
                  error={err("recipient.address")}
                  className="sm:col-span-2"
                >
                  <Input
                    id={fid("recipient.address")}
                    autoComplete="off"
                    value={recipient.address}
                    invalid={!!err("recipient.address")}
                    onChange={(e) => setRecipient({ ...recipient, address: e.target.value })}
                  />
                </Field>
                <Field
                  label="Nearest landmark"
                  htmlFor={fid("recipient.landmark")}
                  optional
                  error={err("recipient.landmark")}
                  hint="A junction, shop or building the rider will recognise."
                >
                  <Input
                    id={fid("recipient.landmark")}
                    value={recipient.landmark}
                    onChange={(e) => setRecipient({ ...recipient, landmark: e.target.value })}
                  />
                </Field>
                <Field
                  label="Location link"
                  htmlFor={fid("recipient.locationPin")}
                  optional
                  error={err("recipient.locationPin")}
                  hint="Paste a shared map pin if you have one."
                >
                  <Input
                    id={fid("recipient.locationPin")}
                    value={recipient.locationPin}
                    onChange={(e) => setRecipient({ ...recipient, locationPin: e.target.value })}
                  />
                </Field>
                <Field
                  label="Delivery instructions"
                  htmlFor={fid("recipient.instructions")}
                  optional
                  className="sm:col-span-2"
                >
                  <Textarea
                    id={fid("recipient.instructions")}
                    rows={2}
                    className="min-h-20"
                    maxLength={300}
                    value={recipient.instructions}
                    onChange={(e) => setRecipient({ ...recipient, instructions: e.target.value })}
                  />
                </Field>
                <p className="text-muted text-sm sm:col-span-2">
                  Not on the list?{" "}
                  <Link href="/contact" className="text-primary underline underline-offset-4">
                    Ask the shop
                  </Link>{" "}
                  whether we can reach you.
                </p>
              </div>
            )}
            <Button type="submit">Continue</Button>
          </div>,
        )}

        {section(
          2,
          <div className="space-y-5">
            {!days ? (
              <p className="text-muted" role="status">
                Checking available times…
              </p>
            ) : (
              <>
                {/* min-w-0: a fieldset is min-content wide by default, which would let the day strip widen the page. */}
                <fieldset className="min-w-0">
                  <legend className="mb-2 text-sm font-medium">
                    {fulfilment === "collection" ? "Collection day" : "Delivery day"}
                  </legend>
                  <div
                    id={fid("date")}
                    tabIndex={-1}
                    // relative: keeps the visually hidden radios inside this scroller instead of widening the page.
                    className="no-scrollbar relative -mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 outline-none sm:mx-0 sm:flex-wrap sm:px-0"
                  >
                    {days.map((d) => {
                      const l = dayLabel(d.date, d.isToday);
                      const on = d.date === date;
                      return (
                        <label
                          key={d.date}
                          title={d.open ? undefined : d.reason}
                          className={cn(
                            "flex w-[4.6rem] shrink-0 snap-start flex-col items-center rounded-md border px-2 py-2.5 text-center",
                            d.open ? "cursor-pointer" : "cursor-not-allowed opacity-45",
                            on
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border-strong",
                          )}
                        >
                          <input
                            type="radio"
                            name="date"
                            className="sr-only"
                            disabled={!d.open}
                            checked={on}
                            onChange={() => {
                              setDate(d.date);
                              setSlotId("");
                            }}
                          />
                          <span className="text-xs tracking-wide uppercase">{l.weekday}</span>
                          <span className="mt-0.5 font-medium whitespace-nowrap">{l.day}</span>
                          {!d.open && <span className="sr-only">Unavailable. {d.reason}</span>}
                        </label>
                      );
                    })}
                  </div>
                  {err("date") && (
                    <p role="alert" className="text-error mt-2 text-sm font-medium">
                      {err("date")}
                    </p>
                  )}
                </fieldset>

                {day && (
                  <fieldset>
                    <legend className="mb-2 text-sm font-medium">
                      {fulfilment === "collection" ? "Collection time" : "Delivery window"}
                    </legend>
                    <div
                      id={fid("slotId")}
                      tabIndex={-1}
                      className="grid grid-cols-2 gap-2 outline-none sm:grid-cols-3"
                    >
                      {day.slots.map((sl) => (
                        <label
                          key={sl.id}
                          className={cn(
                            "flex min-h-12 flex-col items-center justify-center rounded-md border px-3 py-1.5 text-center text-[0.95rem]",
                            sl.available ? "cursor-pointer" : "cursor-not-allowed opacity-45",
                            sl.id === slotId
                              ? "border-primary bg-blush-soft text-wine ring-primary font-medium ring-1"
                              : "border-border-strong",
                          )}
                        >
                          <input
                            type="radio"
                            name="slot"
                            className="sr-only"
                            disabled={!sl.available}
                            checked={sl.id === slotId}
                            onChange={() => setSlotId(sl.id)}
                          />
                          {sl.label}
                          {!sl.available && <span className="text-xs">{sl.reason}</span>}
                        </label>
                      ))}
                    </div>
                    {err("slotId") && (
                      <p role="alert" className="text-error mt-2 text-sm font-medium">
                        {err("slotId")}
                      </p>
                    )}
                  </fieldset>
                )}
                {day?.isToday && quote && (
                  <Notice tone="info">
                    Same-day orders need{" "}
                    {quote.policy.sameDayDepositPercent === 100
                      ? "payment in full"
                      : `a ${quote.policy.sameDayDepositPercent}% initial payment`}{" "}
                    so we can start on your flowers straight away.
                  </Notice>
                )}
                <p className="text-muted text-sm">Times are shown in Freetown time (GMT).</p>
              </>
            )}
            <Button type="submit">Continue</Button>
          </div>,
        )}

        {section(
          3,
          <div className="space-y-6">
            {quote && (
              <ul className="divide-border border-border divide-y border-y">
                {quote.lines.map((l) => (
                  <li key={l.id} className="py-3">
                    <div className="flex justify-between gap-4">
                      <p className="font-display text-wine text-xl italic">
                        {l.name}
                        {l.quantity > 1 && (
                          <span className="text-muted font-sans text-sm not-italic">
                            {" "}
                            × {l.quantity}
                          </span>
                        )}
                      </p>
                      <p className="tabular-nums">{formatMoney(l.lineTotal)}</p>
                    </div>
                    <p className="text-muted text-sm">{lineSummary(l).join(" · ")}</p>
                    {l.card && <p className="mt-1 text-sm">Card: “{l.card.message}”</p>}
                    {[...l.issues, ...l.notices].map((m) => (
                      <p key={m} className="text-error mt-1 text-sm font-medium">
                        {m}
                      </p>
                    ))}
                  </li>
                ))}
              </ul>
            )}

            <fieldset>
              <legend className="font-display text-wine mb-1 text-xl">Is it a surprise?</legend>
              <Checkbox
                id="pref-hide"
                label="Leave prices off anything the recipient sees"
                checked={preferences.hidePrices}
                onChange={(e) => setPreferences({ ...preferences, hidePrices: e.target.checked })}
              />
              <Checkbox
                id="pref-private"
                label="Keep my name private from the recipient"
                description="We still hold your details for the order."
                checked={preferences.senderPrivate}
                onChange={(e) =>
                  setPreferences({ ...preferences, senderPrivate: e.target.checked })
                }
              />
              <Checkbox
                id="pref-unsigned"
                label="Leave the greeting card unsigned"
                checked={preferences.unsignedCard}
                onChange={(e) => setPreferences({ ...preferences, unsignedCard: e.target.checked })}
              />
              <Checkbox
                id="pref-contact"
                label="Contact me first, not the recipient, if there are questions"
                checked={preferences.contactPurchaserFirst}
                onChange={(e) =>
                  setPreferences({ ...preferences, contactPurchaserFirst: e.target.checked })
                }
              />
            </fieldset>

            {quote && (
              <Notice tone="info" title="How payment works">
                A minimum payment of <strong>{formatMoney(quote.deposit.minimumDue)}</strong>{" "}
                secures this order
                {quote.deposit.minimumDue < quote.total
                  ? `; the balance of ${formatMoney(quote.total - quote.deposit.minimumDue)} is settled before ${fulfilment === "delivery" ? "delivery" : quote.policy.allowBalanceAtPickup ? "or at collection" : "collection"}.`
                  : "."}{" "}
                You will choose how much to pay on the next screen. Your order is confirmed by the
                shop once payment is verified.
              </Notice>
            )}
            <details className="text-muted text-sm">
              <summary className="text-primary min-h-11 cursor-pointer py-2 underline underline-offset-4">
                Cancellations and refunds
              </summary>
              <p className="pb-2">{refundPolicy}</p>
            </details>

            <div>
              <Checkbox
                id={fid("termsAccepted")}
                checked={terms}
                onChange={(e) => setTerms(e.target.checked)}
                aria-describedby={err("termsAccepted") ? "terms-error" : undefined}
                label={
                  <>
                    I agree to the{" "}
                    <Link
                      href="/terms"
                      target="_blank"
                      className="text-primary underline underline-offset-4"
                    >
                      order terms
                    </Link>{" "}
                    and{" "}
                    <Link
                      href="/refund-policy"
                      target="_blank"
                      className="text-primary underline underline-offset-4"
                    >
                      refund policy
                    </Link>
                    .
                  </>
                }
              />
              {err("termsAccepted") && (
                <p id="terms-error" role="alert" className="text-error text-sm font-medium">
                  {err("termsAccepted")}
                </p>
              )}
            </div>

            {formError && <Notice tone="error">{formError}</Notice>}
            <Button type="submit" size="lg" block loading={submitting} disabled={!quote || loading}>
              Continue to payment
            </Button>
            <p className="text-muted text-center text-sm">
              Nothing is charged until you approve the payment on the next step.
            </p>
          </div>,
        )}
      </form>

      <aside aria-label="Order summary" className="lg:sticky lg:top-28 lg:self-start">
        <div className="border-border bg-surface rounded-md border p-5 sm:p-6">
          <h2 className="text-title mb-4">Your order</h2>
          {quote ? (
            <>
              <ul className="mb-4 space-y-2 text-[0.95rem]">
                {quote.lines.map((l) => (
                  <li key={l.id} className="flex justify-between gap-3">
                    <span>
                      {l.name}{" "}
                      <span className="text-muted">
                        · {l.variantName}
                        {l.quantity > 1 ? ` × ${l.quantity}` : ""}
                      </span>
                    </span>
                    <span className="shrink-0 tabular-nums">{formatMoney(l.lineTotal)}</span>
                  </li>
                ))}
              </ul>
              <PromoCodeField quote={quote} error={err("promoCode")} className="mb-5" />
              <div aria-busy={loading}>
                <QuoteTotals quote={quote} />
              </div>
            </>
          ) : (
            <p className="text-muted" role="status">
              Pricing your order…
            </p>
          )}
          <Link href="/cart" className="link-underline mt-4 text-sm">
            Edit bag
          </Link>
        </div>
      </aside>
    </div>
  );
}
