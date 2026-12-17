import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/admin/action-form";
import {
  formatDateTime,
  moneyInputValue,
  toDateTimeInput,
} from "@/components/admin/settings/format";
import { DataTable, PageHeader, Panel, type Column } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Checkbox, Field, Input, Select } from "@/components/ui/field";
import { savePromotionAction } from "@/features/admin/settings-actions";
import { getPromotions } from "@/features/admin/settings-queries";
import { requireAdminPage } from "@/lib/auth/session";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: "Promo codes" };

type Promotion = Awaited<ReturnType<typeof getPromotions>>[number];

const BASE = "/admin/promotions";
const editLink = "text-primary inline-flex min-h-11 items-center underline underline-offset-4";

function state(
  p: Promotion,
  now: number,
): { label: string; tone: "success" | "warning" | "neutral" } {
  if (!p.active) return { label: "Off", tone: "neutral" };
  if (p.startsAt && p.startsAt.getTime() > now) return { label: "Scheduled", tone: "warning" };
  if (p.endsAt && p.endsAt.getTime() < now) return { label: "Ended", tone: "neutral" };
  if (p.usageLimit !== null && p.usedCount >= p.usageLimit)
    return { label: "Fully redeemed", tone: "neutral" };
  return { label: "Live", tone: "success" };
}

function PromotionForm({ promo }: { promo: Promotion | null }) {
  return (
    <ActionForm
      key={promo?.id ?? "new"}
      action={savePromotionAction}
      submitLabel={promo ? "Save promo code" : "Create promo code"}
      className="space-y-4"
    >
      <input type="hidden" name="id" value={promo?.id ?? ""} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Code"
          htmlFor="promo-code"
          hint="3–20 letters and numbers. Customers type this at checkout."
        >
          <Input
            id="promo-code"
            name="code"
            defaultValue={promo?.code ?? ""}
            required
            maxLength={20}
            autoCapitalize="characters"
            autoComplete="off"
            className="uppercase"
          />
        </Field>
        <Field
          label="Description"
          htmlFor="promo-description"
          optional
          hint="For your own reference."
        >
          <Input
            id="promo-description"
            name="description"
            defaultValue={promo?.description ?? ""}
            maxLength={160}
          />
        </Field>
        <Field label="Discount type" htmlFor="promo-type">
          <Select id="promo-type" name="type" defaultValue={promo?.type ?? "percent"}>
            <option value="percent">Percentage off</option>
            <option value="fixed">Fixed amount off (NLe)</option>
          </Select>
        </Field>
        <Field
          label="Discount value"
          htmlFor="promo-value"
          hint="A whole percentage from 1 to 100, or an amount in leones for a fixed discount."
        >
          <Input
            id="promo-value"
            name="value"
            inputMode="decimal"
            defaultValue={
              promo
                ? promo.type === "percent"
                  ? String(promo.value)
                  : moneyInputValue(promo.value)
                : ""
            }
            required
          />
        </Field>
        <Field
          label="Minimum spend (NLe)"
          htmlFor="promo-min"
          hint="On flowers and gifts, before delivery. 0 = none."
        >
          <Input
            id="promo-min"
            name="minSubtotal"
            inputMode="decimal"
            defaultValue={moneyInputValue(promo?.minSubtotal ?? 0)}
          />
        </Field>
        <Field
          label="Usage limit"
          htmlFor="promo-limit"
          optional
          hint="Total number of orders. Empty = unlimited."
        >
          <Input
            id="promo-limit"
            name="usageLimit"
            inputMode="numeric"
            defaultValue={promo?.usageLimit != null ? String(promo.usageLimit) : ""}
          />
        </Field>
        <Field label="Valid from" htmlFor="promo-starts" optional hint="Shop time.">
          <Input
            id="promo-starts"
            name="startsAt"
            type="datetime-local"
            defaultValue={toDateTimeInput(promo?.startsAt)}
          />
        </Field>
        <Field label="Valid until" htmlFor="promo-ends" optional hint="Shop time.">
          <Input
            id="promo-ends"
            name="endsAt"
            type="datetime-local"
            defaultValue={toDateTimeInput(promo?.endsAt)}
          />
        </Field>
      </div>
      <Checkbox
        id="promo-active"
        name="active"
        defaultChecked={promo?.active ?? true}
        label="Switched on"
      />
    </ActionForm>
  );
}

export default async function PromotionsPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
}) {
  await requireAdminPage("promotions.manage");
  const { edit } = await searchParams;
  const promotions = await getPromotions();
  const now = new Date().getTime();
  const editing = edit ? (promotions.find((p) => p.id === edit) ?? null) : null;

  const columns: Column<Promotion>[] = [
    {
      key: "code",
      header: "Code",
      primary: true,
      cell: (p) => (
        <span>
          <span className="block font-medium tracking-wide">{p.code}</span>
          {p.description && (
            <span className="text-muted block text-sm font-normal">{p.description}</span>
          )}
        </span>
      ),
    },
    {
      key: "state",
      header: "Status",
      cell: (p) => {
        const st = state(p, now);
        return <Badge tone={st.tone}>{st.label}</Badge>;
      },
    },
    {
      key: "discount",
      header: "Discount",
      cell: (p) => (p.type === "percent" ? `${p.value}% off` : `${formatMoney(p.value)} off`),
    },
    {
      key: "min",
      header: "Minimum spend",
      cell: (p) => (p.minSubtotal > 0 ? formatMoney(p.minSubtotal) : "None"),
    },
    {
      key: "used",
      header: "Used",
      align: "right",
      cell: (p) => (p.usageLimit !== null ? `${p.usedCount} of ${p.usageLimit}` : `${p.usedCount}`),
    },
    {
      key: "window",
      header: "Valid",
      cell: (p) =>
        !p.startsAt && !p.endsAt
          ? "No dates set"
          : `${p.startsAt ? formatDateTime(p.startsAt) : "Now"} – ${p.endsAt ? formatDateTime(p.endsAt) : "no end"}`,
    },
    {
      key: "edit",
      header: "Change",
      cell: (p) => (
        <Link href={`${BASE}?edit=${p.id}#promo-form`} className={editLink}>
          Edit<span className="sr-only"> {p.code}</span>
        </Link>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Promo codes"
        description="Discount codes customers can enter at checkout. Discounts come off flowers and gifts, never the delivery fee."
        actions={
          <Link href={`${BASE}?edit=new#promo-form`} className={buttonClasses({ size: "sm" })}>
            New promo code
          </Link>
        }
      />
      <Panel padded={false}>
        <DataTable
          columns={columns}
          rows={promotions}
          rowKey={(p) => p.id}
          empty="No promo codes yet."
          caption="Promo codes"
        />
      </Panel>
      {(editing || edit === "new") && (
        <Panel
          title={editing ? `Edit ${editing.code}` : "New promo code"}
          className="mt-6 scroll-mt-24"
          action={
            <Link href={BASE} className={editLink}>
              Close
            </Link>
          }
        >
          <div id="promo-form">
            <PromotionForm promo={editing} />
          </div>
        </Panel>
      )}
    </>
  );
}
