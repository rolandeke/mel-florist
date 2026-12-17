import Link from "next/link";
import { cn } from "@/lib/utils/cn";

export interface Crumb {
  href: string;
  label: string;
}

/** Editorial page opening: breadcrumb, eyebrow, the page's single h1, a gold hairline and a lede. */
export function PageIntro({
  eyebrow,
  title,
  lede,
  crumbs,
  current,
  className,
  children,
}: {
  eyebrow: string;
  title: React.ReactNode;
  lede?: React.ReactNode;
  crumbs?: Crumb[];
  /** Label of the current page, shown last in the breadcrumb. */
  current?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <header className={cn("container-page pt-8 pb-10 lg:pt-14 lg:pb-14", className)}>
      {crumbs && crumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className="text-muted mb-6 text-sm">
          <ol className="flex flex-wrap items-center gap-x-2">
            {crumbs.map((c) => (
              <li key={c.href} className="flex items-center gap-x-2">
                <Link
                  href={c.href}
                  className="hover:text-primary inline-flex min-h-11 items-center underline underline-offset-4"
                >
                  {c.label}
                </Link>
                <span aria-hidden>/</span>
              </li>
            ))}
            {current && (
              <li aria-current="page" className="text-foreground">
                {current}
              </li>
            )}
          </ol>
        </nav>
      )}
      <p className="eyebrow mb-4">{eyebrow}</p>
      <h1 className="text-section max-w-[18ch] sm:max-w-[22ch]">{title}</h1>
      <span className="bg-accent mt-6 block h-px w-16" aria-hidden />
      {lede && <p className="text-foreground/85 mt-6 max-w-[58ch] text-lg">{lede}</p>}
      {children}
    </header>
  );
}
