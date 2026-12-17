import { createHash } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/admin/action-form";
import { ProductForm } from "@/components/admin/catalogue/product-form";
import { PageHeader, Panel } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { productRowAction, saveProductAction } from "@/features/admin/catalogue-actions";
import { getAdminProduct, getProductFormOptions } from "@/features/admin/catalogue-queries";
import { requireAdminPage } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Edit product" };

const STATUS_LABEL = { published: "Published", draft: "Draft", archived: "Archived" } as const;
const STATUS_TONE = { published: "success", draft: "warning", archived: "neutral" } as const;

function Quick({ id, op, label }: { id: string; op: string; label: string }) {
  return (
    <ActionForm
      action={productRowAction}
      submitLabel={label}
      submitProps={{ variant: "outline", size: "sm" }}
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="op" value={op} />
    </ActionForm>
  );
}

export default async function EditProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage("catalogue.manage");
  const { id } = await params;
  const [{ created }, product, options] = await Promise.all([
    searchParams,
    getAdminProduct(id),
    getProductFormOptions(),
  ]);
  if (!product) notFound();
  const archived = product.status === "archived";

  return (
    <>
      <PageHeader
        title={product.form.name}
        description={`Product code ${product.sku}`}
        back={{ href: "/admin/products", label: "Products" }}
        actions={
          product.status === "published" ? (
            <Link
              href={`/shop/${product.form.slug}`}
              className={buttonClasses({ variant: "ghost", size: "sm" })}
            >
              View in the shop
            </Link>
          ) : undefined
        }
      />
      {created && (
        <p
          role="status"
          className="border-success/25 bg-success-surface text-success mb-4 rounded-md border px-4 py-3 text-sm font-medium"
        >
          Draft saved. Check the details below, then publish when you are ready.
        </p>
      )}
      <Panel className="mb-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-wrap gap-1.5">
            <Badge tone={STATUS_TONE[product.status]}>{STATUS_LABEL[product.status]}</Badge>
            {product.featured && <Badge tone="info">Featured</Badge>}
            {!product.enabled && <Badge tone="warning">Temporarily disabled</Badge>}
            {product.form.isIllustrative && <Badge tone="neutral">Illustrative</Badge>}
          </div>
          <div className="flex flex-wrap gap-2">
            {archived ? (
              <Quick id={id} op="restore" label="Restore as draft" />
            ) : (
              <>
                <Quick
                  id={id}
                  op={product.status === "published" ? "unpublish" : "publish"}
                  label={product.status === "published" ? "Unpublish" : "Publish"}
                />
                <Quick
                  id={id}
                  op={product.featured ? "unfeature" : "feature"}
                  label={product.featured ? "Stop featuring" : "Feature"}
                />
                <Quick
                  id={id}
                  op={product.enabled ? "disable" : "enable"}
                  label={product.enabled ? "Disable temporarily" : "Enable again"}
                />
                <Quick id={id} op="archive" label="Archive" />
              </>
            )}
            <Quick id={id} op="duplicate" label="Duplicate" />
          </div>
        </div>
      </Panel>
      <ProductForm
        version={createHash("sha1").update(JSON.stringify(product.form)).digest("hex")}
        action={saveProductAction}
        initial={product.form}
        options={options}
      />
    </>
  );
}
