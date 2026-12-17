"use client";

import { startTransition, useActionState } from "react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";

type State = { ok: boolean; message: string } | null;

/**
 * Form wired to a server action that returns `{ ok, message }`.
 * Shows the outcome inline and announces it to assistive technology.
 */
export function ActionForm({
  action,
  children,
  className,
  submitLabel,
  submitProps,
  hideMessageOnSuccess,
}: {
  action: (prev: State, formData: FormData) => Promise<State>;
  children?: React.ReactNode;
  className?: string;
  submitLabel?: string;
  submitProps?: ButtonProps;
  hideMessageOnSuccess?: boolean;
}) {
  const [state, formAction, pending] = useActionState<State, FormData>(action, null);
  return (
    <form
      action={formAction}
      className={className}
      // Submitting through a transition (rather than letting React reset the form)
      // keeps what was typed when the server reports a validation error.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(() => formAction(data));
      }}
    >
      {children}
      {submitLabel && (
        <Button type="submit" loading={pending} {...submitProps}>
          {submitLabel}
        </Button>
      )}
      {state && !(state.ok && hideMessageOnSuccess) && (
        <p
          role={state.ok ? "status" : "alert"}
          className={cn("mt-2 text-sm font-medium", state.ok ? "text-success" : "text-error")}
        >
          {state.message}
        </p>
      )}
    </form>
  );
}
