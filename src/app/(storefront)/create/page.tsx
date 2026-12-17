import { getEnv } from "@/config/env";
import type { Metadata } from "next";
import Link from "next/link";
import { BouquetBuilder } from "@/components/builder/bouquet-builder";
import { buttonClasses } from "@/components/ui/button";
import { loadCatalogue } from "@/features/catalogue/queries";
import { getActivePolicy } from "@/features/settings/service";

export const metadata: Metadata = {
  title: "Create your bouquet",
  description:
    "Design your own bouquet stem by stem, or let our florist create something for your occasion and budget.",
};

export default async function CreatePage() {
  const [catalogue, policy] = await Promise.all([loadCatalogue(), getActivePolicy()]);
  const flowers = catalogue.flowers.filter((f) => f.builderEnabled && f.builderVariants.length > 0);
  return (
    <div className="container-page py-10 lg:py-16">
      <header className="mb-10 max-w-3xl">
        <p className="eyebrow mb-3">Create your bouquet</p>
        <h1 className="text-section">
          Design it yourself, <em className="display-italic">stem by stem.</em>
        </h1>
        <p className="text-muted mt-3">
          Choose your flowers and colours, then the wrapping, ribbon and a message. We make it by
          hand.
        </p>
      </header>
      {flowers.length > 0 ? (
        <BouquetBuilder
          flowers={flowers}
          wraps={catalogue.wraps}
          ribbons={catalogue.ribbons}
          extras={catalogue.extras}
          depositPercent={policy.config.customBouquetDepositPercent}
          demo={getEnv().isDemo}
        />
      ) : (
        <p className="text-muted">The bouquet builder is not available at the moment.</p>
      )}

      <section
        aria-labelledby="choice-heading"
        className="border-border bg-blush-soft mt-16 rounded-md border px-6 py-9 sm:px-10 lg:mt-24"
      >
        <p className="eyebrow mb-2">Florist’s Choice</p>
        <h2 id="choice-heading" className="text-title">
          Rather leave it to us?
        </h2>
        <p className="mt-2 max-w-xl">
          Tell us the occasion, the colours you love and your budget. Our florist designs the
          bouquet and sends you a quotation — nothing is charged until you accept it.
        </p>
        <Link href="/custom-order" className={buttonClasses() + " mt-5"}>
          Request a Florist’s Choice bouquet
        </Link>
      </section>
    </div>
  );
}
