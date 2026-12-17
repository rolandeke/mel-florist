"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/misc";
import { loginAction, type AuthState } from "./actions";

interface DemoAccount {
  label: string;
  email: string;
}

export function LoginForm({
  area,
  demoAccounts,
  demoPassword,
}: {
  area: "admin" | "customer";
  demoAccounts?: DemoAccount[];
  demoPassword?: string;
}) {
  const [state, action, pending] = useActionState<AuthState | null, FormData>(
    loginAction.bind(null, area),
    null,
  );
  return (
    <form action={action} className="space-y-4" noValidate>
      {state?.message && <Notice tone="error">{state.message}</Notice>}
      <Field label="Email address" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="username" required />
      </Field>
      <Field label="Password" htmlFor="password">
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </Field>
      <Button type="submit" block size="lg" loading={pending}>
        Sign in
      </Button>
      {demoAccounts && demoAccounts.length > 0 && demoPassword && (
        <div className="border-accent bg-warning-surface/50 rounded-md border border-dashed p-4 text-sm">
          <p className="text-wine font-semibold">Demonstration accounts</p>
          <p className="text-foreground/80 mt-1">
            These exist only in demo mode. Choose one to fill in the form.
          </p>
          <ul className="mt-3 grid gap-2">
            {demoAccounts.map((a) => (
              <li key={a.email}>
                <button
                  type="button"
                  className="border-border-strong bg-surface hover:border-primary min-h-11 w-full rounded-md border px-3 text-left"
                  onClick={(e) => {
                    const form = e.currentTarget.form!;
                    (form.elements.namedItem("email") as HTMLInputElement).value = a.email;
                    (form.elements.namedItem("password") as HTMLInputElement).value = demoPassword;
                  }}
                >
                  <span className="font-medium">{a.label}</span>{" "}
                  <span className="text-muted">· {a.email}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </form>
  );
}
