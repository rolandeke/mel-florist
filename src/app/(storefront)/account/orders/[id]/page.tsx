import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { OrderView } from "@/components/orders/order-view";
import { schema as s } from "@/db/client";
import { requireCustomer } from "@/features/account/queries";
import { loadOrderDetail } from "@/features/orders/services/access";
import { getSettings } from "@/features/settings/service";

export const metadata: Metadata = { title: "Order" };

export default async function AccountOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, { customer, db }] = await Promise.all([params, requireCustomer()]);
  // The ownership check is part of the query: another customer's order id simply does not exist here.
  const [order] = await db
    .select()
    .from(s.orders)
    .where(and(eq(s.orders.id, id), eq(s.orders.customerId, customer.id)))
    .limit(1);
  if (!order) notFound();
  const [detail, settings] = await Promise.all([loadOrderDetail(order.id), getSettings()]);
  return (
    <OrderView
      order={order}
      detail={detail}
      token={null}
      whatsappNumber={settings.business.whatsapp}
      photoUrl={`/order-confirmation/${order.reference}/photo`}
      heading={
        <>
          <Link
            href="/account/orders"
            className="text-primary mb-2 inline-flex min-h-9 items-center text-sm underline underline-offset-4"
          >
            ← All orders
          </Link>
          <h1 className="text-section">Order {order.reference}</h1>
        </>
      }
    />
  );
}
