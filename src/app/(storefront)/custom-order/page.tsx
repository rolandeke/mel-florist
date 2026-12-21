import type { Metadata } from "next";
import { findPublishedTribute } from "@/features/tributes/service";
import { eq } from "drizzle-orm";
import { CustomRequestForm } from "@/components/builder/custom-request-form";
import { getDb, schema as s } from "@/db/client";
import { loadCatalogue } from "@/features/catalogue/queries";
import { RECIPIENTS } from "@/features/flower-finder/engine";
import { businessDate } from "@/features/scheduling/domain";
import { getActivePolicy } from "@/features/settings/service";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Florist’s Choice — request a custom bouquet",
  description:
    "Tell us the occasion, colours and budget. Our florist designs something just for you and sends a quotation before anything is charged.",
};

export default async function CustomOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ design?: string; occasion?: string; tribute?: string }>;
}) {
  const [{ design, occasion, tribute: tributeSlug }, catalogue, policy, session] =
    await Promise.all([searchParams, loadCatalogue(), getActivePolicy(), getSession()]);
  const tribute = await findPublishedTribute(tributeSlug);
  let prefill = null;
  if (session?.role === "customer") {
    const db = await getDb();
    const [c] = await db
      .select()
      .from(s.customers)
      .where(eq(s.customers.userId, session.userId))
      .limit(1);
    if (c) prefill = { name: c.name, phone: c.phone, email: c.email ?? "" };
  }
  return (
    <div className="container-page py-10 lg:py-16">
      <div className="mx-auto max-w-3xl">
        <p className="eyebrow mb-3">Florist’s Choice</p>
        <h1 className="text-section">
          Tell us the feeling. <em className="display-italic">We will design the flowers.</em>
        </h1>
        <ol className="border-border my-8 grid gap-4 border-y py-6 text-[0.95rem] sm:grid-cols-3">
          {[
            "Share the occasion, colours and budget.",
            "We send you a quotation — nothing is charged for asking.",
            `Accept it and pay a ${policy.config.customBouquetDepositPercent}% minimum to secure your order.`,
          ].map((text, i) => (
            <li key={text} className="flex gap-3">
              <span className="font-display text-accent text-3xl leading-none">{i + 1}</span>
              <span>{text}</span>
            </li>
          ))}
        </ol>
        <CustomRequestForm
          occasions={catalogue.occasions}
          flowers={catalogue.flowers}
          recipients={RECIPIENTS}
          minDate={businessDate(new Date())}
          prefill={prefill}
          builder={design && design.length < 4000 ? design : null}
          occasion={catalogue.occasions.find((o) => o.slug === occasion)?.name ?? null}
          instructions={
            tribute ? `I would like a quotation for the ${tribute.name.toLowerCase()}.` : null
          }
        />
      </div>
    </div>
  );
}
