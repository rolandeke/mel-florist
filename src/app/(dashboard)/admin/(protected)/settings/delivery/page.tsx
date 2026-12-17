import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/admin/action-form";
import { minutesToTime, moneyInputValue } from "@/components/admin/settings/format";
import { DataTable, PageHeader, Panel, type Column } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Checkbox, Field, Input, Select } from "@/components/ui/field";
import { Notice } from "@/components/ui/misc";
import {
  addBlackoutAction,
  removeBlackoutAction,
  saveSchedulingAction,
  saveSlotAction,
  saveZoneAction,
} from "@/features/admin/settings-actions";
import { getDeliverySetup } from "@/features/admin/settings-queries";
import { businessDate, formatBusinessDate } from "@/features/scheduling/domain";
import { getSettings } from "@/features/settings/service";
import { requireAdminPage } from "@/lib/auth/session";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: "Delivery and collection" };

type Setup = Awaited<ReturnType<typeof getDeliverySetup>>;
type Zone = Setup["zones"][number];
type Slot = Setup["slots"][number];
type Blackout = Setup["blackouts"][number];

const BASE = "/admin/settings/delivery";
const KIND_LABEL = {
  delivery: "Delivery",
  collection: "Collection",
  both: "Delivery and collection",
};
const editLink = "text-primary inline-flex min-h-11 items-center underline underline-offset-4";

function ZoneForm({ zone }: { zone: Zone | null }) {
  return (
    <ActionForm
      key={zone?.id ?? "new"}
      action={saveZoneAction}
      submitLabel={zone ? "Save area" : "Add area"}
      className="space-y-4"
    >
      <input type="hidden" name="id" value={zone?.id ?? ""} />
      <Field label="Area name" htmlFor="zone-name">
        <Input id="zone-name" name="name" defaultValue={zone?.name ?? ""} required maxLength={80} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Delivery fee (NLe)" htmlFor="zone-fee">
          <Input
            id="zone-fee"
            name="fee"
            inputMode="decimal"
            defaultValue={moneyInputValue(zone?.fee ?? 0)}
            required
          />
        </Field>
        <Field
          label="Express fee (NLe)"
          htmlFor="zone-express-fee"
          hint="Used only when express is offered."
        >
          <Input
            id="zone-express-fee"
            name="expressFee"
            inputMode="decimal"
            defaultValue={moneyInputValue(zone?.expressFee ?? 0)}
          />
        </Field>
        <Field label="Display order" htmlFor="zone-order">
          <Input
            id="zone-order"
            name="sortOrder"
            inputMode="numeric"
            defaultValue={String(zone?.sortOrder ?? 0)}
          />
        </Field>
      </div>
      <div className="grid gap-x-6 sm:grid-cols-2">
        <Checkbox
          id="zone-same-day"
          name="sameDay"
          defaultChecked={zone?.sameDay ?? true}
          label="Same-day delivery offered"
        />
        <Checkbox
          id="zone-express"
          name="express"
          defaultChecked={zone?.express ?? false}
          label="Express delivery offered"
        />
        <Checkbox
          id="zone-active"
          name="active"
          defaultChecked={zone?.active ?? true}
          label="Available at checkout"
        />
        <Checkbox
          id="zone-verified"
          name="verified"
          defaultChecked={zone?.verified ?? false}
          label="Coverage and fee confirmed by the owner"
          description="Leave unticked until the area and fee have been checked."
        />
      </div>
    </ActionForm>
  );
}

function SlotForm({ slot }: { slot: Slot | null }) {
  return (
    <ActionForm
      key={slot?.id ?? "new"}
      action={saveSlotAction}
      submitLabel={slot ? "Save time slot" : "Add time slot"}
      className="space-y-4"
    >
      <input type="hidden" name="id" value={slot?.id ?? ""} />
      <Field
        label="Label"
        htmlFor="slot-label"
        hint="Shown to customers, for example “Morning, 9 am – 12 noon”."
      >
        <Input
          id="slot-label"
          name="label"
          defaultValue={slot?.label ?? ""}
          required
          maxLength={60}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Starts" htmlFor="slot-start">
          <Input
            id="slot-start"
            name="start"
            type="time"
            defaultValue={minutesToTime(slot?.startMinutes ?? 540)}
            required
          />
        </Field>
        <Field label="Ends" htmlFor="slot-end">
          <Input
            id="slot-end"
            name="end"
            type="time"
            defaultValue={minutesToTime(slot?.endMinutes ?? 720)}
            required
          />
        </Field>
        <Field label="Used for" htmlFor="slot-kind">
          <Select id="slot-kind" name="kind" defaultValue={slot?.kind ?? "both"}>
            <option value="delivery">Delivery</option>
            <option value="collection">Collection</option>
            <option value="both">Delivery and collection</option>
          </Select>
        </Field>
        <Field label="Capacity (orders per day)" htmlFor="slot-capacity">
          <Input
            id="slot-capacity"
            name="capacity"
            inputMode="numeric"
            defaultValue={String(slot?.capacity ?? 6)}
            required
          />
        </Field>
        <Field label="Display order" htmlFor="slot-order">
          <Input
            id="slot-order"
            name="sortOrder"
            inputMode="numeric"
            defaultValue={String(slot?.sortOrder ?? 0)}
          />
        </Field>
      </div>
      <Checkbox
        id="slot-active"
        name="active"
        defaultChecked={slot?.active ?? true}
        label="Offered to customers"
      />
    </ActionForm>
  );
}

export default async function DeliverySettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ zone?: string; slot?: string }>;
}) {
  await requireAdminPage("settings.manage");
  const params = await searchParams;
  const [{ zones, slots, blackouts }, { scheduling }] = await Promise.all([
    getDeliverySetup(),
    getSettings(),
  ]);
  const today = businessDate(new Date());
  const editingZone = params.zone ? (zones.find((z) => z.id === params.zone) ?? null) : null;
  const editingSlot = params.slot ? (slots.find((x) => x.id === params.slot) ?? null) : null;
  const unverified = zones.filter((z) => !z.verified).length;
  const collectionSlots = slots.filter((x) => x.active && x.kind !== "delivery").length;
  const upcoming = blackouts.filter((b) => b.date >= today);

  const zoneColumns: Column<Zone>[] = [
    {
      key: "name",
      header: "Area",
      primary: true,
      cell: (z) => (
        <span className="flex flex-wrap items-center gap-2">
          {z.name}
          {!z.verified && <Badge tone="warning">Unverified — confirm with the owner</Badge>}
          {!z.active && <Badge>Not offered</Badge>}
        </span>
      ),
    },
    { key: "fee", header: "Fee", align: "right", cell: (z) => formatMoney(z.fee) },
    {
      key: "express",
      header: "Express",
      align: "right",
      cell: (z) => (z.express ? formatMoney(z.expressFee) : "Not offered"),
    },
    { key: "same", header: "Same-day", cell: (z) => (z.sameDay ? "Yes" : "No") },
    {
      key: "edit",
      header: "Change",
      cell: (z) => (
        <Link href={`${BASE}?zone=${z.id}#zone-form`} className={editLink}>
          Edit<span className="sr-only"> {z.name}</span>
        </Link>
      ),
    },
  ];

  const slotColumns: Column<Slot>[] = [
    {
      key: "label",
      header: "Time slot",
      primary: true,
      cell: (x) => (
        <span className="flex flex-wrap items-center gap-2">
          {x.label}
          {!x.active && <Badge>Not offered</Badge>}
        </span>
      ),
    },
    {
      key: "window",
      header: "Window",
      cell: (x) => `${minutesToTime(x.startMinutes)} – ${minutesToTime(x.endMinutes)}`,
    },
    { key: "kind", header: "Used for", cell: (x) => KIND_LABEL[x.kind] },
    { key: "capacity", header: "Capacity", align: "right", cell: (x) => x.capacity },
    {
      key: "edit",
      header: "Change",
      cell: (x) => (
        <Link href={`${BASE}?slot=${x.id}#slot-form`} className={editLink}>
          Edit<span className="sr-only"> {x.label}</span>
        </Link>
      ),
    },
  ];

  const blackoutColumns: Column<Blackout>[] = [
    { key: "date", header: "Date", primary: true, cell: (b) => formatBusinessDate(b.date) },
    {
      key: "scope",
      header: "Blocked",
      cell: (b) => (b.scope === "all" ? "Delivery and collection" : "Delivery only"),
    },
    { key: "reason", header: "Shown to customers", cell: (b) => b.reason || "—" },
    {
      key: "remove",
      header: "Change",
      cell: (b) => (
        <ActionForm
          action={removeBlackoutAction}
          submitLabel="Unblock"
          submitProps={{ variant: "ghost", size: "sm" }}
          hideMessageOnSuccess
        >
          <input type="hidden" name="id" value={b.id} />
        </ActionForm>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Delivery and collection"
        description="Where the shop delivers, what it charges, and when orders can be delivered or collected."
        back={{ href: "/admin/settings", label: "Settings" }}
      />

      {unverified > 0 && (
        <Notice tone="warning" title="Some delivery areas are unverified" className="mb-6">
          {unverified} {unverified === 1 ? "area has" : "areas have"} not been confirmed. Their
          names and fees are placeholders until the owner checks them and ticks “Coverage and fee
          confirmed”.
        </Notice>
      )}

      <div className="space-y-6">
        <Panel
          title="Delivery areas"
          padded={false}
          action={
            <Link
              href={`${BASE}?zone=new#zone-form`}
              className={buttonClasses({ variant: "outline", size: "sm" })}
            >
              Add an area
            </Link>
          }
        >
          <DataTable
            columns={zoneColumns}
            rows={zones}
            rowKey={(z) => z.id}
            empty="No delivery areas yet. Add one so customers can choose delivery."
            caption="Delivery areas"
          />
          {(editingZone || params.zone === "new") && (
            <div id="zone-form" className="border-border scroll-mt-24 border-t p-5">
              <h3 className="mb-4 font-medium">
                {editingZone ? `Edit ${editingZone.name}` : "New delivery area"}
              </h3>
              <ZoneForm zone={editingZone} />
              <Link href={BASE} className={`${editLink} mt-2`}>
                Close without saving
              </Link>
            </div>
          )}
        </Panel>

        <Panel
          title="Time slots"
          padded={false}
          action={
            <Link
              href={`${BASE}?slot=new#slot-form`}
              className={buttonClasses({ variant: "outline", size: "sm" })}
            >
              Add a time slot
            </Link>
          }
        >
          <DataTable
            columns={slotColumns}
            rows={slots}
            rowKey={(x) => x.id}
            empty="No time slots yet. Customers cannot choose a time until one is added."
            caption="Delivery and collection time slots"
          />
          <p className="text-muted border-border border-t px-5 py-3 text-sm">
            {collectionSlots > 0
              ? `Collection from the shop is available: ${collectionSlots} active ${collectionSlots === 1 ? "slot covers" : "slots cover"} collection.`
              : "Collection from the shop is currently unavailable because no active slot covers collection."}{" "}
            Capacity is the number of orders accepted per slot each day.
          </p>
          {(editingSlot || params.slot === "new") && (
            <div id="slot-form" className="border-border scroll-mt-24 border-t p-5">
              <h3 className="mb-4 font-medium">
                {editingSlot ? `Edit ${editingSlot.label}` : "New time slot"}
              </h3>
              <SlotForm slot={editingSlot} />
              <Link href={BASE} className={`${editLink} mt-2`}>
                Close without saving
              </Link>
            </div>
          )}
        </Panel>

        <div className="grid gap-6 xl:grid-cols-2">
          <Panel title="Ordering times">
            <ActionForm
              action={saveSchedulingAction}
              submitLabel="Save ordering times"
              className="space-y-4"
            >
              <Field
                label="Same-day cut-off"
                htmlFor="sameDayCutoff"
                hint="After this time (shop time), customers can no longer order for today."
              >
                <Input
                  id="sameDayCutoff"
                  name="sameDayCutoff"
                  type="time"
                  defaultValue={minutesToTime(scheduling.sameDayCutoffMinutes)}
                  required
                />
              </Field>
              <Field
                label="How far ahead customers can book (days)"
                htmlFor="maxAdvanceDays"
                hint="From 1 to 365 days."
              >
                <Input
                  id="maxAdvanceDays"
                  name="maxAdvanceDays"
                  inputMode="numeric"
                  defaultValue={String(scheduling.maxAdvanceDays)}
                  required
                />
              </Field>
              <p className="text-muted text-sm">
                Preparation time is set on each product and is added before the first slot offered
                today.
              </p>
            </ActionForm>
          </Panel>

          <Panel title="Blocked dates" padded={false}>
            <DataTable
              columns={blackoutColumns}
              rows={upcoming}
              rowKey={(b) => b.id}
              empty="No upcoming dates are blocked."
              caption="Upcoming blocked dates"
            />
            <div className="border-border border-t p-5">
              <ActionForm
                action={addBlackoutAction}
                submitLabel="Block this date"
                submitProps={{ variant: "outline" }}
                className="space-y-4"
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Date" htmlFor="blackout-date">
                    <Input id="blackout-date" name="date" type="date" min={today} required />
                  </Field>
                  <Field label="What is unavailable" htmlFor="blackout-scope">
                    <Select id="blackout-scope" name="scope" defaultValue="all">
                      <option value="all">Delivery and collection</option>
                      <option value="delivery">Delivery only</option>
                    </Select>
                  </Field>
                </div>
                <Field label="Reason shown to customers" htmlFor="blackout-reason" optional>
                  <Input id="blackout-reason" name="reason" maxLength={120} />
                </Field>
              </ActionForm>
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
