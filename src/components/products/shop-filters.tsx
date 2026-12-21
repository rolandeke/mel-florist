"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { SORTS, type ShopFilters as Filters } from "@/features/catalogue/filter";
import { COLOUR_SWATCHES } from "@/features/catalogue/types";
import { cn } from "@/lib/utils/cn";

interface Props {
  filters: Filters;
  activeCount: number;
  resultCount: number;
  occasions: { slug: string; name: string }[];
  flowers: { slug: string; name: string }[];
  colours: string[];
  sizes: string[];
  /** Occasion pages lock the occasion filter. */
  lockOccasion?: boolean;
}

const PRICE_BANDS = [
  { label: "Up to NLe 1,000", min: null, max: 1000 },
  { label: "NLe 1,000 – 2,000", min: 1000, max: 2000 },
  { label: "NLe 2,000 – 3,500", min: 2000, max: 3500 },
  { label: "NLe 3,500 and above", min: 3500, max: null },
] as const;

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="border-border border-t py-5 first:border-t-0 first:pt-0">
      <legend className="font-display text-wine float-left mb-3 w-full text-xl">{title}</legend>
      <div className="clear-both">{children}</div>
    </fieldset>
  );
}

function Check({
  label,
  checked,
  onToggle,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[0.95rem]">
      <input
        type="checkbox"
        className="size-5 rounded-sm accent-[var(--burgundy)]"
        checked={checked}
        onChange={onToggle}
      />
      {label}
    </label>
  );
}

export function ShopFilters({
  filters,
  activeCount,
  resultCount,
  occasions,
  flowers,
  colours,
  sizes,
  lockOccasion,
}: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);

  const push = (mutate: (p: URLSearchParams) => void) => {
    const next = new URLSearchParams(params.toString());
    mutate(next);
    start(() => router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false }));
  };
  const toggleList = (key: string, value: string) =>
    push((p) => {
      const current = (p.get(key) ?? "").split(",").filter(Boolean);
      const next = current.includes(value)
        ? current.filter((v) => v !== value)
        : [...current, value];
      if (next.length) p.set(key, next.join(","));
      else p.delete(key);
    });
  const clearAll = () =>
    push((p) =>
      ["occasion", "colour", "flower", "size", "min", "max", "stock", "q"].forEach((k) =>
        lockOccasion && k === "occasion" ? null : p.delete(k),
      ),
    );

  const panel = (
    <div aria-busy={pending}>
      {filters.q && (
        <p className="bg-blush-soft mb-4 rounded-md px-3 py-2 text-sm">
          Searching for “{filters.q}” ·{" "}
          <button
            type="button"
            className="text-primary underline underline-offset-4"
            onClick={() => push((p) => p.delete("q"))}
          >
            clear
          </button>
        </p>
      )}
      {!lockOccasion && (
        <Group title="Occasion">
          {occasions.map((o) => (
            <Check
              key={o.slug}
              label={o.name}
              checked={filters.occasions.includes(o.slug)}
              onToggle={() => toggleList("occasion", o.slug)}
            />
          ))}
        </Group>
      )}
      <Group title="Price">
        {PRICE_BANDS.map((b) => {
          const checked = filters.min === b.min && filters.max === b.max;
          return (
            <label
              key={b.label}
              className="flex min-h-11 cursor-pointer items-center gap-3 text-[0.95rem]"
            >
              <input
                type="radio"
                name="price"
                className="size-5 accent-[var(--burgundy)]"
                checked={checked}
                onChange={() =>
                  push((p) => {
                    if (b.min) p.set("min", String(b.min));
                    else p.delete("min");
                    if (b.max) p.set("max", String(b.max));
                    else p.delete("max");
                  })
                }
              />
              {b.label}
            </label>
          );
        })}
        {(filters.min || filters.max) && (
          <button
            type="button"
            className="text-primary mt-1 min-h-11 text-sm underline underline-offset-4"
            onClick={() => push((p) => (p.delete("min"), p.delete("max")))}
          >
            Any price
          </button>
        )}
      </Group>
      <Group title="Colour">
        <div className="flex flex-wrap gap-2.5">
          {colours.map((c) => {
            const sw = COLOUR_SWATCHES[c];
            if (!sw) return null;
            const on = filters.colours.includes(c);
            return (
              <button
                key={c}
                type="button"
                aria-pressed={on}
                onClick={() => toggleList("colour", c)}
                className={cn(
                  "flex min-h-11 items-center gap-2 rounded-full border py-1 pr-3.5 pl-1.5 text-sm",
                  on ? "border-primary bg-blush-soft text-wine" : "border-border-strong",
                )}
              >
                <span
                  className="size-7 rounded-full border border-black/10"
                  style={{ background: sw.hex }}
                  aria-hidden
                />
                {sw.name}
              </button>
            );
          })}
        </div>
      </Group>
      <Group title="Flower type">
        {flowers.map((f) => (
          <Check
            key={f.slug}
            label={f.name}
            checked={filters.flowers.includes(f.slug)}
            onToggle={() => toggleList("flower", f.slug)}
          />
        ))}
      </Group>
      <Group title="Size">
        {sizes.map((s) => (
          <Check
            key={s}
            label={s}
            checked={filters.sizes.includes(s.toLowerCase())}
            onToggle={() => toggleList("size", s.toLowerCase())}
          />
        ))}
      </Group>
      <Group title="Availability">
        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-[0.95rem]">
          Available now only
          <input
            type="checkbox"
            role="switch"
            className="peer sr-only"
            checked={filters.inStock}
            onChange={() =>
              push((p) => (filters.inStock ? p.delete("stock") : p.set("stock", "1")))
            }
          />
          <span
            className="bg-border-strong peer-checked:bg-primary relative h-7 w-12 rounded-full transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--focus-ring)] after:absolute after:top-1 after:left-1 after:size-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5"
            aria-hidden
          />
        </label>
      </Group>
      {activeCount > 0 && (
        <button
          type="button"
          onClick={clearAll}
          className="text-primary min-h-11 underline underline-offset-4"
        >
          Clear all filters
        </button>
      )}
    </div>
  );

  return (
    <>
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-3 lg:col-start-2 lg:justify-end">
        <Button variant="outline" size="sm" className="lg:hidden" onClick={() => setOpen(true)}>
          <SlidersHorizontal className="size-4" aria-hidden /> Filter
          {activeCount ? ` (${activeCount})` : ""}
        </Button>
        <div className="flex items-center gap-3">
          <label htmlFor="sort" className="hidden text-sm sm:block">
            Sort by
          </label>
          <Select
            id="sort"
            aria-label="Sort by"
            className="min-h-11 w-auto min-w-44 py-2 text-[0.95rem]"
            value={filters.sort}
            onChange={(e) =>
              push((p) =>
                e.target.value === "featured" ? p.delete("sort") : p.set("sort", e.target.value),
              )
            }
          >
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* Desktop sidebar is rendered by the page through this slot */}
      <aside
        aria-label="Filters"
        className="hidden lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:block"
      >
        <h2 className="font-display mb-5 text-3xl">Filter</h2>
        {panel}
      </aside>

      <Sheet
        open={open}
        onOpenChange={setOpen}
        title="Filter"
        side="bottom"
        footer={
          <Button block onClick={() => setOpen(false)}>
            Show {resultCount} {resultCount === 1 ? "bouquet" : "bouquets"}
          </Button>
        }
      >
        {panel}
      </Sheet>
    </>
  );
}
