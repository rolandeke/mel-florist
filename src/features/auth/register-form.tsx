"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/misc";
import { registerAction, type AuthState } from "./actions";

/** Controlled so a validation error never wipes what the visitor typed (the password is the exception). */
export function RegisterForm() {
  const [state, action, pending] = useActionState<AuthState | null, FormData>(registerAction, null);
  const err = (k: string) => state?.fields?.[k] ?? null;
  return (
    <form action={action} className="space-y-4" noValidate>
      {state?.message && <Notice tone="error">{state.message}</Notice>}
      <Field label="Full name" htmlFor="name" error={err("name")}>
        <Input id="name" name="name" autoComplete="name" invalid={!!err("name")} required />
      </Field>
      <Field label="Email address" htmlFor="email" error={err("email")}>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          invalid={!!err("email")}
          required
        />
      </Field>
      <Field
        label="Phone number"
        htmlFor="phone"
        error={err("phone")}
        hint="Include the country code if outside Sierra Leone."
      >
        <Input
          id="phone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          invalid={!!err("phone")}
          required
        />
      </Field>
      <Field
        label="Password"
        htmlFor="password"
        error={err("password")}
        hint="At least 10 characters."
      >
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          invalid={!!err("password")}
          required
          minLength={10}
        />
      </Field>
      <Button type="submit" block size="lg" loading={pending}>
        Create account
      </Button>
    </form>
  );
}
