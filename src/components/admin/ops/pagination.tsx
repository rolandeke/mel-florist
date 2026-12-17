import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { withParams } from "./format";

export function Pagination({
  base,
  params,
  page,
  total,
  pageSize,
}: {
  base: string;
  params: Record<string, string | number | undefined>;
  page: number;
  total: number;
  pageSize: number;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total === 0) return null;
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);
  return (
    <nav
      aria-label="Pagination"
      className="border-border flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3"
    >
      <p className="text-muted text-sm">
        {first > total ? `No results on page ${page}` : `Showing ${first}–${last} of ${total}`}
      </p>
      <div className="flex gap-2">
        {page > 1 && (
          <Link
            href={withParams(base, params, { page: page - 1 })}
            className={buttonClasses({ variant: "outline", size: "sm" })}
          >
            Previous
          </Link>
        )}
        {page < pages && (
          <Link
            href={withParams(base, params, { page: page + 1 })}
            className={buttonClasses({ variant: "outline", size: "sm" })}
          >
            Next
          </Link>
        )}
      </div>
    </nav>
  );
}
