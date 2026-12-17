import type { Metadata } from "next";
import Link from "next/link";
import { formatDate, pageParam, param } from "@/components/admin/ops/format";
import { Pagination } from "@/components/admin/ops/pagination";
import { DataTable, PageHeader, Panel, type Column } from "@/components/admin/ui";
import { Button, buttonClasses } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { listCustomers, PAGE_SIZE } from "@/features/admin/ops-queries";
import { requireAdminPage } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Customers" };

type CustomerRow = Awaited<ReturnType<typeof listCustomers>>["rows"][number];

export default async function AdminCustomersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage("customers.view");
  const sp = await searchParams;
  const q = param(sp.q);
  const page = pageParam(sp.page);
  const { rows, total } = await listCustomers(q, page);

  const columns: Column<CustomerRow>[] = [
    {
      key: "name",
      header: "Customer",
      primary: true,
      cell: (c) => (
        <Link
          href={`/admin/customers/${c.id}`}
          className="text-primary inline-flex min-h-11 items-center font-semibold underline-offset-4 hover:underline md:min-h-0"
        >
          {c.name}
        </Link>
      ),
    },
    { key: "phone", header: "Phone", cell: (c) => c.phone },
    {
      key: "email",
      header: "Email",
      cell: (c) => <span className="break-all">{c.email ?? "—"}</span>,
    },
    { key: "account", header: "Account", cell: (c) => (c.hasAccount ? "Registered" : "Guest") },
    { key: "orders", header: "Orders", align: "right", cell: (c) => c.orders },
    {
      key: "last",
      header: "Last order",
      cell: (c) => (c.lastOrderAt ? formatDate(c.lastOrderAt) : "—"),
    },
  ];

  return (
    <>
      <PageHeader
        title="Customers"
        description="Everyone who has ordered or sent a request, with their contact details and history."
      />
      <Panel className="mb-6">
        <form
          method="get"
          action="/admin/customers"
          role="search"
          aria-label="Search customers"
          className="flex flex-wrap items-end gap-3"
        >
          <Field label="Search" htmlFor="customers-q" className="min-w-0 flex-1 basis-64">
            <Input
              id="customers-q"
              name="q"
              type="search"
              defaultValue={q}
              maxLength={80}
              placeholder="Name, phone or email"
            />
          </Field>
          <Button type="submit" size="md">
            Search
          </Button>
          {q && (
            <Link href="/admin/customers" className={buttonClasses({ variant: "ghost" })}>
              Clear
            </Link>
          )}
        </form>
      </Panel>
      <Panel padded={false}>
        <p className="text-muted border-border border-b px-4 py-3 text-sm" role="status">
          {total} customer{total === 1 ? "" : "s"}
          {q ? ` matching “${q}”` : ""}
        </p>
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(c) => c.id}
          caption="Customers"
          empty={q ? "No customers match that search." : "No customers yet."}
        />
        <Pagination
          base="/admin/customers"
          params={{ q }}
          page={page}
          total={total}
          pageSize={PAGE_SIZE}
        />
      </Panel>
    </>
  );
}
