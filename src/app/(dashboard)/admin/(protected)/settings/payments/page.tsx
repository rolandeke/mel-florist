import type { Metadata } from "next";
import { formatDateTime } from "@/components/admin/settings/format";
import { PolicyForm } from "@/components/admin/settings/policy-form";
import { DataTable, PageHeader, Panel, type Column } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { Notice } from "@/components/ui/misc";
import { getPolicyHistory, workedExamples } from "@/features/admin/settings-queries";
import { DEMO_POLICY } from "@/features/deposits/domain/types";
import { getActivePolicy } from "@/features/settings/service";
import { requireAdminPage } from "@/lib/auth/session";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: "Payments and deposits" };

type PolicyRow = Awaited<ReturnType<typeof getPolicyHistory>>[number];

const yesNo = (v: boolean) => (v ? "Yes" : "No");

export default async function PaymentSettingsPage() {
  await requireAdminPage("settings.payments");
  const [active, history] = await Promise.all([getActivePolicy(), getPolicyHistory()]);
  const examples = workedExamples(active.config);
  const activeRow = history.find((h) => h.version === active.version);

  const columns: Column<PolicyRow>[] = [
    {
      key: "version",
      header: "Version",
      primary: true,
      cell: (r) => (
        <span className="flex flex-wrap items-center gap-2">
          Version {r.version}
          {r.isActive && <Badge tone="success">Active</Badge>}
        </span>
      ),
    },
    {
      key: "percents",
      header: "Default / custom / same-day",
      cell: (r) => {
        const c = { ...DEMO_POLICY, ...r.config };
        return `${c.defaultDepositPercent}% / ${c.customBouquetDepositPercent}% / ${c.sameDayDepositPercent}%`;
      },
    },
    {
      key: "floor",
      header: "Minimum amount",
      cell: (r) => {
        const floor = r.config.minimumDepositAmount ?? 0;
        return floor > 0 ? formatMoney(floor) : "None";
      },
    },
    {
      key: "delivery",
      header: "Delivery fee upfront",
      cell: (r) => yesNo(r.config.deliveryFeeUpfront ?? DEMO_POLICY.deliveryFeeUpfront),
    },
    { key: "by", header: "Saved by", cell: (r) => r.createdBy ?? "—" },
    { key: "at", header: "Saved", cell: (r) => formatDateTime(r.createdAt) },
    { key: "note", header: "Note", cell: (r) => r.note ?? "—" },
  ];

  return (
    <>
      <PageHeader
        title="Payments and deposits"
        description="The minimum a customer must pay before an order can be confirmed, and how the balance is settled."
        back={{ href: "/admin/settings", label: "Settings" }}
      />

      <Notice title="Changes apply to new orders only" className="mb-6">
        Saving creates a new policy version. Orders that have already been placed keep the terms
        they were placed under, including the minimum payment they were quoted, so nothing changes
        for existing customers.
      </Notice>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel title="Edit the policy">
          <PolicyForm key={active.version} policy={active.config} />
        </Panel>

        <div className="space-y-6">
          <Panel
            title="In force now"
            action={<Badge tone="success">Version {active.version}</Badge>}
          >
            <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-[0.95rem]">
              <dt className="text-muted">Default deposit</dt>
              <dd className="text-right font-medium">{active.config.defaultDepositPercent}%</dd>
              <dt className="text-muted">Custom bouquets</dt>
              <dd className="text-right font-medium">
                {active.config.customBouquetDepositPercent}%
              </dd>
              <dt className="text-muted">Same-day orders</dt>
              <dd className="text-right font-medium">{active.config.sameDayDepositPercent}%</dd>
              <dt className="text-muted">Minimum deposit amount</dt>
              <dd className="text-right font-medium">
                {active.config.minimumDepositAmount > 0
                  ? formatMoney(active.config.minimumDepositAmount)
                  : "None"}
              </dd>
              <dt className="text-muted">Delivery fee collected upfront</dt>
              <dd className="text-right font-medium">{yesNo(active.config.deliveryFeeUpfront)}</dd>
              <dt className="text-muted">Pay in full offered</dt>
              <dd className="text-right font-medium">{yesNo(active.config.allowFullPayment)}</dd>
              <dt className="text-muted">Other amounts allowed</dt>
              <dd className="text-right font-medium">{yesNo(active.config.allowCustomAmount)}</dd>
              <dt className="text-muted">Balance before dispatch</dt>
              <dd className="text-right font-medium">
                {yesNo(active.config.balanceRequiredBeforeDispatch)}
              </dd>
              <dt className="text-muted">Balance at collection</dt>
              <dd className="text-right font-medium">
                {yesNo(active.config.allowBalanceAtPickup)}
              </dd>
              <dt className="text-muted">Balance due</dt>
              <dd className="text-right font-medium">
                {active.config.balanceDueHoursBefore} h before
              </dd>
              <dt className="text-muted">Payment window</dt>
              <dd className="text-right font-medium">{active.config.paymentExpiryMinutes} min</dd>
            </dl>
            {activeRow && (
              <p className="text-muted mt-4 text-sm">
                Saved {formatDateTime(activeRow.createdAt)}
                {activeRow.createdBy ? ` by ${activeRow.createdBy}` : ""}.
              </p>
            )}
          </Panel>

          <Panel title="Worked examples">
            <p className="text-muted mb-3 text-sm">
              Calculated with the saved policy, exactly as checkout does for a new order.
            </p>
            <ul className="divide-border divide-y">
              {examples.map((e) => (
                <li key={e.title} className="py-3 first:pt-0 last:pb-0">
                  <p className="font-medium">{e.title}</p>
                  <p className="text-muted text-sm">
                    {formatMoney(e.merchandise)} of flowers and gifts
                    {e.deliveryFee > 0 ? ` + ${formatMoney(e.deliveryFee)} delivery` : ""} ={" "}
                    {formatMoney(e.result.total)} order
                  </p>
                  <p className="mt-1 text-[0.95rem]">
                    Minimum initial payment{" "}
                    <strong className="text-wine tabular-nums">
                      {formatMoney(e.result.minimumDue)}
                    </strong>
                    {e.result.total - e.result.minimumDue > 0
                      ? `, leaving ${formatMoney(e.result.total - e.result.minimumDue)} to pay later.`
                      : ". Payment in full is required."}
                    {e.result.floorApplied ? " The minimum deposit amount applies." : ""}
                  </p>
                </li>
              ))}
            </ul>
            <p className="text-muted mt-3 text-sm">
              Example amounts are for illustration and are not catalogue prices.
            </p>
          </Panel>
        </div>
      </div>

      <Panel title="Version history" padded={false} className="mt-6">
        <DataTable
          columns={columns}
          rows={history}
          rowKey={(r) => r.id}
          empty="No policy versions have been saved yet."
          caption="Payment policy versions, newest first"
        />
      </Panel>
    </>
  );
}
