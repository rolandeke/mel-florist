import { ActionForm } from "@/components/admin/action-form";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { removeCatalogueRowAction } from "@/features/admin/catalogue-actions";
import type { ImageFileOption } from "./shared";

/** One collapsible row of an inline-edit list. Works from 320px upwards. */
export function EditorRow({
  title,
  meta,
  badges,
  children,
}: {
  title: string;
  meta?: string;
  badges?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <li>
      <details>
        <summary className="hover:bg-blush-soft/30 flex min-h-14 cursor-pointer flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 sm:px-5">
          <span className="min-w-0">
            <span className="block font-medium">{title}</span>
            {meta && <span className="text-muted block text-xs break-all">{meta}</span>}
          </span>
          <span className="flex flex-wrap items-center gap-1.5">
            {badges}
            <span className="text-primary text-sm font-medium underline underline-offset-4">
              Edit<span className="sr-only"> {title}</span>
            </span>
          </span>
        </summary>
        <div className="border-border bg-ivory/50 space-y-5 border-t p-4 sm:p-5">{children}</div>
      </details>
    </li>
  );
}

export function EditorList({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <ul aria-label={label} className="divide-border divide-y">
      {children}
    </ul>
  );
}

/** Name, web address name, description and sort order: shared by every list. */
export function BaseFields({
  uid,
  name = "",
  slug = "",
  description = "",
  sortOrder = 0,
  descriptionMax = 400,
  isNew,
}: {
  uid: string;
  name?: string;
  slug?: string;
  description?: string;
  sortOrder?: number;
  descriptionMax?: number;
  isNew?: boolean;
}) {
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Name" htmlFor={`${uid}-name`}>
          <Input id={`${uid}-name`} name="name" required maxLength={120} defaultValue={name} />
        </Field>
        <Field
          label="Web address name"
          htmlFor={`${uid}-slug`}
          optional={isNew}
          hint={
            isNew
              ? "Leave blank to create it from the name."
              : "Lower-case letters, numbers and hyphens. Changing it changes the page link."
          }
        >
          <Input
            id={`${uid}-slug`}
            name="slug"
            maxLength={80}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            autoCapitalize="none"
            spellCheck={false}
            required={!isNew}
            defaultValue={slug}
          />
        </Field>
      </div>
      <Field label="Description" htmlFor={`${uid}-description`} optional>
        <Textarea
          id={`${uid}-description`}
          name="description"
          className="min-h-20"
          maxLength={descriptionMax}
          defaultValue={description}
        />
      </Field>
      <Field
        label="Sort order"
        htmlFor={`${uid}-sort`}
        hint="Lower numbers appear first."
        className="max-w-40"
      >
        <Input
          id={`${uid}-sort`}
          name="sortOrder"
          type="number"
          inputMode="numeric"
          min={0}
          max={9999}
          required
          defaultValue={sortOrder}
        />
      </Field>
    </>
  );
}

/** Picks a prepared local image; there is no upload and no remote URL. */
export function ImageFields({
  uid,
  files,
  image = "",
  isIllustrative = true,
}: {
  uid: string;
  files: ImageFileOption[];
  image?: string;
  isIllustrative?: boolean;
}) {
  const known = files.some((f) => f.url === image);
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Field
        label="Photograph"
        htmlFor={`${uid}-image`}
        hint="Chosen from the photographs already prepared for the shop."
      >
        <Select id={`${uid}-image`} name="image" defaultValue={image}>
          <option value="">No photograph (botanical panel)</option>
          {image && !known && <option value={image}>{image.replace("/images/", "")}</option>}
          {files.map((f) => (
            <option key={f.url} value={f.url}>
              {f.url.replace("/images/", "")}
              {f.illustrative ? " (illustrative)" : ""}
            </option>
          ))}
        </Select>
      </Field>
      <Checkbox
        id={`${uid}-illustrative`}
        name="isIllustrative"
        className="md:mt-6"
        defaultChecked={isIllustrative}
        label="Illustrative image"
        description="Tick unless this is a photograph of the shop’s own work. Files recorded as illustrations are always labelled."
      />
    </div>
  );
}

/** Permanent removal, offered only for entries nothing refers to. */
export function RemoveForm({
  type,
  id,
  name,
  usedBy,
}: {
  type: "category" | "occasion" | "flower" | "extra";
  id: string;
  name: string;
  usedBy: number;
}) {
  if (usedBy > 0) {
    return (
      <p className="text-muted border-border border-t pt-4 text-sm">
        Used by {usedBy} {usedBy === 1 ? "product" : "products"}, so it cannot be removed. Switch it
        off to hide it from the shop.
      </p>
    );
  }
  return (
    <ActionForm
      action={removeCatalogueRowAction}
      className="border-border border-t pt-4"
      submitLabel={`Remove ${name}`}
      submitProps={{ variant: "ghost", size: "sm" }}
    >
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="id" value={id} />
      <Checkbox
        id={`remove-${type}-${id}`}
        name="confirm"
        label={`Remove “${name}” permanently`}
        description="Nothing uses it. This cannot be undone."
      />
    </ActionForm>
  );
}
