import { getEnv } from "@/config/env";
import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { getDb, schema as s } from "@/db/client";
import { getActivePolicy, getSettings } from "@/features/settings/service";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Checkout", robots: { index: false, follow: false } };

export default async function CheckoutPage() {
  const db = await getDb();
  const [zones, policy, settings, session] = await Promise.all([
    db
      .select()
      .from(s.deliveryZones)
      .where(eq(s.deliveryZones.active, true))
      .orderBy(asc(s.deliveryZones.sortOrder)),
    getActivePolicy(),
    getSettings(),
    getSession(),
  ]);
  let prefill = null;
  if (session?.role === "customer") {
    const [c] = await db
      .select()
      .from(s.customers)
      .where(eq(s.customers.userId, session.userId))
      .limit(1);
    if (c)
      prefill = {
        name: c.name,
        phone: c.phone,
        whatsapp: c.whatsapp && c.whatsapp !== c.phone ? c.whatsapp : "",
        email: c.email ?? "",
      };
  }
  const a = settings.business.address;
  return (
    <div className="container-page py-8 lg:py-14">
      <h1 className="text-section mb-6 lg:mb-8">Checkout</h1>
      <CheckoutForm
        zones={zones.map((z) => ({
          slug: z.slug,
          name: z.name,
          fee: z.fee,
          sameDay: z.sameDay,
          verified: z.verified,
        }))}
        prefill={prefill}
        shopAddress={`${a.street}, ${a.landmark}`}
        refundPolicy={policy.config.refundPolicy}
        demo={getEnv().isDemo}
      />
    </div>
  );
}
