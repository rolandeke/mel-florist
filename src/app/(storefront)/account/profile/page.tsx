import type { Metadata } from "next";
import { ProfileForm } from "@/components/account/forms";
import { requireCustomer } from "@/features/account/queries";

export const metadata: Metadata = { title: "Your details" };

export default async function AccountProfilePage() {
  const { customer, session } = await requireCustomer();
  return (
    <>
      <h1 className="text-title mb-5">Your details</h1>
      <ProfileForm
        profile={{
          name: customer.name,
          phone: customer.phone,
          whatsapp: customer.whatsapp ?? "",
          email: session.email,
          notifyWhatsapp: customer.notifyWhatsapp,
          notifyEmail: customer.notifyEmail,
          notifySms: customer.notifySms,
          marketingOptIn: customer.marketingOptIn,
        }}
      />
    </>
  );
}
