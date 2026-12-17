import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/admin/action-form";
import { formatDate } from "@/components/admin/settings/format";
import { PageHeader } from "@/components/admin/ui";
import { Badge, IllustrativeTag } from "@/components/ui/badge";
import { Field, Textarea } from "@/components/ui/field";
import { moderateReviewAction, respondReviewAction } from "@/features/admin/settings-actions";
import { getReviewsForModeration, type ReviewStatus } from "@/features/admin/settings-queries";
import { requireAdminPage } from "@/lib/auth/session";
import { cn } from "@/lib/utils/cn";

export const metadata: Metadata = { title: "Reviews" };

const TABS: { status: ReviewStatus; label: string }[] = [
  { status: "pending", label: "Pending" },
  { status: "approved", label: "Approved" },
  { status: "rejected", label: "Rejected" },
];
const EMPTY: Record<ReviewStatus, string> = {
  pending: "No reviews are waiting. New reviews from completed orders appear here first.",
  approved: "No reviews have been approved yet.",
  rejected: "No reviews have been rejected.",
};

function Decision({
  id,
  decision,
  label,
  variant,
}: {
  id: string;
  decision: "approve" | "reject" | "hold";
  label: string;
  variant: "primary" | "outline" | "ghost";
}) {
  return (
    <ActionForm
      action={moderateReviewAction}
      submitLabel={label}
      submitProps={{ variant, size: "sm" }}
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="decision" value={decision} />
    </ActionForm>
  );
}

export default async function ReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireAdminPage("reviews.moderate");
  const params = await searchParams;
  const status: ReviewStatus = TABS.some((t) => t.status === params.status)
    ? (params.status as ReviewStatus)
    : "pending";
  const { rows, totals } = await getReviewsForModeration(status);

  return (
    <>
      <PageHeader
        title="Reviews"
        description="Reviews are checked before they appear. Only approved reviews are shown on the storefront."
      />
      <nav
        aria-label="Review status"
        className="border-border mb-6 flex gap-1 overflow-x-auto border-b"
      >
        {TABS.map((t) => (
          <Link
            key={t.status}
            href={`/admin/reviews?status=${t.status}`}
            aria-current={t.status === status ? "page" : undefined}
            className={cn(
              "-mb-px inline-flex min-h-11 items-center gap-2 border-b-2 px-4 whitespace-nowrap",
              t.status === status
                ? "border-primary text-primary font-medium"
                : "text-muted hover:text-foreground border-transparent",
            )}
          >
            {t.label}
            <span className="bg-muted-surface rounded-full px-2 py-0.5 text-xs tabular-nums">
              {totals[t.status]}
            </span>
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <p className="border-border bg-surface text-muted rounded-lg border px-5 py-12 text-center">
          {EMPTY[status]}
        </p>
      ) : (
        <ul className="space-y-4">
          {rows.map((r) => (
            <li key={r.id} className="border-border bg-surface rounded-lg border p-5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <p className="font-medium">{r.displayName}</p>
                <p className="text-accent-deep" aria-hidden>
                  {"★".repeat(r.rating)}
                  <span className="text-border-strong">{"★".repeat(5 - r.rating)}</span>
                </p>
                <span className="sr-only">Rated {r.rating} out of 5</span>
                {r.isIllustrative && <IllustrativeTag>Illustrative demo review</IllustrativeTag>}
                {r.status === "approved" && <Badge tone="success">Approved</Badge>}
                {r.status === "rejected" && <Badge tone="error">Rejected</Badge>}
              </div>
              <p className="text-muted mt-1 text-sm">
                {r.productName ?? "Order"} · {r.orderReference ?? "order removed"} ·{" "}
                {formatDate(r.createdAt)}
              </p>
              <p className="mt-3 max-w-3xl whitespace-pre-line">{r.body}</p>
              {r.isIllustrative && (
                <p className="text-muted mt-2 text-sm">
                  This is demonstration content, not a genuine customer review. It stays labelled as
                  illustrative wherever it is shown.
                </p>
              )}

              <div className="mt-4 flex flex-wrap gap-2">
                {r.status !== "approved" && (
                  <Decision id={r.id} decision="approve" label="Approve" variant="primary" />
                )}
                {r.status !== "rejected" && (
                  <Decision id={r.id} decision="reject" label="Reject" variant="outline" />
                )}
                {r.status !== "pending" && (
                  <Decision
                    id={r.id}
                    decision="hold"
                    label="Move back to pending"
                    variant="ghost"
                  />
                )}
              </div>

              <details className="border-border mt-4 border-t pt-3" open={!!r.ownerResponse}>
                <summary className="text-primary inline-flex min-h-11 cursor-pointer items-center underline underline-offset-4">
                  {r.ownerResponse ? "Your reply" : "Write a reply"}
                </summary>
                <ActionForm
                  action={respondReviewAction}
                  submitLabel="Save reply"
                  submitProps={{ variant: "outline", size: "sm" }}
                  className="mt-2 max-w-2xl space-y-3"
                >
                  <input type="hidden" name="id" value={r.id} />
                  <Field
                    label={`Reply to ${r.displayName}`}
                    htmlFor={`response-${r.id}`}
                    hint="Shown publicly under the review once it is approved. Clear the box and save to remove it."
                  >
                    <Textarea
                      id={`response-${r.id}`}
                      name="response"
                      defaultValue={r.ownerResponse ?? ""}
                      maxLength={500}
                      className="min-h-20"
                    />
                  </Field>
                </ActionForm>
              </details>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
