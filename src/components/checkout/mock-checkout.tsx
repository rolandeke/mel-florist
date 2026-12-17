"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/misc";
import { mockCheckoutAction } from "@/features/payments/actions";

const MORE = [
  { outcome: "pending", label: "Leave pending", text: "The provider has not decided yet." },
  { outcome: "expired", label: "Let the session expire", text: "The customer never approved it." },
  {
    outcome: "underpaid",
    label: "Pay the wrong amount",
    text: "Arrives NLe 50 short; flagged for review, never auto-accepted.",
  },
  {
    outcome: "duplicate",
    label: "Send the success event twice",
    text: "Proves a payment is only credited once.",
  },
] as const;

export function MockCheckout({
  sessionId,
  attemptReference,
  amountLabel,
}: {
  sessionId: string;
  attemptReference: string;
  amountLabel: string;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (outcome: string) =>
    start(async () => {
      const r = await mockCheckoutAction(sessionId, attemptReference, outcome);
      if (r.returnUrl) window.location.assign(r.returnUrl);
      else if (r.message) setError(r.message);
    });
  return (
    <div>
      {error && (
        <Notice tone="error" className="mb-4">
          {error}
        </Notice>
      )}
      <div className="grid gap-3">
        <Button size="lg" block loading={pending} onClick={() => run("success")}>
          Approve payment of {amountLabel}
        </Button>
        <div className="grid grid-cols-2 gap-3">
          <Button variant="outline" disabled={pending} onClick={() => run("failed")}>
            Decline
          </Button>
          <Button variant="outline" disabled={pending} onClick={() => run("cancelled")}>
            Cancel
          </Button>
        </div>
      </div>
      <details className="border-border-strong mt-6 rounded-md border border-dashed px-4">
        <summary className="text-wine min-h-12 cursor-pointer py-3 text-sm font-medium">
          More outcomes to demonstrate
        </summary>
        <ul className="grid gap-3 pb-4">
          {MORE.map((m) => (
            <li key={m.outcome} className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-muted text-sm">{m.text}</span>
              <Button variant="outline" size="sm" disabled={pending} onClick={() => run(m.outcome)}>
                {m.label}
              </Button>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
