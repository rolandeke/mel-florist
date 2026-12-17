import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/action-form";
import {
  BaseFields,
  EditorList,
  EditorRow,
  ImageFields,
  RemoveForm,
} from "@/components/admin/catalogue/taxonomy";
import { PageHeader, Panel } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/field";
import { saveOccasionAction } from "@/features/admin/catalogue-actions";
import { listImageFiles, listOccasions } from "@/features/admin/catalogue-queries";
import { requireAdminPage } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Occasions" };

export default async function AdminOccasionsPage() {
  await requireAdminPage("catalogue.manage");
  const [rows, files] = await Promise.all([
    listOccasions(),
    listImageFiles(["occasions", "products"]),
  ]);
  return (
    <>
      <PageHeader
        title="Occasions"
        description="The moments customers shop for. Link products to occasions on each product’s page."
      />
      <div className="space-y-6">
        <Panel title="All occasions" padded={false}>
          {rows.length === 0 ? (
            <p className="text-muted px-5 py-10 text-center">No occasions yet.</p>
          ) : (
            <EditorList label="Occasions">
              {rows.map((o) => (
                <EditorRow
                  key={o.id}
                  title={o.name}
                  meta={`${o.slug} · ${o.productCount} ${o.productCount === 1 ? "product" : "products"}`}
                  badges={
                    <>
                      {o.isIllustrative && <Badge tone="neutral">Illustrative image</Badge>}
                      <Badge tone={o.active ? "success" : "neutral"}>
                        {o.active ? "Active" : "Switched off"}
                      </Badge>
                    </>
                  }
                >
                  <ActionForm
                    action={saveOccasionAction}
                    className="space-y-4"
                    submitLabel="Save occasion"
                    submitProps={{ size: "sm" }}
                  >
                    <input type="hidden" name="id" value={o.id} />
                    <BaseFields
                      uid={`occ-${o.id}`}
                      name={o.name}
                      slug={o.slug}
                      description={o.description}
                      sortOrder={o.sortOrder}
                    />
                    <ImageFields
                      uid={`occ-${o.id}`}
                      files={files}
                      image={o.image}
                      isIllustrative={o.isIllustrative}
                    />
                    <Checkbox
                      id={`occ-${o.id}-active`}
                      name="active"
                      defaultChecked={o.active}
                      label="Active"
                      description="Shown on the occasions pages and as a shop filter."
                    />
                  </ActionForm>
                  <RemoveForm type="occasion" id={o.id} name={o.name} usedBy={o.productCount} />
                </EditorRow>
              ))}
            </EditorList>
          )}
        </Panel>
        <Panel title="Add an occasion">
          <ActionForm
            action={saveOccasionAction}
            className="space-y-4"
            submitLabel="Add occasion"
            submitProps={{ size: "sm" }}
          >
            <BaseFields uid="occ-new" sortOrder={rows.length} isNew />
            <ImageFields uid="occ-new" files={files} />
            <Checkbox id="occ-new-active" name="active" defaultChecked label="Active" />
          </ActionForm>
        </Panel>
      </div>
    </>
  );
}
