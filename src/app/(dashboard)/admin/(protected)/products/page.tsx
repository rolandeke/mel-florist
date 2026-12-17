import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ActionForm } from "@/components/admin/action-form";
import { DataTable, PageHeader, Panel, type Column } from "@/components/admin/ui";
import { Badge, IllustrativeTag } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { productRowAction } from "@/features/admin/catalogue-actions";
import {
  listAdminProducts,
  PRODUCT_STATUSES,
  type AdminProductRow,
  type ProductStatus,
} from "@/features/admin/catalogue-queries";
import { requireAdminPage } from "@/lib/auth/session";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: "Products" };

const STATUS_LABEL: Record<ProductStatus, string> = {
  published: "Published",
  draft: "Draft",
  archived: "Archived",
};
const STATUS_TONE = { published: "success", draft: "warning", archived: "neutral" } as const;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

function priceRange(row: AdminProductRow): string {
  if (row.minPrice === null || row.maxPrice === null) return "No sizes";
  return row.minPrice === row.maxPrice
    ? formatMoney(row.minPrice)
    : `${formatMoney(row.minPrice)} – ${formatMoney(row.maxPrice)}`;
}

function Availability({ row }: { row: AdminProductRow }) {
  if (row.status !== "published") return <span className="text-muted">Not in the shop</span>;
  if (!row.enabled) return <Badge tone="warning">Temporarily disabled</Badge>;
  if (row.sellableCount === 0) return <Badge tone="error">Out of stock</Badge>;
  if (row.sellableCount < row.variantCount) {
    return (
      <Badge tone="warning">
        {row.sellableCount} of {row.variantCount} sizes available
      </Badge>
    );
  }
  return <Badge tone="success">Available</Badge>;
}

function RowAction({
  id,
  op,
  label,
  variant = "outline",
}: {
  id: string;
  op: string;
  label: string;
  variant?: "outline" | "ghost" | "danger";
}) {
  return (
    <ActionForm
      action={productRowAction}
      submitLabel={label}
      submitProps={{ variant, size: "sm", block: true }}
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="op" value={op} />
    </ActionForm>
  );
}

function RowActions({ row }: { row: AdminProductRow }) {
  const archived = row.status === "archived";
  return (
    <div className="flex flex-col items-stretch gap-2 md:items-end">
      <Link
        href={`/admin/products/${row.id}`}
        className={buttonClasses({ variant: "outline", size: "sm" })}
      >
        Edit<span className="sr-only"> {row.name}</span>
      </Link>
      <details className="w-full md:w-44">
        <summary className="text-primary hover:bg-blush-soft flex min-h-11 cursor-pointer items-center justify-center rounded-md px-3 text-sm font-medium">
          More actions<span className="sr-only"> for {row.name}</span>
        </summary>
        <div className="mt-2 space-y-2 text-left">
          <RowAction id={row.id} op="duplicate" label="Duplicate" />
          {archived ? (
            <RowAction id={row.id} op="restore" label="Restore as draft" />
          ) : (
            <>
              {row.status === "published" ? (
                <RowAction id={row.id} op="unpublish" label="Unpublish" />
              ) : (
                <RowAction id={row.id} op="publish" label="Publish" />
              )}
              {row.featured ? (
                <RowAction id={row.id} op="unfeature" label="Stop featuring" />
              ) : (
                <RowAction id={row.id} op="feature" label="Feature" />
              )}
              {row.enabled ? (
                <RowAction id={row.id} op="disable" label="Disable temporarily" />
              ) : (
                <RowAction id={row.id} op="enable" label="Enable again" />
              )}
              <RowAction id={row.id} op="archive" label="Archive" variant="ghost" />
            </>
          )}
        </div>
      </details>
    </div>
  );
}

const columns: Column<AdminProductRow>[] = [
  {
    key: "product",
    header: "Product",
    primary: true,
    cell: (row) => (
      <div className="flex items-center gap-3">
        <div className="bg-ivory-deep relative size-14 shrink-0 overflow-hidden rounded-sm">
          {row.image ? (
            <Image src={row.image.url} alt="" fill sizes="56px" className="object-cover" />
          ) : (
            <span className="text-muted absolute inset-0 flex items-center justify-center text-[0.6rem] tracking-wide uppercase">
              No photo
            </span>
          )}
        </div>
        <div className="min-w-0">
          <Link
            href={`/admin/products/${row.id}`}
            className="text-foreground font-medium underline-offset-4 hover:underline"
          >
            {row.name}
          </Link>
          <p className="text-muted text-xs font-normal">
            {row.sku}
            {row.category ? ` · ${row.category}` : ""}
          </p>
          {row.isIllustrative && <IllustrativeTag className="mt-1">Illustrative</IllustrativeTag>}
        </div>
      </div>
    ),
  },
  { key: "price", header: "Price", cell: (row) => priceRange(row) },
  {
    key: "status",
    header: "Status",
    cell: (row) => (
      <span className="inline-flex flex-wrap justify-end gap-1.5 md:justify-start">
        <Badge tone={STATUS_TONE[row.status]}>{STATUS_LABEL[row.status]}</Badge>
        {row.featured && <Badge tone="info">Featured</Badge>}
      </span>
    ),
  },
  { key: "availability", header: "Availability", cell: (row) => <Availability row={row} /> },
  { key: "actions", header: "Actions", align: "right", cell: (row) => <RowActions row={row} /> },
];

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage("catalogue.manage");
  const params = await searchParams;
  const q = first(params.q).slice(0, 80);
  const rawStatus = first(params.status);
  const status = PRODUCT_STATUSES.find((s) => s === rawStatus) ?? "all";
  const { rows, counts } = await listAdminProducts({ q, status });

  return (
    <>
      <PageHeader
        title="Products"
        description="Everything the shop sells. Archived products stay on record for past orders and are never deleted."
        actions={
          <Link href="/admin/products/new" className={buttonClasses({ size: "sm" })}>
            Add a product
          </Link>
        }
      />
      <Panel padded={false}>
        <form
          method="get"
          className="border-border flex flex-wrap items-end gap-3 border-b p-4 sm:p-5"
        >
          <Field label="Search" htmlFor="products-q" className="min-w-0 flex-1 basis-56">
            <Input
              id="products-q"
              name="q"
              type="search"
              defaultValue={q}
              placeholder="Name or code"
              maxLength={80}
            />
          </Field>
          <Field label="Status" htmlFor="products-status" className="basis-44">
            <Select id="products-status" name="status" defaultValue={status}>
              <option value="all">All ({counts.all})</option>
              {PRODUCT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]} ({counts[s]})
                </option>
              ))}
            </Select>
          </Field>
          <button type="submit" className={buttonClasses({ variant: "secondary", size: "md" })}>
            Apply
          </button>
          {(q || status !== "all") && (
            <Link
              href="/admin/products"
              className={buttonClasses({ variant: "ghost", size: "md" })}
            >
              Clear
            </Link>
          )}
        </form>
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(row) => row.id}
          caption="Products"
          empty={
            q || status !== "all"
              ? "No products match this search."
              : "No products yet. Add your first product to get started."
          }
        />
      </Panel>
    </>
  );
}
