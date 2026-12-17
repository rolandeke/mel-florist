import { ChevronDown } from "lucide-react";

/** Native disclosure: keyboard and screen-reader support for free, no JavaScript. */
export function Disclosure({
  title,
  children,
  open,
}: {
  title: string;
  children: React.ReactNode;
  open?: boolean;
}) {
  return (
    <details className="group border-border border-b" open={open}>
      <summary className="font-display text-wine flex min-h-14 list-none items-center justify-between gap-4 py-3 text-xl [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown
          className="size-5 shrink-0 transition-transform duration-200 group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <div className="text-foreground/85 pb-5 [&_li]:mt-1.5 [&_p+p]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
        {children}
      </div>
    </details>
  );
}
