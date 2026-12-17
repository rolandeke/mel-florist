"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/misc";
import { respondToQuotationAction, type RequestState } from "@/features/custom-orders/actions";

export function QuotationResponse({ token, acceptLabel }: { token: string; acceptLabel: string }) {
  const [accept, acceptAction, accepting] = useActionState<RequestState | null>(
    respondToQuotationAction.bind(null, token, "accept"),
    null,
  );
  const [decline, declineAction, declining] = useActionState<RequestState | null>(
    respondToQuotationAction.bind(null, token, "decline"),
    null,
  );
  const message = accept?.message ?? decline?.message;
  return (
    <div>
      {message && (
        <Notice tone="error" className="mb-4">
          {message}
        </Notice>
      )}
      <div className="flex flex-wrap gap-3">
        <form action={acceptAction}>
          <Button type="submit" size="lg" loading={accepting} disabled={declining}>
            {acceptLabel}
          </Button>
        </form>
        <form action={declineAction}>
          <Button
            type="submit"
            size="lg"
            variant="outline"
            loading={declining}
            disabled={accepting}
          >
            Decline
          </Button>
        </form>
      </div>
    </div>
  );
}
