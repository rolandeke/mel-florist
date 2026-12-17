import type { Metadata } from "next";
import { FavouritesList } from "@/components/products/favourites-list";
import { loadCatalogue } from "@/features/catalogue/queries";

export const metadata: Metadata = { title: "Favourites" };

export default async function FavouritesPage() {
  const { products } = await loadCatalogue();
  return (
    <div className="container-page py-10 lg:py-16">
      <p className="eyebrow mb-3">Saved for later</p>
      <h1 className="text-section">Your favourites</h1>
      <FavouritesList products={products} />
    </div>
  );
}
