import type { Metadata } from "next";
import { ProductForm } from "@/components/admin/catalogue/product-form";
import { PageHeader } from "@/components/admin/ui";
import { saveProductAction } from "@/features/admin/catalogue-actions";
import { emptyProductForm, getProductFormOptions } from "@/features/admin/catalogue-queries";
import { requireAdminPage } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Add a product" };

export default async function NewProductPage() {
  await requireAdminPage("catalogue.manage");
  const options = await getProductFormOptions();
  return (
    <>
      <PageHeader
        title="Add a product"
        description="New products are saved as drafts. Publish from the product list when everything looks right."
        back={{ href: "/admin/products", label: "Products" }}
      />
      <ProductForm
        version="new"
        action={saveProductAction}
        initial={emptyProductForm()}
        options={options}
      />
    </>
  );
}
