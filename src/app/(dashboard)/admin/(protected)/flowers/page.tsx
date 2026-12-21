import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/action-form";
import { moneyToInput, type ImageFileOption } from "@/components/admin/catalogue/shared";
import {
  BaseFields,
  EditorList,
  EditorRow,
  ImageFields,
  RemoveForm,
} from "@/components/admin/catalogue/taxonomy";
import { PageHeader, Panel } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { saveFlowerAction } from "@/features/admin/catalogue-actions";
import {
  listFlowers,
  listImageFiles,
  listInventoryOptions,
} from "@/features/admin/catalogue-queries";
import { requireAdminPage } from "@/lib/auth/session";
import { formatStemPriceList } from "@/features/pricing/stems";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: "Flowers" };

type Flower = Awaited<ReturnType<typeof listFlowers>>[number];
type BuilderColour = Flower["builderVariants"][number];

const BLANK_COLOUR: BuilderColour = { slug: "", name: "", hex: "#f4dde2", inventorySku: null };

function FlowerFields({
  uid,
  flower,
  files,
  stock,
  sortOrder,
}: {
  uid: string;
  flower?: Flower;
  files: ImageFileOption[];
  stock: { sku: string; name: string }[];
  sortOrder: number;
}) {
  const colours = [...(flower?.builderVariants ?? []), BLANK_COLOUR, BLANK_COLOUR];
  return (
    <>
      <BaseFields
        uid={uid}
        name={flower?.name}
        slug={flower?.slug}
        description={flower?.description}
        descriptionMax={4000}
        sortOrder={sortOrder}
        isNew={!flower}
      />
      <Field
        label="Summary"
        htmlFor={`${uid}-summary`}
        optional
        hint="One line for the flower guide."
      >
        <Input
          id={`${uid}-summary`}
          name="summary"
          maxLength={240}
          defaultValue={flower?.summary ?? ""}
        />
      </Field>
      <div className="grid gap-4 md:grid-cols-2">
        <Field
          label="Meanings"
          htmlFor={`${uid}-meanings`}
          optional
          hint="One per line. Describe common associations, not facts."
        >
          <Textarea
            id={`${uid}-meanings`}
            name="meanings"
            maxLength={2000}
            defaultValue={flower?.meanings.join("\n") ?? ""}
          />
        </Field>
        <Field label="Care tips" htmlFor={`${uid}-care`} optional hint="One per line.">
          <Textarea
            id={`${uid}-care`}
            name="care"
            maxLength={2000}
            defaultValue={flower?.care.join("\n") ?? ""}
          />
        </Field>
        <Field label="Colours" htmlFor={`${uid}-colours`} optional hint="Separated by commas.">
          <Input
            id={`${uid}-colours`}
            name="colours"
            maxLength={300}
            defaultValue={flower?.colours.join(", ") ?? ""}
          />
        </Field>
        <Field
          label="Suitable occasions"
          htmlFor={`${uid}-occasions`}
          optional
          hint="Separated by commas."
        >
          <Input
            id={`${uid}-occasions`}
            name="suitableOccasions"
            maxLength={400}
            defaultValue={flower?.suitableOccasions.join(", ") ?? ""}
          />
        </Field>
      </div>
      <ImageFields
        uid={uid}
        files={files}
        image={flower?.image}
        isIllustrative={flower?.isIllustrative ?? true}
      />
      <Checkbox
        id={`${uid}-published`}
        name="published"
        defaultChecked={flower?.published ?? true}
        label="Published"
        description="Shown in the flower guide."
      />

      <fieldset className="border-border space-y-4 rounded-md border p-4">
        <legend className="px-1 text-sm font-medium">Bouquet builder</legend>
        <Checkbox
          id={`${uid}-builder`}
          name="builderEnabled"
          defaultChecked={flower?.builderEnabled ?? false}
          label="Offer in the bouquet builder"
          description="Needs a price per stem and at least one colour."
        />
        <div className="grid gap-4 sm:grid-cols-2 md:max-w-lg">
          <Field label="Price per stem (NLe)" htmlFor={`${uid}-price`}>
            <Input
              id={`${uid}-price`}
              name="pricePerStem"
              inputMode="decimal"
              maxLength={20}
              defaultValue={moneyToInput(flower?.pricePerStem ?? 0)}
            />
          </Field>
          <Field label="Most stems per bouquet" htmlFor={`${uid}-max`}>
            <Input
              id={`${uid}-max`}
              name="maxStems"
              type="number"
              inputMode="numeric"
              min={1}
              max={200}
              required
              defaultValue={flower?.maxStems ?? 24}
            />
          </Field>
        </div>
        <Field
          label="Price by number of stems (optional)"
          htmlFor={`${uid}-tiers`}
          hint="One line each, such as “6 = 1200”. When filled in, it replaces the price per stem: a count between two lines is charged at the next line up."
          className="md:max-w-lg"
        >
          <Textarea
            id={`${uid}-tiers`}
            name="stemPriceList"
            rows={6}
            maxLength={2000}
            defaultValue={formatStemPriceList(flower?.stemPriceTiers ?? [])}
          />
        </Field>
        <div>
          <p className="text-sm font-medium">Colours offered</p>
          <p className="text-muted text-sm">
            Clear a name to remove that colour. Link a stock item so the colour sells out with it.
          </p>
          <ol className="mt-2 space-y-3">
            {colours.map((c, i) => (
              <li key={`${c.slug}-${i}`} className="flex flex-wrap items-end gap-2">
                <input type="hidden" name="bvSlug" value={c.slug} />
                <Field
                  label={c.slug ? `Colour ${i + 1}` : "New colour"}
                  htmlFor={`${uid}-bv-name-${i}`}
                  className="min-w-0 flex-1 basis-36"
                >
                  <Input
                    id={`${uid}-bv-name-${i}`}
                    name="bvName"
                    maxLength={40}
                    defaultValue={c.name}
                  />
                </Field>
                <Field label="Swatch" htmlFor={`${uid}-bv-hex-${i}`} className="w-20">
                  <input
                    id={`${uid}-bv-hex-${i}`}
                    name="bvHex"
                    type="color"
                    defaultValue={c.hex}
                    className="border-border-strong bg-surface h-12 w-full cursor-pointer rounded-md border p-1"
                  />
                </Field>
                <Field
                  label="Stock item"
                  htmlFor={`${uid}-bv-sku-${i}`}
                  className="min-w-0 flex-1 basis-44"
                >
                  <Select
                    id={`${uid}-bv-sku-${i}`}
                    name="bvSku"
                    defaultValue={c.inventorySku ?? ""}
                  >
                    <option value="">Not linked to stock</option>
                    {stock.map((item) => (
                      <option key={item.sku} value={item.sku}>
                        {item.name}
                      </option>
                    ))}
                  </Select>
                </Field>
              </li>
            ))}
          </ol>
        </div>
      </fieldset>
    </>
  );
}

export default async function AdminFlowersPage() {
  await requireAdminPage("catalogue.manage");
  const [rows, files, stock] = await Promise.all([
    listFlowers(),
    listImageFiles(["flowers", "products"]),
    listInventoryOptions(),
  ]);
  return (
    <>
      <PageHeader
        title="Flowers"
        description="The flower guide and the stems offered in the bouquet builder."
      />
      <div className="space-y-6">
        <Panel title="All flowers" padded={false}>
          {rows.length === 0 ? (
            <p className="text-muted px-5 py-10 text-center">No flowers yet.</p>
          ) : (
            <EditorList label="Flowers">
              {rows.map((f) => (
                <EditorRow
                  key={f.id}
                  title={f.name}
                  meta={`${f.slug} · ${f.productCount} ${f.productCount === 1 ? "product" : "products"}`}
                  badges={
                    <>
                      {f.builderEnabled && (
                        <Badge tone="info">
                          Builder ·{" "}
                          {f.stemPriceTiers.length > 0
                            ? "priced by count"
                            : `${formatMoney(f.pricePerStem)} a stem`}
                        </Badge>
                      )}
                      {f.isIllustrative && <Badge tone="neutral">Illustrative image</Badge>}
                      <Badge tone={f.published ? "success" : "neutral"}>
                        {f.published ? "Published" : "Hidden"}
                      </Badge>
                    </>
                  }
                >
                  <ActionForm
                    action={saveFlowerAction}
                    className="space-y-4"
                    submitLabel="Save flower"
                    submitProps={{ size: "sm" }}
                  >
                    <input type="hidden" name="id" value={f.id} />
                    <FlowerFields
                      uid={`flower-${f.id}`}
                      flower={f}
                      files={files}
                      stock={stock}
                      sortOrder={f.sortOrder}
                    />
                  </ActionForm>
                  <RemoveForm type="flower" id={f.id} name={f.name} usedBy={f.productCount} />
                </EditorRow>
              ))}
            </EditorList>
          )}
        </Panel>
        <Panel title="Add a flower">
          <ActionForm
            action={saveFlowerAction}
            className="space-y-4"
            submitLabel="Add flower"
            submitProps={{ size: "sm" }}
          >
            <FlowerFields uid="flower-new" files={files} stock={stock} sortOrder={rows.length} />
          </ActionForm>
        </Panel>
      </div>
    </>
  );
}
