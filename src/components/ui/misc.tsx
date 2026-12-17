import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { formatMoney, type Money } from "@/lib/money";

export function Price({
  amount,
  from,
  className,
}: {
  amount: Money;
  from?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("tabular-nums", className)}>
      {from && <span className="text-muted mr-1 text-[0.8em] font-normal">from</span>}
      {formatMoney(amount)}
    </span>
  );
}

export function ArrowLink({
  href,
  children,
  className,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Link href={href} className={cn("link-underline group", className)}>
      {children}
      <ArrowRight
        className="size-4 transition-transform duration-200 group-hover:translate-x-1"
        aria-hidden
      />
    </Link>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  action,
  className,
  as: Tag = "h2",
}: {
  eyebrow?: string;
  title: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  as?: "h1" | "h2";
}) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-x-8 gap-y-3", className)}>
      <div>
        {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
        <Tag className="text-section">{title}</Tag>
      </div>
      {action}
    </div>
  );
}

export function Notice({
  tone = "info",
  title,
  children,
  className,
}: {
  tone?: "info" | "success" | "warning" | "error";
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const tones = {
    info: "border-blush bg-blush-soft text-wine",
    success: "border-success/30 bg-success-surface text-success",
    warning: "border-warning/30 bg-warning-surface text-warning",
    error: "border-error/30 bg-error-surface text-error",
  };
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("rounded-md border px-4 py-3 text-[0.95rem]", tones[tone], className)}
    >
      {title && <p className="mb-0.5 font-semibold">{title}</p>}
      <div className="text-foreground/90">{children}</div>
    </div>
  );
}

export function Steps({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="flex items-center gap-2 sm:gap-3" aria-label="Progress">
      {steps.map((label, i) => {
        const state = i < current ? "done" : i === current ? "current" : "upcoming";
        return (
          <li
            key={label}
            className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3"
            aria-current={state === "current" ? "step" : undefined}
          >
            <span
              className={cn(
                "flex size-8 shrink-0 items-center justify-center rounded-full border text-sm font-medium",
                state === "done" && "border-primary bg-primary text-primary-foreground",
                state === "current" && "border-primary bg-blush text-wine",
                state === "upcoming" && "border-border-strong text-muted",
              )}
            >
              {state === "done" ? <Check className="size-4" aria-hidden /> : i + 1}
            </span>
            <span
              className={cn(
                "text-sm",
                state === "upcoming" ? "text-muted" : "text-wine font-medium",
                // On narrow screens only the current step is named, and never clipped.
                state === "current" ? "shrink-0 whitespace-nowrap" : "hidden truncate sm:inline",
              )}
            >
              {label}
            </span>
            {i < steps.length - 1 && (
              <span className="bg-border-strong h-px min-w-3 flex-1" aria-hidden />
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
      <h2 className="text-title">{title}</h2>
      {children && <p className="text-muted">{children}</p>}
      {action}
    </div>
  );
}
