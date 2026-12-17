import type { Metadata } from "next";
import Link from "next/link";
import { Photo } from "@/components/ui/photo";
import { loadCatalogue } from "@/features/catalogue/queries";

export const metadata: Metadata = {
  title: "Shop by occasion",
  description:
    "Flowers for birthdays, anniversaries, graduations, thank-yous, sympathy and every moment in between.",
};

export default async function OccasionsPage() {
  const { occasions, products } = await loadCatalogue();
  return (
    <div className="container-page py-10 lg:py-16">
      <p className="eyebrow mb-3">Shop by occasion</p>
      <h1 className="text-section">What are we celebrating?</h1>
      <ul className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5 lg:gap-6">
        {occasions.map((o) => {
          const count = products.filter((p) => p.occasions.includes(o.slug)).length;
          return (
            <li key={o.slug}>
              <Link
                href={`/occasions/${o.slug}`}
                className="group border-border bg-surface block h-full overflow-hidden rounded-md border"
              >
                <Photo
                  src={o.image}
                  alt=""
                  sizes="(min-width: 1024px) 20vw, 45vw"
                  imgClassName="transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                />
                <div className="px-4 py-4 text-center">
                  <h2 className="font-display text-2xl">{o.name}</h2>
                  <p className="text-muted mt-1 text-sm">{o.description}</p>
                  <p className="text-primary mt-2 text-xs tracking-wide uppercase">
                    {count} {count === 1 ? "bouquet" : "bouquets"}
                  </p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
