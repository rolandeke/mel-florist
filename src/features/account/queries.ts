import "server-only";
import { desc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb, schema as s } from "@/db/client";
import { isStaffRole } from "@/lib/auth/permissions";
import { requireCustomerPage } from "@/lib/auth/session";

/** The signed-in customer's own record. Staff are sent to the dashboard; nobody can load another customer. */
export async function requireCustomer() {
  const session = await requireCustomerPage();
  if (isStaffRole(session.role)) redirect("/admin");
  const db = await getDb();
  const [customer] = await db
    .select()
    .from(s.customers)
    .where(eq(s.customers.userId, session.userId))
    .limit(1);
  if (!customer) redirect("/login");
  return { session, customer, db };
}

export async function customerOrders(customerId: string) {
  const db = await getDb();
  return db
    .select()
    .from(s.orders)
    .where(eq(s.orders.customerId, customerId))
    .orderBy(desc(s.orders.createdAt))
    .limit(100);
}
