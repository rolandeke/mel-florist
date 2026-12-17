import { ActionForm } from "@/components/admin/action-form";
import { Field, Input } from "@/components/ui/field";
import { resolveRefundAction } from "@/features/admin/ops-actions";

/**
 * Complete or decline an open refund. With the demo provider the transfer is
 * simulated; with Monime the owner refunds in the Monime dashboard and records
 * how it was sent here, so the two fields become mandatory (enforced on the server).
 */
export function RefundResolve({ refundId, simulated }: { refundId: string; simulated: boolean }) {
  return (
    <div className="no-print grid gap-4">
      <ActionForm
        action={resolveRefundAction}
        className="grid gap-3"
        submitLabel={simulated ? "Approve and send refund (simulated)" : "Mark refund as sent"}
        submitProps={{ size: "sm" }}
      >
        <input type="hidden" name="refundId" value={refundId} />
        <input type="hidden" name="decision" value="complete" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="How it was sent" htmlFor={`refund-method-${refundId}`} optional={simulated}>
            <Input
              id={`refund-method-${refundId}`}
              name="method"
              maxLength={80}
              required={!simulated}
              placeholder="e.g. Orange Money"
            />
          </Field>
          <Field label="Reference" htmlFor={`refund-reference-${refundId}`} optional={simulated}>
            <Input
              id={`refund-reference-${refundId}`}
              name="reference"
              maxLength={80}
              required={!simulated}
            />
          </Field>
        </div>
      </ActionForm>
      <ActionForm
        action={resolveRefundAction}
        submitLabel="Decline refund"
        submitProps={{ size: "sm", variant: "outline" }}
      >
        <input type="hidden" name="refundId" value={refundId} />
        <input type="hidden" name="decision" value="reject" />
      </ActionForm>
    </div>
  );
}

const REFUND_STATUS: Record<string, string> = {
  requested: "Awaiting review",
  approved: "Approved",
  completed: "Completed",
  rejected: "Declined",
};
export const refundStatusLabel = (status: string): string => REFUND_STATUS[status] ?? status;
export const isOpenRefund = (status: string): boolean =>
  status === "requested" || status === "approved";
