"use client";

import Image from "next/image";
import { useActionState, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { cn } from "@/lib/utils/cn";
import {
  slugify,
  type ProductFormImage,
  type ProductFormOptions,
  type ProductFormValue,
  type ProductFormVariant,
} from "./shared";

type State = { ok: boolean; message: string } | null;

function move<T>(items: T[], index: number, by: -1 | 1): T[] {
  const target = index + by;
  const a = items[index];
  const b = items[target];
  if (a === undefined || b === undefined) return items;
  const next = [...items];
  next[index] = b;
  next[target] = a;
  return next;
}

function toggle(items: string[], value: string): string[] {
  return items.includes(value) ? items.filter((v) => v !== value) : [...items, value];
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-border bg-surface rounded-lg border">
      <div className="border-border border-b px-4 py-3.5 sm:px-5">
        <h2 className="font-display text-2xl italic">{title}</h2>
        {hint && <p className="text-muted mt-0.5 text-sm">{hint}</p>}
      </div>
      <div className="space-y-4 p-4 sm:p-5">{children}</div>
    </section>
  );
}

function IconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="border-border text-primary hover:bg-blush-soft inline-flex size-11 shrink-0 items-center justify-center rounded-md border disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  );
}

function CheckGroup({
  legend,
  idPrefix,
  options,
  selected,
  onToggle,
  empty,
}: {
  legend: string;
  idPrefix: string;
  options: { value: string; label: string; note?: string }[];
  selected: string[];
  onToggle: (value: string) => void;
  empty: string;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-medium">{legend}</legend>
      {options.length === 0 ? (
        <p className="text-muted mt-1 text-sm">{empty}</p>
      ) : (
        <div className="mt-1 grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
          {options.map((o) => (
            <Checkbox
              key={o.value}
              id={`${idPrefix}-${o.value}`}
              label={o.note ? `${o.label} (${o.note})` : o.label}
              checked={selected.includes(o.value)}
              onChange={() => onToggle(o.value)}
            />
          ))}
        </div>
      )}
    </fieldset>
  );
}

/**
 * The action state lives here so the outcome message survives when the
 * fields below are remounted with fresh ids after a successful save.
 */
export function ProductForm({
  action,
  initial,
  options,
  version,
}: {
  action: (prev: State, formData: FormData) => Promise<State>;
  initial: ProductFormValue;
  options: ProductFormOptions;
  /** Changes whenever the saved product changes; resets the fields to the saved values. */
  version: string;
}) {
  const [state, formAction, pending] = useActionState<State, FormData>(action, null);
  return (
    <form action={formAction} className="space-y-6">
      <ProductFields key={version} initial={initial} options={options} />
      <div className="border-border bg-surface sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-3 border-t px-4 py-3 sm:mx-0 sm:rounded-lg sm:border">
        <Button type="submit" loading={pending}>
          {initial.id ? "Save changes" : "Create draft product"}
        </Button>
        {state && (
          <p
            role={state.ok ? "status" : "alert"}
            className={cn("text-sm font-medium", state.ok ? "text-success" : "text-error")}
          >
            {state.message}
          </p>
        )}
      </div>
    </form>
  );
}

function ProductFields({
  initial,
  options,
}: {
  initial: ProductFormValue;
  options: ProductFormOptions;
}) {
  const [value, setValue] = useState<ProductFormValue>(initial);
  // A new product follows its name until the owner edits the web address by hand.
  const [slugEdited, setSlugEdited] = useState(initial.id !== null);
  const [counter, setCounter] = useState(1);
  const [pickedImage, setPickedImage] = useState("");

  const patch = (changes: Partial<ProductFormValue>) => setValue((v) => ({ ...v, ...changes }));
  const nextKey = (prefix: string) => {
    setCounter((c) => c + 1);
    return `${prefix}-${counter}-${value.variants.length}-${value.images.length}`;
  };
  const patchVariant = (key: string, changes: Partial<ProductFormVariant>) =>
    setValue((v) => ({
      ...v,
      variants: v.variants.map((x) => (x.key === key ? { ...x, ...changes } : x)),
    }));
  const patchImage = (key: string, changes: Partial<ProductFormImage>) =>
    setValue((v) => ({
      ...v,
      images: v.images.map((x) => (x.key === key ? { ...x, ...changes } : x)),
    }));

  const illustrativeFiles = new Set(
    options.imageFiles.filter((f) => f.illustrative).map((f) => f.url),
  );
  const unusedFiles = options.imageFiles.filter((f) => !value.images.some((i) => i.url === f.url));
  const allImagesIllustrative =
    value.images.length === 0 ||
    value.images.every((i) => i.isIllustrative || illustrativeFiles.has(i.url));

  const payload = JSON.stringify({
    ...value,
    variants: value.variants.map(({ key: _key, recipe, ...v }) => ({
      ...v,
      recipe: recipe.map(({ key: _recipeKey, ...r }) => r),
    })),
    images: value.images.map(({ key: _key, ...i }) => i),
  });

  return (
    <>
      <input type="hidden" name="payload" value={payload} />

      <Section title="Details">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Name" htmlFor="p-name">
            <Input
              id="p-name"
              required
              maxLength={120}
              value={value.name}
              onChange={(e) =>
                patch(
                  slugEdited
                    ? { name: e.target.value }
                    : { name: e.target.value, slug: slugify(e.target.value) },
                )
              }
            />
          </Field>
          <Field
            label="Web address name"
            htmlFor="p-slug"
            hint={`Shown in the link: /shop/${value.slug || "…"}. Lower-case letters, numbers and hyphens.`}
          >
            <Input
              id="p-slug"
              required
              maxLength={80}
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              autoCapitalize="none"
              spellCheck={false}
              value={value.slug}
              onChange={(e) => {
                setSlugEdited(true);
                patch({ slug: e.target.value });
              }}
            />
          </Field>
        </div>
        <Field
          label="Short description"
          htmlFor="p-short"
          hint="One line shown on product cards."
          optional
        >
          <Input
            id="p-short"
            maxLength={240}
            value={value.shortDescription}
            onChange={(e) => patch({ shortDescription: e.target.value })}
          />
        </Field>
        <Field label="Description" htmlFor="p-description" optional>
          <Textarea
            id="p-description"
            maxLength={4000}
            rows={5}
            value={value.description}
            onChange={(e) => patch({ description: e.target.value })}
          />
        </Field>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Category" htmlFor="p-category" optional>
            <Select
              id="p-category"
              value={value.categoryId}
              onChange={(e) => patch({ categoryId: e.target.value })}
            >
              <option value="">No category</option>
              {options.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.active ? "" : " (switched off)"}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Lead time (hours)"
            htmlFor="p-lead"
            hint="How long the shop needs before this can be ready."
          >
            <Input
              id="p-lead"
              type="number"
              inputMode="numeric"
              min={0}
              max={720}
              required
              value={value.leadTimeHours}
              onChange={(e) => patch({ leadTimeHours: e.target.value })}
            />
          </Field>
        </div>
      </Section>

      <Section title="Occasions, flowers and colours">
        <CheckGroup
          legend="Occasions"
          idPrefix="p-occ"
          empty="No occasions yet. Add them under Occasions."
          options={options.occasions.map((o) => ({
            value: o.id,
            label: o.name,
            note: o.active ? undefined : "switched off",
          }))}
          selected={value.occasionIds}
          onToggle={(id) => patch({ occasionIds: toggle(value.occasionIds, id) })}
        />
        <CheckGroup
          legend="Flower types"
          idPrefix="p-flower"
          empty="No flowers yet. Add them under Flowers."
          options={options.flowers.map((f) => ({ value: f.id, label: f.name }))}
          selected={value.flowerIds}
          onToggle={(id) => patch({ flowerIds: toggle(value.flowerIds, id) })}
        />
        <CheckGroup
          legend="Colours"
          idPrefix="p-colour"
          empty="No colours are configured."
          options={options.colours.map((c) => ({ value: c.slug, label: c.name }))}
          selected={value.colours}
          onToggle={(slug) => patch({ colours: toggle(value.colours, slug) })}
        />
      </Section>

      <Section
        title="Sizes and prices"
        hint="Each size has its own price and recipe. The recipe is the stock used to make one."
      >
        <ol className="space-y-4">
          {value.variants.map((v, index) => (
            <li key={v.key} className="border-border bg-ivory/60 rounded-md border p-3 sm:p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="font-medium">
                  Size {index + 1}
                  {v.name ? `: ${v.name}` : ""}
                </p>
                <div className="flex gap-1.5">
                  <IconButton
                    label={`Move ${v.name || "size"} up`}
                    disabled={index === 0}
                    onClick={() => patch({ variants: move(value.variants, index, -1) })}
                  >
                    <ArrowUp className="size-4" aria-hidden />
                  </IconButton>
                  <IconButton
                    label={`Move ${v.name || "size"} down`}
                    disabled={index === value.variants.length - 1}
                    onClick={() => patch({ variants: move(value.variants, index, 1) })}
                  >
                    <ArrowDown className="size-4" aria-hidden />
                  </IconButton>
                  <IconButton
                    label={`Remove ${v.name || "size"}`}
                    disabled={value.variants.length === 1}
                    onClick={() =>
                      patch({ variants: value.variants.filter((x) => x.key !== v.key) })
                    }
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </IconButton>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Field label="Size name" htmlFor={`v-name-${v.key}`}>
                  <Input
                    id={`v-name-${v.key}`}
                    required
                    maxLength={60}
                    value={v.name}
                    onChange={(e) => patchVariant(v.key, { name: e.target.value })}
                  />
                </Field>
                <Field label="Price (NLe)" htmlFor={`v-price-${v.key}`}>
                  <Input
                    id={`v-price-${v.key}`}
                    required
                    inputMode="decimal"
                    placeholder="550"
                    value={v.price}
                    onChange={(e) => patchVariant(v.key, { price: e.target.value })}
                  />
                </Field>
                <Field label="Stems" htmlFor={`v-stems-${v.key}`} optional>
                  <Input
                    id={`v-stems-${v.key}`}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={500}
                    value={v.stems}
                    onChange={(e) => patchVariant(v.key, { stems: e.target.value })}
                  />
                </Field>
                <Field label="Extra lead time (hours)" htmlFor={`v-lead-${v.key}`}>
                  <Input
                    id={`v-lead-${v.key}`}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={240}
                    required
                    value={v.extraLeadHours}
                    onChange={(e) => patchVariant(v.key, { extraLeadHours: e.target.value })}
                  />
                </Field>
              </div>
              <Field label="Size description" htmlFor={`v-desc-${v.key}`} optional className="mt-4">
                <Input
                  id={`v-desc-${v.key}`}
                  maxLength={200}
                  placeholder="6 roses, as pictured"
                  value={v.description}
                  onChange={(e) => patchVariant(v.key, { description: e.target.value })}
                />
              </Field>
              <Checkbox
                id={`v-active-${v.key}`}
                className="mt-2"
                label="Active"
                description="Switch off to stop offering this size without removing it."
                checked={v.available}
                onChange={(e) => patchVariant(v.key, { available: e.target.checked })}
              />

              <fieldset className="border-border mt-3 border-t pt-3">
                <legend className="sr-only">Recipe for {v.name || `size ${index + 1}`}</legend>
                <p className="text-sm font-medium" aria-hidden>
                  Recipe
                </p>
                {v.recipe.length === 0 && (
                  <p className="text-muted mt-1 text-sm">
                    No recipe: this size is never limited by stock.
                  </p>
                )}
                <ul className="mt-2 space-y-2">
                  {v.recipe.map((r) => (
                    <li key={r.key} className="flex flex-wrap items-end gap-2">
                      <Field
                        label="Stock item"
                        htmlFor={`r-sku-${r.key}`}
                        className="min-w-0 flex-1 basis-44"
                      >
                        <Select
                          id={`r-sku-${r.key}`}
                          required
                          value={r.sku}
                          onChange={(e) =>
                            patchVariant(v.key, {
                              recipe: v.recipe.map((x) =>
                                x.key === r.key ? { ...x, sku: e.target.value } : x,
                              ),
                            })
                          }
                        >
                          <option value="">Choose…</option>
                          {options.inventory.map((i) => (
                            <option key={i.sku} value={i.sku}>
                              {i.name} ({i.unit})
                            </option>
                          ))}
                        </Select>
                      </Field>
                      <Field label="Quantity" htmlFor={`r-qty-${r.key}`} className="w-24">
                        <Input
                          id={`r-qty-${r.key}`}
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={500}
                          required
                          value={r.quantity}
                          onChange={(e) =>
                            patchVariant(v.key, {
                              recipe: v.recipe.map((x) =>
                                x.key === r.key ? { ...x, quantity: e.target.value } : x,
                              ),
                            })
                          }
                        />
                      </Field>
                      <IconButton
                        label="Remove recipe line"
                        onClick={() =>
                          patchVariant(v.key, {
                            recipe: v.recipe.filter((x) => x.key !== r.key),
                          })
                        }
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </IconButton>
                    </li>
                  ))}
                </ul>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="mt-2"
                  disabled={options.inventory.length === 0 || v.recipe.length >= 20}
                  onClick={() =>
                    patchVariant(v.key, {
                      recipe: [...v.recipe, { key: nextKey("r"), sku: "", quantity: "1" }],
                    })
                  }
                >
                  <Plus className="size-4" aria-hidden />
                  Add stock item
                </Button>
              </fieldset>
            </li>
          ))}
        </ol>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={value.variants.length >= 12}
          onClick={() =>
            patch({
              variants: [
                ...value.variants,
                {
                  id: null,
                  key: nextKey("v"),
                  name: "",
                  description: "",
                  price: "",
                  stems: "",
                  extraLeadHours: "0",
                  available: true,
                  recipe: [],
                },
              ],
            })
          }
        >
          <Plus className="size-4" aria-hidden />
          Add a size
        </Button>
      </Section>

      <Section
        title="Photographs"
        hint="Choose from the photographs already prepared for the shop. The first one is the main picture."
      >
        {value.images.length === 0 && (
          <p className="text-muted text-sm">
            No photograph yet. The shop will show a botanical panel marked “Photograph coming soon”.
          </p>
        )}
        <ol className="space-y-3">
          {value.images.map((im, index) => {
            const locked = illustrativeFiles.has(im.url);
            return (
              <li
                key={im.key}
                className="border-border bg-ivory/60 flex flex-col gap-3 rounded-md border p-3 sm:flex-row"
              >
                <div className="bg-ivory-deep relative aspect-[4/5] w-24 shrink-0 overflow-hidden rounded-sm">
                  <Image src={im.url} alt="" fill sizes="96px" className="object-cover" />
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <p className="text-muted text-xs break-all">
                    {index === 0 ? "Main picture · " : `Picture ${index + 1} · `}
                    {im.url}
                  </p>
                  <Field
                    label="Description for screen readers"
                    htmlFor={`im-alt-${im.key}`}
                    hint="Say what is in the picture, for example the flowers, colours and wrap."
                  >
                    <Input
                      id={`im-alt-${im.key}`}
                      required
                      minLength={5}
                      maxLength={240}
                      value={im.alt}
                      onChange={(e) => patchImage(im.key, { alt: e.target.value })}
                    />
                  </Field>
                  <Checkbox
                    id={`im-ill-${im.key}`}
                    label="Illustrative image"
                    description={
                      locked
                        ? "This file is recorded as an illustration, so it is always labelled as one."
                        : "Tick if this is not a photograph of the shop’s own arrangement. It will be labelled in the shop."
                    }
                    checked={locked || im.isIllustrative}
                    disabled={locked}
                    onChange={(e) => patchImage(im.key, { isIllustrative: e.target.checked })}
                  />
                </div>
                <div className="flex gap-1.5 sm:flex-col">
                  <IconButton
                    label="Move photograph earlier"
                    disabled={index === 0}
                    onClick={() => patch({ images: move(value.images, index, -1) })}
                  >
                    <ArrowUp className="size-4" aria-hidden />
                  </IconButton>
                  <IconButton
                    label="Move photograph later"
                    disabled={index === value.images.length - 1}
                    onClick={() => patch({ images: move(value.images, index, 1) })}
                  >
                    <ArrowDown className="size-4" aria-hidden />
                  </IconButton>
                  <IconButton
                    label="Remove photograph"
                    onClick={() => patch({ images: value.images.filter((x) => x.key !== im.key) })}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </IconButton>
                </div>
              </li>
            );
          })}
        </ol>
        <div className="flex flex-wrap items-end gap-2">
          <Field
            label="Add a prepared photograph"
            htmlFor="p-image-pick"
            className="min-w-0 flex-1 basis-56"
          >
            <Select
              id="p-image-pick"
              value={pickedImage}
              onChange={(e) => setPickedImage(e.target.value)}
              disabled={unusedFiles.length === 0}
            >
              <option value="">
                {unusedFiles.length ? "Choose a file…" : "Every prepared photograph is in use"}
              </option>
              {unusedFiles.map((f) => (
                <option key={f.url} value={f.url}>
                  {f.url.replace("/images/products/", "")}
                  {f.illustrative ? " (illustrative)" : ""}
                </option>
              ))}
            </Select>
          </Field>
          <Button
            type="button"
            variant="outline"
            size="md"
            disabled={!pickedImage || value.images.length >= 12}
            onClick={() => {
              patch({
                images: [
                  ...value.images,
                  {
                    key: nextKey("im"),
                    url: pickedImage,
                    alt: value.name ? `${value.name} bouquet` : "",
                    isIllustrative: illustrativeFiles.has(pickedImage),
                  },
                ],
              });
              setPickedImage("");
            }}
          >
            <Plus className="size-4" aria-hidden />
            Add
          </Button>
        </div>
        <Checkbox
          id="p-illustrative"
          label="Illustrative product"
          description={
            allImagesIllustrative
              ? "Always on while the product has no real photograph. Customers see it labelled as illustrative."
              : "Tick if the pictures or details are not yet verified against real stock. Customers see it labelled as illustrative."
          }
          checked={allImagesIllustrative || value.isIllustrative}
          disabled={allImagesIllustrative}
          onChange={(e) => patch({ isIllustrative: e.target.checked })}
        />
      </Section>

      <Section title="Personalisation and payment">
        <Checkbox
          id="p-personalisable"
          label="Customers can personalise this product"
          description="Lets customers choose wrapping, ribbon and add a note."
          checked={value.personalisable}
          onChange={(e) => patch({ personalisable: e.target.checked })}
        />
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Default wrapping" htmlFor="p-wrap" optional>
            <Select
              id="p-wrap"
              value={value.defaultWrap}
              onChange={(e) => patch({ defaultWrap: e.target.value })}
            >
              <option value="">No default</option>
              {options.wraps.map((w) => (
                <option key={w.slug} value={w.slug}>
                  {w.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Default ribbon" htmlFor="p-ribbon" optional>
            <Select
              id="p-ribbon"
              value={value.defaultRibbon}
              onChange={(e) => patch({ defaultRibbon: e.target.value })}
            >
              <option value="">No default</option>
              {options.ribbons.map((r) => (
                <option key={r.slug} value={r.slug}>
                  {r.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Minimum initial payment (%)"
            htmlFor="p-deposit"
            optional
            hint={`Leave blank to follow the category and shop policy (currently ${options.defaultDepositPercent}%). The highest rule that applies always wins, so a figure here can raise the minimum for this product but never lower it. Applies to new orders only.`}
          >
            <Input
              id="p-deposit"
              type="number"
              inputMode="numeric"
              min={1}
              max={100}
              value={value.depositPercent}
              onChange={(e) => patch({ depositPercent: e.target.value })}
            />
          </Field>
        </div>
      </Section>
    </>
  );
}
