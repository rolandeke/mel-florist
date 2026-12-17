import type { Metadata } from "next";
import { BagPage } from "@/components/storefront/bag-page";
import { loadCatalogue } from "@/features/catalogue/queries";

export const metadata: Metadata = { title: "Your bag" };

export default async function CartPage() {
  const { products } = await loadCatalogue();
  return (
    <div className="container-page py-10 lg:py-16">
      <h1 className="text-section mb-8">Your bag</h1>
      <BagPage productNames={Object.fromEntries(products.map((p) => [p.slug, p.name]))} />
    </div>
  );
}
