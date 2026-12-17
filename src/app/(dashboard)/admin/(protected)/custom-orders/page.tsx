import type { Metadata } from "next";
import Link from "next/link";
import { formatDateTime, fulfilmentLabel, param } from "@/components/admin/ops/format";
import { DataTable, PageHeader, Panel, type Column } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { listCustomRequests } from "@/features/admin/ops-queries";
import { formatBusinessDate } from "@/features/scheduling/domain";
import { requireAdminPage } from "@/lib/auth/session";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: "Custom requests" };

type RequestRow = Awaited<ReturnType<typeof listCustomRequests>>[number];

const STATUSES = [
  { value: "", label: "All" },
  { value: "new", label: "New" },
  { value: "quoted", label: "Quoted" },
  { value: "accepted", label: "Accepted" },
  { value: "declined", label: "Declined" },
  { value: "closed", label: "Closed" },
];
const TONES = {
  new: "warning",
  quoted: "info",
  accepted: "success",
  declined: "neutral",
  closed: "neutral",
} as const;

export default async function AdminCustomRequestsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage("requests.manage");
  const wanted = param((await searchParams).status);
  const status = STATUSES.some((x) => x.value === wanted) ? wanted : "";
  const rows = await listCustomRequests(status);

  const columns: Column<RequestRow>[] = [
    {
      key: "reference",
      header: "Request",
      primary: true,
      cell: (r) => (
        <Link
          href={`/admin/custom-orders/${r.id}`}
          className="text-primary inline-flex min-h-11 items-center font-semibold underline-offset-4 hover:underline md:min-h-0"
        >
          {r.reference}
        </Link>
      ),
    },
    { key: "customer", header: "Customer", cell: (r) => r.purchaser.name },
    {
      key: "source",
      header: "Type",
      cell: (r) => (r.source === "builder" ? "Bouquet builder" : "Florist’s choice"),
    },
    { key: "occasion", header: "Occasion", cell: (r) => r.occasion ?? "—" },
    {
      key: "budget",
      header: "Budget",
      align: "right",
      cell: (r) => (r.budget ? formatMoney(r.budget) : "—"),
    },
    {
      key: "needed",
      header: "Needed",
      cell: (r) =>
        r.fulfilmentDate
          ? `${formatBusinessDate(r.fulfilmentDate, "short")} · ${fulfilmentLabel(r.fulfilment)}`
          : fulfilmentLabel(r.fulfilment),
    },
    {
      key: "status",
      header: "Status",
      cell: (r) => (
        <Badge tone={TONES[r.status]}>
          {STATUSES.find((x) => x.value === r.status)?.label ?? r.status}
        </Badge>
      ),
    },
    { key: "received", header: "Received", cell: (r) => formatDateTime(r.createdAt) },
  ];

  return (
    <>
      <PageHeader
        title="Custom requests"
        description="Bespoke bouquet requests. Send a quotation; the customer pays the initial payment only after accepting it."
      />
      <nav aria-label="Filter by status" className="mb-4 flex flex-wrap gap-2">
        {STATUSES.map((option) => (
          <Link
            key={option.value || "all"}
            href={
              option.value ? `/admin/custom-orders?status=${option.value}` : "/admin/custom-orders"
            }
            aria-current={option.value === status ? "page" : undefined}
            className={buttonClasses({
              variant: option.value === status ? "secondary" : "ghost",
              size: "sm",
            })}
          >
            {option.label}
          </Link>
        ))}
      </nav>
      <Panel padded={false}>
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(r) => r.id}
          caption="Custom bouquet requests"
          empty={status ? "No requests with this status." : "No custom requests yet."}
        />
      </Panel>
    </>
  );
}
