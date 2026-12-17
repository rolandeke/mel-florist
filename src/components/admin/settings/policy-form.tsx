"use client";

import { useState } from "react";
import { ActionForm } from "@/components/admin/action-form";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/field";
import { savePolicyAction } from "@/features/admin/settings-actions";
import { calculateDeposit } from "@/features/deposits/domain/calculate";
import type { PaymentPolicyConfig } from "@/features/deposits/domain/types";
import { formatMoney, nle, parseMoneyInput } from "@/lib/money";
import { moneyInputValue } from "./format";

type Toggles = Pick<
  PaymentPolicyConfig,
  | "deliveryFeeUpfront"
  | "allowFullPayment"
  | "allowCustomAmount"
  | "balanceReminders"
  | "balanceRequiredBeforeDispatch"
  | "allowBalanceAtPickup"
>;

const percentOf = (raw: string): number | null => {
  if (!/^\d{1,3}$/.test(raw.trim())) return null;
  const n = Number(raw.trim());
  return n >= 1 && n <= 100 ? n : null;
};

/**
 * Editor for the payment policy. The preview below the fields is an estimate
 * only: the server validates the values and recalculates when it is saved.
 */
export function PolicyForm({ policy }: { policy: PaymentPolicyConfig }) {
  const [percents, setPercents] = useState({
    defaultDepositPercent: String(policy.defaultDepositPercent),
    customBouquetDepositPercent: String(policy.customBouquetDepositPercent),
    sameDayDepositPercent: String(policy.sameDayDepositPercent),
  });
  const [floor, setFloor] = useState(moneyInputValue(policy.minimumDepositAmount));
  const [expiry, setExpiry] = useState(String(policy.paymentExpiryMinutes));
  const [balanceHours, setBalanceHours] = useState(String(policy.balanceDueHoursBefore));
  const [refundPolicy, setRefundPolicy] = useState(policy.refundPolicy);
  const [note, setNote] = useState("");
  const [toggles, setToggles] = useState<Toggles>({
    deliveryFeeUpfront: policy.deliveryFeeUpfront,
    allowFullPayment: policy.allowFullPayment,
    allowCustomAmount: policy.allowCustomAmount,
    balanceReminders: policy.balanceReminders,
    balanceRequiredBeforeDispatch: policy.balanceRequiredBeforeDispatch,
    allowBalanceAtPickup: policy.allowBalanceAtPickup,
  });

  const def = percentOf(percents.defaultDepositPercent);
  const custom = percentOf(percents.customBouquetDepositPercent);
  const sameDay = percentOf(percents.sameDayDepositPercent);
  const floorAmount = floor.trim() === "" ? 0 : parseMoneyInput(floor);

  const percentError = (value: number | null) =>
    value === null ? "Enter a whole number from 1 to 100." : null;

  let estimate: { label: string; total: number; due: number }[] | null = null;
  if (def !== null && custom !== null && sameDay !== null && floorAmount !== null) {
    const draft: PaymentPolicyConfig = {
      ...policy,
      ...toggles,
      defaultDepositPercent: def,
      customBouquetDepositPercent: custom,
      sameDayDepositPercent: sameDay,
      minimumDepositAmount: floorAmount,
    };
    try {
      const run = (label: string, isCustom: boolean, deliveryFee: number, today: boolean) => {
        const r = calculateDeposit({
          lines: [{ key: "a", label: "Order", amount: nle(700), isCustom }],
          deliveryFee,
          sameDay: today,
          policy: draft,
        });
        return { label, total: r.total, due: r.minimumDue };
      };
      estimate = [
        run("Bouquet order, collected", false, 0, false),
        run("Bouquet order, delivered later", false, nle(50), false),
        run("Bouquet order, delivered today", false, nle(50), true),
        run("Custom bouquet, delivered later", true, nle(50), false),
      ];
    } catch {
      estimate = null;
    }
  }

  const toggle = (key: keyof Toggles) => ({
    id: key,
    name: key,
    checked: toggles[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      setToggles((t) => ({ ...t, [key]: e.target.checked })),
  });
  const percentField = (key: keyof typeof percents) => ({
    id: key,
    name: key,
    inputMode: "numeric" as const,
    value: percents[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      setPercents((p) => ({ ...p, [key]: e.target.value })),
  });

  return (
    <ActionForm
      action={savePolicyAction}
      submitLabel="Save as a new policy version"
      className="space-y-8"
    >
      <fieldset className="space-y-4">
        <legend className="font-display text-2xl italic">Minimum initial payment</legend>
        <p className="text-muted max-w-2xl text-sm">
          Every order needs an initial payment before it can be confirmed. Enter 100 to require
          payment in full. A deposit of 0% is not possible.
        </p>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field
            label="Default deposit (%)"
            htmlFor="defaultDepositPercent"
            hint="Applies to ordinary orders."
            error={percentError(def)}
          >
            <Input {...percentField("defaultDepositPercent")} invalid={def === null} required />
          </Field>
          <Field
            label="Custom bouquets (%)"
            htmlFor="customBouquetDepositPercent"
            hint="Made-to-order arrangements."
            error={percentError(custom)}
          >
            <Input
              {...percentField("customBouquetDepositPercent")}
              invalid={custom === null}
              required
            />
          </Field>
          <Field
            label="Same-day orders (%)"
            htmlFor="sameDayDepositPercent"
            hint="Orders for today."
            error={percentError(sameDay)}
          >
            <Input {...percentField("sameDayDepositPercent")} invalid={sameDay === null} required />
          </Field>
        </div>
        <p className="text-muted text-sm">
          Where more than one rule applies to an item, the highest percentage is used.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Minimum deposit amount (NLe)"
            htmlFor="minimumDepositAmount"
            hint="The least any order must pay up front. Enter 0 for no minimum."
            error={floorAmount === null ? "Enter an amount such as 100 or 99.50." : null}
          >
            <Input
              id="minimumDepositAmount"
              name="minimumDepositAmount"
              inputMode="decimal"
              value={floor}
              onChange={(e) => setFloor(e.target.value)}
              invalid={floorAmount === null}
            />
          </Field>
          <div className="self-end">
            <Checkbox
              {...toggle("deliveryFeeUpfront")}
              label="Collect the whole delivery fee with the initial payment"
              description="When off, the delivery fee follows the deposit percentage instead."
            />
          </div>
        </div>
      </fieldset>

      <div className="border-blush bg-blush-soft rounded-md border px-4 py-4" aria-live="polite">
        <p className="text-wine font-medium">Estimate with the values above (not yet saved)</p>
        {estimate ? (
          <ul className="mt-2 space-y-1 text-[0.95rem]">
            {estimate.map((e) => (
              <li key={e.label} className="flex flex-wrap justify-between gap-x-4">
                <span>
                  {e.label} · {formatMoney(e.total)}
                </span>
                <span className="font-medium tabular-nums">minimum {formatMoney(e.due)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-[0.95rem]">Enter valid values to see an estimate.</p>
        )}
        <p className="text-muted mt-2 text-sm">
          This is an on-screen estimate. The figures are recalculated on the server when you save.
        </p>
      </div>

      <fieldset className="space-y-2">
        <legend className="font-display text-2xl italic">What customers may choose</legend>
        <Checkbox
          {...toggle("allowFullPayment")}
          label="Offer “Pay in full”"
          description="Customers can settle the whole order at checkout."
        />
        <Checkbox
          {...toggle("allowCustomAmount")}
          label="Allow another amount above the minimum"
          description="Customers can pay any amount between the minimum and the order total."
        />
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="font-display text-2xl italic">Paying the balance</legend>
        <div className="space-y-2">
          <Checkbox
            {...toggle("balanceRequiredBeforeDispatch")}
            label="Balance must be settled before a delivery is dispatched"
          />
          <Checkbox
            {...toggle("allowBalanceAtPickup")}
            label="Collection orders may settle the balance at the shop"
          />
          <Checkbox {...toggle("balanceReminders")} label="Send balance payment reminders" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Balance due (hours before delivery or collection)"
            htmlFor="balanceDueHoursBefore"
            hint="From 0 to 336 hours (14 days)."
          >
            <Input
              id="balanceDueHoursBefore"
              name="balanceDueHoursBefore"
              inputMode="numeric"
              value={balanceHours}
              onChange={(e) => setBalanceHours(e.target.value)}
              required
            />
          </Field>
          <Field
            label="Payment window (minutes)"
            htmlFor="paymentExpiryMinutes"
            hint="How long an unpaid order is held, from 5 to 1,440 minutes."
          >
            <Input
              id="paymentExpiryMinutes"
              name="paymentExpiryMinutes"
              inputMode="numeric"
              value={expiry}
              onChange={(e) => setExpiry(e.target.value)}
              required
            />
          </Field>
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="font-display text-2xl italic">Refund policy</legend>
        <Field
          label="Refund policy shown to customers"
          htmlFor="refundPolicy"
          hint="Plain wording. Shown wherever payment terms are explained."
        >
          <Textarea
            id="refundPolicy"
            name="refundPolicy"
            value={refundPolicy}
            onChange={(e) => setRefundPolicy(e.target.value)}
            maxLength={1200}
            required
          />
        </Field>
        <Field
          label="Note for this version"
          htmlFor="note"
          optional
          hint="For your own records, for example why the policy changed."
        >
          <Input
            id="note"
            name="note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={200}
          />
        </Field>
      </fieldset>
    </ActionForm>
  );
}
