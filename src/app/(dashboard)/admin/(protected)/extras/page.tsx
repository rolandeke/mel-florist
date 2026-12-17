import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/action-form";
import {
  EXTRA_KINDS,
  moneyToInput,
  type ImageFileOption,
} from "@/components/admin/catalogue/shared";
import {
  BaseFields,
  EditorList,
  EditorRow,
  ImageFields,
  RemoveForm,
} from "@/components/admin/catalogue/taxonomy";
import { PageHeader, Panel } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { Checkbox, Field, Input, Select } from "@/components/ui/field";
import { saveExtraAction } from "@/features/admin/catalogue-actions";
import {
  listExtras,
  listImageFiles,
  listInventoryOptions,
} from "@/features/admin/catalogue-queries";
import { requireAdminPage } from "@/lib/auth/session";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: "Extras" };

type Extra = Awaited<ReturnType<typeof listExtras>>[number];

function ExtraFields({
  uid,
  extra,
  files,
  stock,
  sortOrder,
}: {
  uid: string;
  extra?: Extra;
  files: ImageFileOption[];
  stock: { sku: string; name: string }[];
  sortOrder: number;
}) {
  return (
    <>
      <BaseFields
        uid={uid}
        name={extra?.name}
        slug={extra?.slug}
        description={extra?.description}
        sortOrder={sortOrder}
        isNew={!extra}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Price (NLe)" htmlFor={`${uid}-price`} hint="Enter 0 for a free extra.">
          <Input
            id={`${uid}-price`}
            name="price"
            inputMode="decimal"
            required
            maxLength={20}
            defaultValue={moneyToInput(extra?.price ?? 0)}
          />
        </Field>
        <Field label="Most per order" htmlFor={`${uid}-max`}>
          <Input
            id={`${uid}-max`}
            name="maxQuantity"
            type="number"
            inputMode="numeric"
            min={1}
            max={50}
            required
            defaultValue={extra?.maxQuantity ?? 1}
          />
        </Field>
        <Field label="Kind" htmlFor={`${uid}-kind`}>
          <Select id={`${uid}-kind`} name="kind" defaultValue={extra?.kind ?? "gift"}>
            {EXTRA_KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Linked stock item" htmlFor={`${uid}-sku`} optional>
          <Select id={`${uid}-sku`} name="inventorySku" defaultValue={extra?.inventorySku ?? ""}>
            <option value="">Not linked to stock</option>
            {stock.map((item) => (
              <option key={item.sku} value={item.sku}>
                {item.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <ImageFields
        uid={uid}
        files={files}
        image={extra?.image}
        isIllustrative={extra?.isIllustrative ?? true}
      />
      <div className="grid gap-x-6 sm:grid-cols-3">
        <Checkbox
          id={`${uid}-enabled`}
          name="enabled"
          defaultChecked={extra?.enabled ?? true}
          label="Active"
          description="Listed in the shop."
        />
        <Checkbox
          id={`${uid}-available`}
          name="available"
          defaultChecked={extra?.available ?? true}
          label="Available to order"
          description="Untick to show it as unavailable for now."
        />
        <Checkbox
          id={`${uid}-featured`}
          name="featured"
          defaultChecked={extra?.featured ?? true}
          label="Suggested"
          description="Offered alongside bouquets."
        />
      </div>
    </>
  );
}

export default async function AdminExtrasPage() {
  await requireAdminPage("catalogue.manage");
  const [rows, files, stock] = await Promise.all([
    listExtras(),
    listImageFiles(["extras", "products"]),
    listInventoryOptions(),
  ]);
  return (
    <>
      <PageHeader
        title="Extras"
        description="Cards, gifts and finishing touches customers can add to an order."
      />
      <div className="space-y-6">
        <Panel title="All extras" padded={false}>
          {rows.length === 0 ? (
            <p className="text-muted px-5 py-10 text-center">No extras yet.</p>
          ) : (
            <EditorList label="Extras">
              {rows.map((e) => (
                <EditorRow
                  key={e.id}
                  title={e.name}
                  meta={`${e.slug} · ${e.price === 0 ? "Free" : formatMoney(e.price)} · up to ${e.maxQuantity} per order`}
                  badges={
                    <>
                      {e.isIllustrative && <Badge tone="neutral">Illustrative image</Badge>}
                      {e.enabled && !e.available && <Badge tone="warning">Unavailable</Badge>}
                      <Badge tone={e.enabled ? "success" : "neutral"}>
                        {e.enabled ? "Active" : "Switched off"}
                      </Badge>
                    </>
                  }
                >
                  <ActionForm
                    action={saveExtraAction}
                    className="space-y-4"
                    submitLabel="Save extra"
                    submitProps={{ size: "sm" }}
                  >
                    <input type="hidden" name="id" value={e.id} />
                    <ExtraFields
                      uid={`extra-${e.id}`}
                      extra={e}
                      files={files}
                      stock={stock}
                      sortOrder={e.sortOrder}
                    />
                  </ActionForm>
                  <RemoveForm type="extra" id={e.id} name={e.name} usedBy={0} />
                </EditorRow>
              ))}
            </EditorList>
          )}
        </Panel>
        <Panel title="Add an extra">
          <ActionForm
            action={saveExtraAction}
            className="space-y-4"
            submitLabel="Add extra"
            submitProps={{ size: "sm" }}
          >
            <ExtraFields uid="extra-new" files={files} stock={stock} sortOrder={rows.length} />
          </ActionForm>
        </Panel>
      </div>
    </>
  );
}
