import Link from "next/link";
import { cn } from "@/lib/utils/cn";

export function PageHeader({
  title,
  description,
  actions,
  back,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {back && (
          <Link
            href={back.href}
            className="text-primary mb-1 inline-flex min-h-9 items-center text-sm underline underline-offset-4"
          >
            ← {back.label}
          </Link>
        )}
        <h1 className="display-italic text-4xl leading-tight sm:text-[2.75rem]">{title}</h1>
        {description && <p className="text-muted mt-1 max-w-2xl">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({
  title,
  action,
  children,
  className,
  padded = true,
}: {
  title?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return (
    <section className={cn("border-border bg-surface min-w-0 rounded-lg border", className)}>
      {(title || action) && (
        <div className="border-border flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b px-5 py-3.5">
          {title && <h2 className="font-display text-2xl italic">{title}</h2>}
          {action}
        </div>
      )}
      <div className={padded ? "p-5" : undefined}>{children}</div>
    </section>
  );
}

export function Stat({
  label,
  value,
  hint,
  href,
  tone = "neutral",
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  href?: string;
  tone?: "neutral" | "attention";
}) {
  const body = (
    <>
      <p className="text-muted text-sm">{label}</p>
      <p className="font-display text-wine mt-1 text-4xl leading-none tabular-nums">{value}</p>
      {hint && <p className="text-muted mt-2 text-xs">{hint}</p>}
    </>
  );
  const cls = cn(
    "block rounded-lg border bg-surface p-4 sm:p-5",
    tone === "attention" ? "border-accent" : "border-border",
    href && "transition-shadow hover:shadow-soft",
  );
  return href ? (
    <Link href={href} className={cls}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => React.ReactNode;
  /** Hide the column label in the stacked mobile card (e.g. for the primary cell). */
  primary?: boolean;
  align?: "right";
}

/** A table on wide screens; a stack of labelled cards on small ones. */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  empty,
  caption,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  empty: string;
  caption: string;
}) {
  if (!rows.length) return <p className="text-muted px-5 py-10 text-center">{empty}</p>;
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-[0.93rem]">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-border bg-blush-soft/60 text-muted border-b text-xs tracking-wide uppercase">
              {columns.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  className={cn("px-4 py-2.5 font-medium", c.align === "right" && "text-right")}
                >
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={rowKey(row)}
                className="border-border hover:bg-blush-soft/30 border-b last:border-0"
              >
                {columns.map((c) => (
                  <td
                    key={c.key}
                    className={cn(
                      "px-4 py-3 align-middle",
                      c.align === "right" && "text-right tabular-nums",
                    )}
                  >
                    {c.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="divide-border divide-y md:hidden" aria-label={caption}>
        {rows.map((row) => (
          <li key={rowKey(row)} className="space-y-1.5 px-4 py-4">
            {columns.map((c) =>
              c.primary ? (
                <div key={c.key} className="font-medium">
                  {c.cell(row)}
                </div>
              ) : (
                <div key={c.key} className="flex items-start justify-between gap-4 text-sm">
                  <span className="text-muted shrink-0">{c.header}</span>
                  <span className="text-right">{c.cell(row)}</span>
                </div>
              ),
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
