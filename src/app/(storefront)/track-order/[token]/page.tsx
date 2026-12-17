import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { OrderView } from "@/components/orders/order-view";
import { ReviewForm } from "@/components/orders/review-form";
import { getDb, schema as s } from "@/db/client";
import { findOrderByToken, loadOrderDetail } from "@/features/orders/services/access";
import { getSettings } from "@/features/settings/service";

export const metadata: Metadata = {
  title: "Order tracking",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function TrackOrderTokenPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const order = await findOrderByToken(token);
  if (!order) notFound();
  const db = await getDb();
  const [detail, settings, [review]] = await Promise.all([
    loadOrderDetail(order.id),
    getSettings(),
    db.select({ id: s.reviews.id }).from(s.reviews).where(eq(s.reviews.orderId, order.id)).limit(1),
  ]);

  return (
    <div className="container-page py-8 lg:py-14">
      <OrderView
        order={order}
        detail={detail}
        token={token}
        showTrackingLink={false}
        whatsappNumber={settings.business.whatsapp}
        photoUrl={`/track-order/${token}/photo`}
        heading={
          <>
            <p className="eyebrow mb-2">Order tracking</p>
            <h1 className="text-section">Order {order.reference}</h1>
          </>
        }
      >
        {order.status === "COMPLETED" && (
          <section
            aria-labelledby="review-heading"
            className="border-border bg-surface mt-8 rounded-md border p-5 sm:p-6"
          >
            <h2 id="review-heading" className="text-title">
              How did we do?
            </h2>
            {review ? (
              <p className="text-muted mt-2">Thank you — we have your review for this order.</p>
            ) : (
              <div className="mt-4">
                <ReviewForm token={token} defaultName={order.purchaser.name.split(" ")[0] ?? ""} />
              </div>
            )}
          </section>
        )}
      </OrderView>
    </div>
  );
}
