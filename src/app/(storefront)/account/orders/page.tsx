import type { Metadata } from "next";
import { OrderList } from "@/components/account/order-list";
import { customerOrders, requireCustomer } from "@/features/account/queries";

export const metadata: Metadata = { title: "Orders" };

export default async function AccountOrdersPage() {
  const { customer } = await requireCustomer();
  return (
    <>
      <h1 className="text-title mb-4">Your orders</h1>
      <OrderList orders={await customerOrders(customer.id)} />
    </>
  );
}
