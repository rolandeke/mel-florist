import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/action-form";
import { BaseFields, EditorList, EditorRow } from "@/components/admin/catalogue/taxonomy";
import { PageHeader, Panel } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { Checkbox, Field, Input } from "@/components/ui/field";
import { removeTributeAction, saveTributeAction } from "@/features/tributes/actions";
import { listAllTributes, type TributeView } from "@/features/tributes/service";
import { requireAdminPage } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Funeral tributes" };

function TributeFields({
  uid,
  tribute,
  sortOrder,
}: {
  uid: string;
  tribute?: TributeView;
  sortOrder: number;
}) {
  return (
    <>
      <BaseFields
        uid={uid}
        name={tribute?.name}
        slug={tribute?.slug}
        description={tribute?.description}
        descriptionMax={1000}
        sortOrder={sortOrder}
        isNew={!tribute}
      />
      <Field
        label="Flowers used"
        htmlFor={`${uid}-flowers`}
        optional
        hint="One line, such as “White roses, lilies and fern.”"
      >
        <Input
          id={`${uid}-flowers`}
          name="flowers"
          maxLength={300}
          defaultValue={tribute?.flowers}
        />
      </Field>

      {tribute && tribute.images.length > 0 && (
        <fieldset className="space-y-3">
          <legend className="mb-2 text-sm font-medium">Photographs</legend>
          <ul className="grid gap-4 sm:grid-cols-2">
            {tribute.images.map((im, n) => (
              <li key={im.id} className="border-border flex gap-3 rounded-md border p-3">
                <input type="hidden" name="photoId" value={im.id} />
                {/* eslint-disable-next-line @next/next/no-img-element -- small dashboard preview */}
                <img
                  src={im.url}
                  alt=""
                  width={72}
                  height={90}
                  className="h-[90px] w-[72px] shrink-0 rounded-sm object-cover"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <Field label={`Photograph ${n + 1} description`} htmlFor={`${uid}-alt-${im.id}`}>
                    <Input
                      id={`${uid}-alt-${im.id}`}
                      name="photoAlt"
                      required
                      maxLength={200}
                      defaultValue={im.alt}
                    />
                  </Field>
                  <Checkbox
                    id={`${uid}-remove-${im.id}`}
                    name="photoRemove"
                    value={im.id}
                    label="Remove this photograph"
                  />
                </div>
              </li>
            ))}
          </ul>
        </fieldset>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Field
          label={tribute ? "Add a photograph" : "Photograph"}
          htmlFor={`${uid}-photo`}
          optional={Boolean(tribute)}
          hint="JPEG, PNG or WebP, up to 5 MB. One per save; save again to add another."
        >
          <input
            id={`${uid}-photo`}
            name="newPhoto"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="field-input file:text-primary file:mr-3 file:border-0 file:bg-transparent file:font-medium"
          />
        </Field>
        <Field
          label="New photograph description"
          htmlFor={`${uid}-photo-alt`}
          optional={Boolean(tribute)}
          hint="What it shows, for people who cannot see it."
        >
          <Input id={`${uid}-photo-alt`} name="newPhotoAlt" maxLength={200} />
        </Field>
      </div>

      <Checkbox
        id={`${uid}-published`}
        name="published"
        defaultChecked={tribute?.published ?? true}
        label="Show on the website"
        description="Shown on the Sympathy page with “Price on request” and a quotation button."
      />
    </>
  );
}

export default async function AdminTributesPage() {
  await requireAdminPage("catalogue.manage");
  const rows = await listAllTributes();
  return (
    <>
      <PageHeader
        title="Funeral tributes"
        description="Made-to-order funeral pieces. Customers ask for a quotation; there is no fixed price and they are never added to the bag."
      />
      <div className="space-y-6">
        <Panel title="All tributes" padded={false}>
          {rows.length === 0 ? (
            <p className="text-muted px-5 py-10 text-center">No tributes yet.</p>
          ) : (
            <EditorList label="Funeral tributes">
              {rows.map((t) => (
                <EditorRow
                  key={t.id}
                  title={t.name}
                  meta={`${t.slug} · ${t.images.length} ${t.images.length === 1 ? "photograph" : "photographs"}`}
                  badges={
                    <Badge tone={t.published ? "success" : "neutral"}>
                      {t.published ? "Shown" : "Hidden"}
                    </Badge>
                  }
                >
                  <ActionForm
                    action={saveTributeAction}
                    className="space-y-4"
                    submitLabel="Save tribute"
                    submitProps={{ size: "sm" }}
                  >
                    <input type="hidden" name="id" value={t.id} />
                    <TributeFields uid={`trib-${t.id}`} tribute={t} sortOrder={t.sortOrder} />
                  </ActionForm>
                  <ActionForm
                    action={removeTributeAction}
                    className="border-border border-t pt-4"
                    submitLabel={`Remove ${t.name}`}
                    submitProps={{ variant: "ghost", size: "sm" }}
                  >
                    <input type="hidden" name="id" value={t.id} />
                    <Checkbox
                      id={`remove-tribute-${t.id}`}
                      name="confirm"
                      label={`Remove “${t.name}” permanently`}
                      description="Its photographs are deleted too. This cannot be undone. To take it off the website for now, untick “Show on the website” instead."
                    />
                  </ActionForm>
                </EditorRow>
              ))}
            </EditorList>
          )}
        </Panel>
        <Panel title="Add a tribute">
          <ActionForm
            action={saveTributeAction}
            className="space-y-4"
            submitLabel="Add tribute"
            submitProps={{ size: "sm" }}
          >
            <TributeFields uid="trib-new" sortOrder={rows.length} />
          </ActionForm>
        </Panel>
      </div>
    </>
  );
}
