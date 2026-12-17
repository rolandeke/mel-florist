"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/misc";
import { startPaymentAction } from "@/features/checkout/actions";
import { formatMoney, parseMoneyInput } from "@/lib/money";
import { cn } from "@/lib/utils/cn";

interface Option {
  choice: "full" | "minimum" | "custom";
  amount: number;
  remainingAfter: number;
  label: string;
}

interface Props {
  target: { reference: string } | { token: string };
  options: Option[];
  customRange: { min: number; max: number } | null;
  balanceNote: string;
  demo: boolean;
}

/** Amount selection. The figures come from the server; the chosen amount is re-validated there. */
export function PaymentChooser({ target, options, customRange, balanceNote, demo }: Props) {
  const [choice, setChoice] = useState<Option["choice"]>(options[0]?.choice ?? "full");
  const [custom, setCustom] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const customAmount = parseMoneyInput(custom);
  const amount =
    choice === "custom" ? customAmount : (options.find((o) => o.choice === choice)?.amount ?? null);
  const remaining =
    amount !== null && customRange
      ? customRange.max - amount
      : (options.find((o) => o.choice === choice)?.remainingAfter ?? 0);

  const pay = () => {
    if (choice === "custom" && customRange) {
      if (customAmount === null) return setError("Enter an amount in NLe, for example 400.");
      if (customAmount < customRange.min)
        return setError(`The minimum payment for this order is ${formatMoney(customRange.min)}.`);
      if (customAmount > customRange.max)
        return setError(`The most you can pay is ${formatMoney(customRange.max)}.`);
    }
    if (amount === null) return;
    setError(null);
    start(async () => {
      const result = await startPaymentAction(target, amount);
      if (result && !result.ok) setError(result.message);
    });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        pay();
      }}
      noValidate
    >
      <fieldset>
        <legend className="font-display text-wine mb-3 text-2xl">
          How much would you like to pay now?
        </legend>
        <div className="grid gap-3">
          {options.map((o) => (
            <label
              key={o.choice}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-md border p-4",
                choice === o.choice
                  ? "border-primary bg-blush-soft ring-primary ring-1"
                  : "border-border-strong",
              )}
            >
              <input
                type="radio"
                name="amount"
                className="mt-1 size-4 accent-[var(--burgundy)]"
                checked={choice === o.choice}
                onChange={() => (setChoice(o.choice), setError(null))}
              />
              <span className="flex-1">
                <span className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <span className="font-medium">{o.label}</span>
                  <span className="text-lg font-semibold tabular-nums">
                    {formatMoney(o.amount)}
                  </span>
                </span>
                <span className="text-muted mt-0.5 block text-sm">
                  {o.remainingAfter > 0
                    ? `Balance of ${formatMoney(o.remainingAfter)} — ${balanceNote}`
                    : "Nothing more to pay."}
                </span>
              </span>
            </label>
          ))}
          {customRange && (
            <label
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-md border p-4",
                choice === "custom"
                  ? "border-primary bg-blush-soft ring-primary ring-1"
                  : "border-border-strong",
              )}
            >
              <input
                type="radio"
                name="amount"
                className="mt-1 size-4 accent-[var(--burgundy)]"
                checked={choice === "custom"}
                onChange={() => (setChoice("custom"), setError(null))}
              />
              <span className="flex-1">
                <span className="font-medium">Pay another amount</span>
                <span className="text-muted mt-0.5 block text-sm">
                  Between {formatMoney(customRange.min)} and {formatMoney(customRange.max)}.
                </span>
              </span>
            </label>
          )}
        </div>
      </fieldset>

      {choice === "custom" && customRange && (
        <Field
          label="Amount to pay now (NLe)"
          htmlFor="custom-amount"
          className="mt-4"
          error={error}
          hint={
            customAmount !== null &&
            customAmount >= customRange.min &&
            customAmount <= customRange.max
              ? `Balance afterwards: ${formatMoney(customRange.max - customAmount)}`
              : undefined
          }
        >
          <Input
            id="custom-amount"
            inputMode="decimal"
            autoComplete="off"
            value={custom}
            invalid={!!error}
            onChange={(e) => setCustom(e.target.value)}
            placeholder={String(customRange.min / 100)}
          />
        </Field>
      )}
      {error && choice !== "custom" && (
        <Notice tone="error" className="mt-4">
          {error}
        </Notice>
      )}

      <Button
        type="submit"
        size="lg"
        block
        className="mt-6"
        loading={pending}
        disabled={amount === null && choice !== "custom"}
      >
        {amount !== null ? `Pay ${formatMoney(amount)}` : "Pay now"}
      </Button>
      <p className="text-muted mt-3 text-center text-sm" aria-live="polite">
        {amount !== null && remaining > 0
          ? `You will have ${formatMoney(remaining)} left to pay.`
          : ""}
      </p>
      <p className="text-muted mt-1 text-center text-sm">
        {demo
          ? "Demonstration: you will be taken to a simulated payment page. No real money is charged."
          : "You will be taken to our payment partner to approve the payment securely. We never ask for your mobile money PIN or card details on this site."}
      </p>
    </form>
  );
}
