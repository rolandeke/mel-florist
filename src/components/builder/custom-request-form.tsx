"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/misc";
import { submitCustomRequestAction, type RequestState } from "@/features/custom-orders/actions";
import { COLOUR_SWATCHES } from "@/features/catalogue/types";

interface Props {
  occasions: { slug: string; name: string }[];
  flowers: { slug: string; name: string }[];
  recipients: readonly { value: string; label: string }[];
  minDate: string;
  prefill: { name: string; phone: string; email: string } | null;
  /** A design from the bouquet builder that could not be priced automatically. */
  builder?: string | null;
  /** Occasion name to preselect, e.g. from the Sympathy page. */
  occasion?: string | null;
  /** Starting text for the notes, e.g. the funeral tribute being asked about. */
  instructions?: string | null;
}

const chip =
  "flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-border-strong px-4 text-sm has-[:checked]:border-primary has-[:checked]:bg-blush-soft has-[:checked]:text-wine has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus-ring)]";

export function CustomRequestForm({
  occasions,
  flowers,
  recipients,
  minDate,
  prefill,
  builder,
  occasion,
  instructions,
}: Props) {
  const [state, action, pending] = useActionState<RequestState | null, FormData>(
    submitCustomRequestAction,
    null,
  );
  const err = (k: string) => state?.fields?.[k] ?? null;
  return (
    <form action={action} className="space-y-8" noValidate>
      {state?.message && <Notice tone="error">{state.message}</Notice>}
      {builder && <input type="hidden" name="builder" value={builder} />}

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="font-display text-wine mb-3 text-2xl sm:col-span-2">
          About the bouquet
        </legend>
        <Field label="Occasion" htmlFor="cr-occasion" optional>
          <Select id="cr-occasion" name="occasion" defaultValue={occasion ?? ""}>
            <option value="">Choose…</option>
            {occasions.map((o) => (
              <option key={o.slug} value={o.name}>
                {o.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Who is it for?" htmlFor="cr-recipient" optional>
          <Select id="cr-recipient" name="recipientType" defaultValue="">
            <option value="">Choose…</option>
            {recipients.map((r) => (
              <option key={r.value} value={r.label}>
                {r.label}
              </option>
            ))}
          </Select>
        </Field>
        <div className="sm:col-span-2">
          <p className="mb-2 text-sm font-medium" id="cr-colours">
            Preferred colours <span className="text-muted font-normal">(optional)</span>
          </p>
          <div className="flex flex-wrap gap-2" role="group" aria-labelledby="cr-colours">
            {Object.entries(COLOUR_SWATCHES)
              .filter(([k]) => k !== "mixed")
              .map(([k, c]) => (
                <label key={k} className={chip}>
                  <input type="checkbox" name="colours" value={c.name} className="sr-only" />
                  <span
                    className="size-5 rounded-full border border-black/10"
                    style={{ background: c.hex }}
                    aria-hidden
                  />
                  {c.name}
                </label>
              ))}
          </div>
        </div>
        <div className="sm:col-span-2">
          <p className="mb-2 text-sm font-medium" id="cr-flowers">
            Flowers you love <span className="text-muted font-normal">(optional)</span>
          </p>
          <div className="flex flex-wrap gap-2" role="group" aria-labelledby="cr-flowers">
            {flowers.map((f) => (
              <label key={f.slug} className={chip}>
                <input type="checkbox" name="preferredFlowers" value={f.name} className="sr-only" />
                {f.name}
              </label>
            ))}
          </div>
        </div>
        <Field
          label="Anything to avoid?"
          htmlFor="cr-avoid"
          optional
          hint="Colours, flowers or scents."
          className="sm:col-span-2"
        >
          <Input id="cr-avoid" name="avoid" maxLength={200} />
        </Field>
        <Field
          label="Your budget (NLe)"
          htmlFor="cr-budget"
          error={err("budget")}
          hint="We design to your budget and send a quotation before anything is charged."
        >
          <Input
            id="cr-budget"
            name="budget"
            inputMode="numeric"
            invalid={!!err("budget")}
            placeholder="800"
            required
          />
        </Field>
        <Field label="Date needed" htmlFor="cr-date" optional error={err("fulfilmentDate")}>
          <Input
            id="cr-date"
            name="fulfilmentDate"
            type="date"
            min={minDate}
            invalid={!!err("fulfilmentDate")}
          />
        </Field>
        <Field label="Collection or delivery" htmlFor="cr-fulfilment">
          <Select id="cr-fulfilment" name="fulfilment" defaultValue="collection">
            <option value="collection">Collect from the shop</option>
            <option value="delivery">Delivery in Freetown</option>
          </Select>
        </Field>
        <Field
          label="Reference photograph"
          htmlFor="cr-image"
          optional
          error={err("referenceImage")}
          hint="JPEG, PNG or WebP up to 5 MB. Only the shop can see it."
        >
          <input
            id="cr-image"
            name="referenceImage"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="field-input file:bg-blush file:text-wine file:mr-3 file:rounded file:border-0 file:px-3 file:py-1.5 file:text-sm"
          />
        </Field>
        <Field
          label="Tell us what you have in mind"
          htmlFor="cr-notes"
          optional
          className="sm:col-span-2"
        >
          <Textarea
            id="cr-notes"
            name="instructions"
            rows={4}
            maxLength={800}
            defaultValue={instructions ?? undefined}
          />
        </Field>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="font-display text-wine mb-3 text-2xl sm:col-span-2">
          How we reach you
        </legend>
        <Field label="Your name" htmlFor="cr-name" error={err("name")}>
          <Input
            id="cr-name"
            name="name"
            autoComplete="name"
            defaultValue={prefill?.name}
            invalid={!!err("name")}
            required
          />
        </Field>
        <Field label="Phone or WhatsApp" htmlFor="cr-phone" error={err("phone")}>
          <Input
            id="cr-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            defaultValue={prefill?.phone}
            invalid={!!err("phone")}
            required
          />
        </Field>
        <Field
          label="Email address"
          htmlFor="cr-email"
          optional
          error={err("email")}
          className="sm:col-span-2"
        >
          <Input
            id="cr-email"
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={prefill?.email}
            invalid={!!err("email")}
          />
        </Field>
      </fieldset>

      <div>
        <Button type="submit" size="lg" loading={pending}>
          Send my request
        </Button>
        <p className="text-muted mt-3 text-sm">
          No payment is taken now. If you accept our quotation, a minimum payment secures the order.
        </p>
      </div>
    </form>
  );
}
