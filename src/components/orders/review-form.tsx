"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/misc";
import { submitReviewAction, type ReviewState } from "@/features/orders/actions";

export function ReviewForm({ token, defaultName }: { token: string; defaultName: string }) {
  const [state, action, pending] = useActionState<ReviewState | null, FormData>(
    submitReviewAction.bind(null, token),
    null,
  );
  if (state?.ok) return <Notice tone="success">{state.message}</Notice>;
  return (
    <form action={action} className="space-y-4">
      {state && !state.ok && <Notice tone="error">{state.message}</Notice>}
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Your rating</legend>
        <div className="flex flex-wrap gap-2">
          {[5, 4, 3, 2, 1].map((n) => (
            <label
              key={n}
              className="border-border-strong has-[:checked]:border-primary has-[:checked]:bg-blush-soft flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--focus-ring)]"
            >
              <input
                type="radio"
                name="rating"
                value={n}
                defaultChecked={n === 5}
                className="sr-only"
              />
              {n} {n === 1 ? "star" : "stars"}
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Your review" htmlFor="review-body">
        <Textarea id="review-body" name="body" rows={4} maxLength={600} required />
      </Field>
      <Field
        label="Name to show"
        htmlFor="review-name"
        hint="For example your first name and initial."
      >
        <Input
          id="review-name"
          name="displayName"
          maxLength={40}
          defaultValue={defaultName}
          required
        />
      </Field>
      <Button type="submit" loading={pending}>
        Send review
      </Button>
    </form>
  );
}
