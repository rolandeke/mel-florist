import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/content/page-intro";
import { Stars } from "@/components/content/stars";
import { IllustrativeTag } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { ArrowLink, Notice } from "@/components/ui/misc";
import { formatDate } from "@/features/content/format";
import { getApprovedReviews } from "@/features/reviews/service";

export const metadata: Metadata = {
  title: "Customer reviews",
  description: "What customers have said about their flowers from Mels’ Florist Enterprise.",
  alternates: { canonical: "/reviews" },
};

// No aggregate-rating structured data is published here: seeded demonstration
// reviews are illustrative, and ratings must never be presented to search
// engines as genuine endorsements (spec §33).
export default async function ReviewsPage() {
  const reviews = await getApprovedReviews(60);
  const anyIllustrative = reviews.some((r) => r.isIllustrative);

  return (
    <>
      <PageIntro
        eyebrow="Kind words"
        title={
          <>
            From our <span className="display-italic">customers.</span>
          </>
        }
        lede="Reviews are invited after an order has been completed and are read by the shop before they appear here."
      />

      <div className="container-page pb-20 lg:pb-28">
        {anyIllustrative && (
          <Notice tone="warning" title="Illustrative demonstration reviews" className="max-w-3xl">
            The reviews marked “Illustrative review” below were written to demonstrate how this page
            works. They are not genuine customer endorsements and will be removed before launch.
          </Notice>
        )}

        {reviews.length === 0 ? (
          <div className="border-border max-w-2xl border-t pt-8">
            <h2 className="text-title">No reviews have been published yet.</h2>
            <p className="text-foreground/85 mt-3">
              Once customers begin sharing their experiences, you will find them here.
            </p>
            <Link href="/shop" className={buttonClasses() + " mt-6"}>
              Shop Flowers
            </Link>
          </div>
        ) : (
          <ul className="mt-10 columns-1 gap-6 md:columns-2 xl:columns-3 [&>li]:mb-6 [&>li]:break-inside-avoid">
            {reviews.map((r) => (
              <li key={r.id} className="border-border bg-surface rounded-md border p-6 sm:p-7">
                <Stars rating={r.rating} />
                <blockquote className="font-display text-wine mt-4 text-[1.35rem] leading-snug italic">
                  “{r.body}”
                </blockquote>
                <p className="mt-5 text-sm">
                  <span className="font-medium">{r.displayName}</span>
                  {r.productName && <span className="text-muted"> · {r.productName}</span>}
                </p>
                {!r.isIllustrative && (
                  <p className="text-muted mt-1 text-xs">
                    <time dateTime={r.createdAt.toISOString()}>{formatDate(r.createdAt)}</time>
                  </p>
                )}
                {r.ownerResponse && (
                  <div className="border-accent mt-5 border-l pl-4">
                    <p className="eyebrow !text-[0.68rem]">Reply from the shop</p>
                    <p className="text-foreground/85 mt-1 text-[0.95rem]">{r.ownerResponse}</p>
                  </div>
                )}
                {r.isIllustrative && (
                  <IllustrativeTag className="mt-4">Illustrative review</IllustrativeTag>
                )}
              </li>
            ))}
          </ul>
        )}

        <aside
          aria-labelledby="leave-review-heading"
          className="border-border mt-14 max-w-2xl border-t pt-8"
        >
          <h2 id="leave-review-heading" className="text-title">
            Ordered with us?
          </h2>
          <p className="text-foreground/85 mt-2">
            Once your order is completed you can leave a review from your order page. Open it with
            your private tracking link or from your account.
          </p>
          <ArrowLink href="/track-order" className="mt-2">
            Find your order
          </ArrowLink>
        </aside>
      </div>
    </>
  );
}
