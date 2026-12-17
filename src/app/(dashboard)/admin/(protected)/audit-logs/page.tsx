import type { Metadata } from "next";
import Link from "next/link";
import { formatDateTime } from "@/components/admin/settings/format";
import { DataTable, PageHeader, Panel, type Column } from "@/components/admin/ui";
import { Button, buttonClasses } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { getAuditLog } from "@/features/admin/settings-queries";
import { requireAdminPage } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Audit log" };

type Entry = Awaited<ReturnType<typeof getAuditLog>>["rows"][number];

const ROLE_LABEL: Record<string, string> = {
  owner: "Owner",
  admin: "Manager",
  staff: "Staff",
  system: "System",
};
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export default async function AuditLogPage({
  searchParams,
}: {
  searchParams: Promise<{
    action?: string;
    actor?: string;
    from?: string;
    to?: string;
    page?: string;
  }>;
}) {
  await requireAdminPage("audit.view");
  const params = await searchParams;
  const filter = {
    action: params.action?.slice(0, 80) || undefined,
    actor: params.actor?.trim().slice(0, 60) || undefined,
    from: params.from && DATE_RE.test(params.from) ? params.from : undefined,
    to: params.to && DATE_RE.test(params.to) ? params.to : undefined,
  };
  const requested = /^\d{1,5}$/.test(params.page ?? "") ? Math.max(1, Number(params.page)) : 1;
  const { rows, total, pages, actions } = await getAuditLog({ ...filter, page: requested });
  const filtered = Object.values(filter).some(Boolean);

  const pageHref = (page: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(filter)) if (v) q.set(k, v);
    if (page > 1) q.set("page", String(page));
    const qs = q.toString();
    return qs ? `/admin/audit-logs?${qs}` : "/admin/audit-logs";
  };

  const columns: Column<Entry>[] = [
    { key: "summary", header: "What happened", primary: true, cell: (e) => e.summary },
    {
      key: "action",
      header: "Action",
      cell: (e) => <code className="text-wine text-[0.85rem]">{e.action}</code>,
    },
    {
      key: "actor",
      header: "By",
      cell: (e) => `${e.actorName} (${ROLE_LABEL[e.actorRole] ?? e.actorRole})`,
    },
    { key: "at", header: "When", cell: (e) => formatDateTime(e.createdAt) },
  ];

  return (
    <>
      <PageHeader
        title="Audit log"
        description="A permanent record of important changes: who did what, and when. Entries cannot be edited or removed."
      />

      <form
        method="get"
        className="border-border bg-surface mb-6 grid gap-3 rounded-lg border p-4 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_auto_auto_auto] xl:items-end"
      >
        <Field label="Action" htmlFor="action">
          <Select id="action" name="action" defaultValue={filter.action ?? ""}>
            <option value="">All actions</option>
            {actions.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Person" htmlFor="actor">
          <Input
            id="actor"
            name="actor"
            defaultValue={filter.actor ?? ""}
            maxLength={60}
            placeholder="Name"
          />
        </Field>
        <Field label="From" htmlFor="from">
          <Input id="from" name="from" type="date" defaultValue={filter.from ?? ""} />
        </Field>
        <Field label="To" htmlFor="to">
          <Input id="to" name="to" type="date" defaultValue={filter.to ?? ""} />
        </Field>
        <div className="flex items-center gap-3">
          <Button type="submit" variant="outline">
            Filter
          </Button>
          {filtered && (
            <Link
              href="/admin/audit-logs"
              className="text-primary inline-flex min-h-11 items-center underline underline-offset-4"
            >
              Clear
            </Link>
          )}
        </div>
      </form>

      <Panel padded={false}>
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(e) => e.id}
          empty={filtered ? "No entries match these filters." : "Nothing has been recorded yet."}
          caption="Audit log entries, newest first"
        />
      </Panel>

      <nav
        aria-label="Audit log pages"
        className="mt-4 flex flex-wrap items-center justify-between gap-3"
      >
        <p className="text-muted text-sm" role="status">
          {total === 0
            ? "No entries"
            : `Page ${Math.min(requested, pages)} of ${pages} · ${total} ${total === 1 ? "entry" : "entries"}`}
        </p>
        <div className="flex gap-2">
          {requested > 1 && (
            <Link
              href={pageHref(Math.min(requested, pages + 1) - 1)}
              className={buttonClasses({ variant: "outline", size: "sm" })}
            >
              Newer
            </Link>
          )}
          {requested < pages && (
            <Link
              href={pageHref(requested + 1)}
              className={buttonClasses({ variant: "outline", size: "sm" })}
            >
              Older
            </Link>
          )}
        </div>
      </nav>
    </>
  );
}
