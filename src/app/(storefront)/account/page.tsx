import Link from "next/link";
import { OrderList } from "@/components/account/order-list";
import { customerOrders, requireCustomer } from "@/features/account/queries";

export default async function AccountPage() {
  const { customer } = await requireCustomer();
  const orders = await customerOrders(customer.id);
  return (
    <>
      <div className="mb-4 flex items-end justify-between gap-4">
        <h1 className="text-title">Recent orders</h1>
        {orders.length > 3 && (
          <Link href="/account/orders" className="link-underline text-sm">
            All orders
          </Link>
        )}
      </div>
      <OrderList orders={orders.slice(0, 3)} />
    </>
  );
}
