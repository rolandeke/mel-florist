import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/action-form";
import {
  BaseFields,
  EditorList,
  EditorRow,
  RemoveForm,
} from "@/components/admin/catalogue/taxonomy";
import { PageHeader, Panel } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { Checkbox, Field, Input } from "@/components/ui/field";
import { saveCategoryAction } from "@/features/admin/catalogue-actions";
import { listCategories } from "@/features/admin/catalogue-queries";
import { requireAdminPage } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Categories" };

function DepositField({ uid, value }: { uid: string; value?: number | null }) {
  return (
    <Field
      label="Minimum initial payment (%)"
      htmlFor={`${uid}-deposit`}
      optional
      hint="Leave blank to follow the shop policy. The highest rule that applies to an order line always wins. New orders only."
      className="max-w-md"
    >
      <Input
        id={`${uid}-deposit`}
        name="depositPercent"
        type="number"
        inputMode="numeric"
        min={1}
        max={100}
        defaultValue={value ?? ""}
      />
    </Field>
  );
}

export default async function AdminCategoriesPage() {
  await requireAdminPage("catalogue.manage");
  const rows = await listCategories();
  return (
    <>
      <PageHeader
        title="Categories"
        description="Group products for browsing. Switch a category off to hide it from the shop without losing it."
      />
      <div className="space-y-6">
        <Panel title="All categories" padded={false}>
          {rows.length === 0 ? (
            <p className="text-muted px-5 py-10 text-center">No categories yet.</p>
          ) : (
            <EditorList label="Categories">
              {rows.map((c) => (
                <EditorRow
                  key={c.id}
                  title={c.name}
                  meta={`${c.slug} · ${c.productCount} ${c.productCount === 1 ? "product" : "products"}`}
                  badges={
                    <>
                      {c.depositPercent !== null && (
                        <Badge tone="info">{c.depositPercent}% minimum</Badge>
                      )}
                      <Badge tone={c.active ? "success" : "neutral"}>
                        {c.active ? "Active" : "Switched off"}
                      </Badge>
                    </>
                  }
                >
                  <ActionForm
                    action={saveCategoryAction}
                    className="space-y-4"
                    submitLabel="Save category"
                    submitProps={{ size: "sm" }}
                  >
                    <input type="hidden" name="id" value={c.id} />
                    <BaseFields
                      uid={`cat-${c.id}`}
                      name={c.name}
                      slug={c.slug}
                      description={c.description}
                      sortOrder={c.sortOrder}
                    />
                    <DepositField uid={`cat-${c.id}`} value={c.depositPercent} />
                    <Checkbox
                      id={`cat-${c.id}-active`}
                      name="active"
                      defaultChecked={c.active}
                      label="Active"
                      description="Shown as a filter in the shop."
                    />
                  </ActionForm>
                  <RemoveForm type="category" id={c.id} name={c.name} usedBy={c.productCount} />
                </EditorRow>
              ))}
            </EditorList>
          )}
        </Panel>
        <Panel title="Add a category">
          <ActionForm
            action={saveCategoryAction}
            className="space-y-4"
            submitLabel="Add category"
            submitProps={{ size: "sm" }}
          >
            <BaseFields uid="cat-new" sortOrder={rows.length} isNew />
            <DepositField uid="cat-new" />
            <Checkbox id="cat-new-active" name="active" defaultChecked label="Active" />
          </ActionForm>
        </Panel>
      </div>
    </>
  );
}
