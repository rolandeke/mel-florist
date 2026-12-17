import type { Metadata } from "next";
import { FavouritesList } from "@/components/products/favourites-list";
import { loadCatalogue } from "@/features/catalogue/queries";

export const metadata: Metadata = { title: "Favourites" };

export default async function AccountFavouritesPage() {
  const { products } = await loadCatalogue();
  return (
    <>
      <h1 className="text-title">Your favourites</h1>
      <p className="text-muted mt-1 text-sm">Favourites are kept on this device.</p>
      <FavouritesList products={products} />
    </>
  );
}
