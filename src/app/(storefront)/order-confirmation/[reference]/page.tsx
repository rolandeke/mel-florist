import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OrderView } from "@/components/orders/order-view";
import { Notice } from "@/components/ui/misc";
import { findAuthorisedOrder, loadOrderDetail } from "@/features/orders/services/access";
import { netPaid } from "@/features/orders/services/core";
import { getSettings } from "@/features/settings/service";

export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false } };

const PAYMENT_NOTES: Record<string, { tone: "success" | "warning" | "info"; text: string }> = {
  failed: {
    tone: "warning",
    text: "That payment did not go through and nothing was taken. Anything you paid earlier is safe.",
  },
  cancelled: {
    tone: "warning",
    text: "The payment was cancelled. Anything you paid earlier is safe.",
  },
  expired: {
    tone: "warning",
    text: "That payment session expired before it was approved. Nothing was taken.",
  },
  pending: {
    tone: "info",
    text: "Your payment is still being confirmed. We will update this page as soon as it is verified — there is no need to pay again.",
  },
};

export default async function OrderConfirmationPage({
  params,
  searchParams,
}: {
  params: Promise<{ reference: string }>;
  searchParams: Promise<{ payment?: string }>;
}) {
  const [{ reference }, { payment }] = await Promise.all([params, searchParams]);
  const found = await findAuthorisedOrder(reference);
  if (!found) notFound();
  const { order, token } = found;
  const [detail, settings] = await Promise.all([loadOrderDetail(order.id), getSettings()]);
  const secured =
    netPaid(order) >= order.minimumDue &&
    !["CANCELLED", "DECLINED", "EXPIRED"].includes(order.status);
  // The query string is only a hint about which message to show; what is displayed is read from the database.
  const note = payment && payment !== "received" ? PAYMENT_NOTES[payment] : null;

  return (
    <div className="container-page py-8 lg:py-14">
      <OrderView
        order={order}
        detail={detail}
        token={token}
        whatsappNumber={settings.business.whatsapp}
        photoUrl={`/order-confirmation/${order.reference}/photo`}
        heading={
          <>
            <p className="eyebrow mb-2">Order {order.reference}</p>
            <h1 className="text-section">
              {secured ? <>Thank you, {order.purchaser.name.split(" ")[0]}.</> : "Your order"}
            </h1>
            {secured && order.status === "AWAITING_CONFIRMATION" && (
              <p className="text-muted mt-2 max-w-xl">
                Your payment has been verified. The shop will confirm your order shortly and then
                begin arranging your flowers.
              </p>
            )}
          </>
        }
      >
        {note && (
          <Notice tone={note.tone} className="mt-5">
            {note.text}
          </Notice>
        )}
      </OrderView>
    </div>
  );
}
