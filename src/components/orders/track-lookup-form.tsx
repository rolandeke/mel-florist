"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { trackLookupAction, type LookupState } from "@/features/orders/actions";

export function TrackLookupForm() {
  const [state, action, pending] = useActionState<LookupState | null, FormData>(
    trackLookupAction,
    null,
  );
  return (
    <form action={action} className="space-y-4" noValidate>
      <Field
        label="Tracking link or code"
        htmlFor="code"
        error={state?.message}
        hint="Paste the private link from your order confirmation."
      >
        <Input
          id="code"
          name="code"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          invalid={!!state?.message}
          required
        />
      </Field>
      <Button type="submit" loading={pending}>
        Find my order
      </Button>
    </form>
  );
}
