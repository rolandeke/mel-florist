import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { AddressForm } from "@/components/account/forms";
import { schema as s } from "@/db/client";
import { removeAddressAction } from "@/features/account/actions";
import { requireCustomer } from "@/features/account/queries";

export const metadata: Metadata = { title: "Addresses" };

export default async function AccountAddressesPage() {
  const { customer, db } = await requireCustomer();
  const addresses = await db
    .select()
    .from(s.customerAddresses)
    .where(eq(s.customerAddresses.customerId, customer.id))
    .orderBy(s.customerAddresses.createdAt);
  return (
    <>
      <h1 className="text-title">Saved addresses</h1>
      <p className="text-muted mt-1 mb-6 max-w-xl text-sm">
        Keep the people you send flowers to. Addresses are private to your account.
      </p>
      {addresses.length > 0 && (
        <ul className="mb-10 grid gap-3 sm:grid-cols-2">
          {addresses.map((a) => (
            <li key={a.id} className="border-border bg-surface rounded-md border p-4">
              <p className="font-display text-wine text-xl">{a.label}</p>
              <p className="text-[0.95rem]">
                {a.recipientName}
                {a.phone ? ` · ${a.phone}` : ""}
              </p>
              <p className="text-muted text-[0.95rem]">
                {a.address}
                {a.landmark ? ` (${a.landmark})` : ""}
              </p>
              <form action={removeAddressAction.bind(null, a.id)}>
                <button
                  type="submit"
                  className="text-primary mt-1 min-h-11 text-sm underline underline-offset-4"
                >
                  Remove<span className="sr-only"> {a.label}</span>
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
      <h2 className="font-display text-wine mb-4 text-2xl">Add an address</h2>
      <AddressForm />
    </>
  );
}
