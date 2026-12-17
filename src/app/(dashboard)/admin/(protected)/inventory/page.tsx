import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/action-form";
import { ADJUSTMENT_REASONS, INVENTORY_KINDS } from "@/components/admin/catalogue/shared";
import { EditorList, EditorRow } from "@/components/admin/catalogue/taxonomy";
import { DataTable, PageHeader, Panel, Stat, type Column } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { Checkbox, Field, Input, Select } from "@/components/ui/field";
import {
  adjustStockAction,
  saveInventoryItemAction,
  setInventoryModeAction,
} from "@/features/admin/catalogue-actions";
import {
  listInventory,
  recentAdjustments,
  type InventoryRow,
} from "@/features/admin/catalogue-queries";
import { getSettings } from "@/features/settings/service";
import { requireAdminPage } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Inventory" };

const KIND_LABEL: Record<string, string> = Object.fromEntries(
  INVENTORY_KINDS.map((k) => [k.value, k.label]),
);
const MOVEMENT_LABEL: Record<string, string> = {
  restock: "Restock",
  spoilage: "Spoilage",
  adjustment: "Adjustment",
};
const WHEN = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Africa/Freetown",
});

function StockBadges({ row }: { row: InventoryRow }) {
  return (
    <span className="inline-flex flex-wrap justify-end gap-1.5 md:justify-start">
      {!row.available && <Badge tone="neutral">Switched off</Badge>}
      {!row.tracked && <Badge tone="info">Availability only</Badge>}
      {row.tracked && row.free === 0 && <Badge tone="error">None available</Badge>}
      {row.low && row.free > 0 && <Badge tone="warning">Low stock</Badge>}
      {row.available && row.tracked && !row.low && <Badge tone="success">In stock</Badge>}
    </span>
  );
}

const stockColumns: Column<InventoryRow>[] = [
  {
    key: "item",
    header: "Item",
    primary: true,
    cell: (row) => (
      <>
        {row.name}
        <span className="text-muted block text-xs font-normal">
          {row.sku} · {KIND_LABEL[row.kind] ?? row.kind} · {row.unit}
        </span>
      </>
    ),
  },
  { key: "onHand", header: "On hand", align: "right", cell: (row) => row.onHand },
  { key: "reserved", header: "Reserved", align: "right", cell: (row) => row.reserved },
  { key: "committed", header: "Committed", align: "right", cell: (row) => row.committed },
  {
    key: "free",
    header: "Available",
    align: "right",
    cell: (row) =>
      row.tracked ? <strong className="font-semibold">{row.free}</strong> : "Not counted",
  },
  {
    key: "threshold",
    header: "Low-stock at",
    align: "right",
    cell: (row) => (row.tracked ? row.lowStockThreshold : "–"),
  },
  { key: "status", header: "Status", cell: (row) => <StockBadges row={row} /> },
];

type Adjustment = Awaited<ReturnType<typeof recentAdjustments>>[number];
const adjustmentColumns: Column<Adjustment>[] = [
  {
    key: "item",
    header: "Item",
    primary: true,
    cell: (a) => a.itemName,
  },
  {
    key: "delta",
    header: "Change",
    align: "right",
    cell: (a) => `${a.delta > 0 ? "+" : "−"}${Math.abs(a.delta)} ${a.unit}`,
  },
  { key: "kind", header: "Type", cell: (a) => MOVEMENT_LABEL[a.kind] ?? a.kind },
  { key: "note", header: "Note", cell: (a) => a.note ?? "–" },
  { key: "by", header: "By", cell: (a) => a.actorName ?? "System" },
  { key: "when", header: "When", cell: (a) => WHEN.format(a.createdAt) },
];

function ItemFields({ uid, item }: { uid: string; item?: InventoryRow }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Name" htmlFor={`${uid}-name`}>
          <Input
            id={`${uid}-name`}
            name="name"
            required
            maxLength={120}
            defaultValue={item?.name ?? ""}
          />
        </Field>
        {!item && (
          <Field
            label="Stock code"
            htmlFor={`${uid}-sku`}
            optional
            hint="For example ROSE-RED. Leave blank to create it from the name."
          >
            <Input id={`${uid}-sku`} name="sku" maxLength={30} autoCapitalize="characters" />
          </Field>
        )}
        <Field label="Kind" htmlFor={`${uid}-kind`}>
          <Select id={`${uid}-kind`} name="kind" defaultValue={item?.kind ?? "flower"}>
            {INVENTORY_KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Unit" htmlFor={`${uid}-unit`} hint="For example stems, sheets, boxes.">
          <Input
            id={`${uid}-unit`}
            name="unit"
            required
            maxLength={20}
            defaultValue={item?.unit ?? "stems"}
          />
        </Field>
        <Field
          label="Low-stock threshold"
          htmlFor={`${uid}-low`}
          hint="Warn when the available count falls to this number."
        >
          <Input
            id={`${uid}-low`}
            name="lowStockThreshold"
            type="number"
            inputMode="numeric"
            min={0}
            max={100000}
            required
            defaultValue={item?.lowStockThreshold ?? 0}
          />
        </Field>
      </div>
      <div className="grid gap-x-6 sm:grid-cols-2">
        <Checkbox
          id={`${uid}-tracked`}
          name="tracked"
          defaultChecked={item?.tracked ?? true}
          label="Count quantities"
          description="Untick for availability-only: the item never sells out by number, you simply switch it on or off."
        />
        <Checkbox
          id={`${uid}-available`}
          name="available"
          defaultChecked={item?.available ?? true}
          label="Available"
          description="Untick when you have none to offer. Anything that needs it shows as unavailable."
        />
      </div>
    </>
  );
}

export default async function AdminInventoryPage() {
  await requireAdminPage("inventory.manage");
  const [items, adjustments, settings] = await Promise.all([
    listInventory(),
    recentAdjustments(),
    getSettings(),
  ]);
  const availabilityOnly = settings.inventory.mode === "availability";
  const low = items.filter((i) => i.low).length;
  const off = items.filter((i) => !i.available).length;
  const uncounted = items.filter((i) => !i.tracked).length;

  return (
    <>
      <PageHeader
        title="Inventory"
        description="Stems, wrapping and gifts. Reserved stock is held for orders awaiting payment; committed stock belongs to paid orders."
      />
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Stock items" value={items.length} />
          <Stat
            label="Low or out of stock"
            value={low}
            tone={low ? "attention" : "neutral"}
            hint="Counted items at or below their threshold"
          />
          <Stat label="Switched off" value={off} />
          <Stat label="Availability only" value={uncounted} hint="Quantities not enforced" />
        </div>

        <Panel title="Stock mode">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <p className="font-medium">
                {availabilityOnly ? "Availability only" : "Counted quantities"}
              </p>
              <p className="text-muted mt-1 text-sm">
                {availabilityOnly
                  ? "Quantities are not enforced. Switch each item on or off as stock comes and goes. Individual items can still be counted from their settings below."
                  : "Orders reserve stock as they are placed, so the shop cannot oversell. Individual items can be set to availability only from their settings below."}
              </p>
            </div>
            <ActionForm
              action={setInventoryModeAction}
              submitLabel={
                availabilityOnly ? "Count quantities for all items" : "Use availability only"
              }
              submitProps={{ variant: "outline", size: "sm" }}
            >
              <input
                type="hidden"
                name="mode"
                value={availabilityOnly ? "tracked" : "availability"}
              />
            </ActionForm>
          </div>
        </Panel>

        <Panel title="Stock levels" padded={false}>
          <DataTable
            columns={stockColumns}
            rows={items}
            rowKey={(row) => row.id}
            caption="Stock levels"
            empty="No stock items yet. Add one below."
          />
        </Panel>

        <Panel title="Adjust stock">
          {items.length === 0 ? (
            <p className="text-muted">Add a stock item first.</p>
          ) : (
            <ActionForm
              action={adjustStockAction}
              className="space-y-4"
              submitLabel="Record adjustment"
              submitProps={{ size: "sm" }}
            >
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Field label="Stock item" htmlFor="adjust-item">
                  <Select id="adjust-item" name="itemId" required defaultValue="">
                    <option value="" disabled>
                      Choose…
                    </option>
                    {items.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} ({i.onHand} {i.unit} on hand)
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field
                  label="Change"
                  htmlFor="adjust-delta"
                  hint="24 adds stock. Use a minus sign to remove, for example -6."
                >
                  <Input
                    id="adjust-delta"
                    name="delta"
                    type="number"
                    inputMode="numeric"
                    step={1}
                    min={-100000}
                    max={100000}
                    required
                  />
                </Field>
                <Field label="Reason" htmlFor="adjust-reason">
                  <Select id="adjust-reason" name="reason" required defaultValue="restock">
                    {ADJUSTMENT_REASONS.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Note" htmlFor="adjust-note" hint="Required when the reason is Other.">
                  <Input id="adjust-note" name="note" maxLength={300} />
                </Field>
              </div>
              <p className="text-muted text-sm">
                Stock that is reserved or committed to orders cannot be adjusted away. Every
                adjustment is recorded with your name.
              </p>
            </ActionForm>
          )}
        </Panel>

        <Panel title="Item settings" padded={false}>
          {items.length === 0 ? (
            <p className="text-muted px-5 py-10 text-center">No stock items yet.</p>
          ) : (
            <EditorList label="Stock item settings">
              {items.map((item) => (
                <EditorRow
                  key={item.id}
                  title={item.name}
                  meta={`${item.sku} · warns at ${item.lowStockThreshold} ${item.unit}`}
                  badges={<StockBadges row={item} />}
                >
                  <ActionForm
                    action={saveInventoryItemAction}
                    className="space-y-4"
                    submitLabel="Save item"
                    submitProps={{ size: "sm" }}
                  >
                    <input type="hidden" name="id" value={item.id} />
                    <ItemFields uid={`item-${item.id}`} item={item} />
                  </ActionForm>
                </EditorRow>
              ))}
            </EditorList>
          )}
        </Panel>

        <Panel title="Add a stock item">
          <ActionForm
            action={saveInventoryItemAction}
            className="space-y-4"
            submitLabel="Add stock item"
            submitProps={{ size: "sm" }}
          >
            <ItemFields uid="item-new" />
            <p className="text-muted text-sm">
              New items start with nothing on hand. Record a restock above once it is added.
            </p>
          </ActionForm>
        </Panel>

        <Panel title="Recent adjustments" padded={false}>
          <DataTable
            columns={adjustmentColumns}
            rows={adjustments}
            rowKey={(a) => a.id}
            caption="Recent stock adjustments"
            empty="No manual adjustments have been recorded yet."
          />
        </Panel>
      </div>
    </>
  );
}
