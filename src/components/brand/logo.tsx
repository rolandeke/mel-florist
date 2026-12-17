import { cn } from "@/lib/utils/cn";
import { RoseMark } from "./rose-mark";

type LogoVariant = "desktop" | "mobile" | "footer" | "mono" | "admin";

interface LogoProps {
  variant?: LogoVariant;
  className?: string;
  /** Show the "FREETOWN" locator beside the wordmark (desktop only). */
  withLocator?: boolean;
}

/**
 * Provisional wordmark: line-art rose + serif italic "Mels’ Florist" with
 * spaced "ENTERPRISE". Text is real text (not paths) so it stays crisp and
 * replaceable. See docs/design/design-system.md → Branding.
 */
export function Logo({ variant = "desktop", className, withLocator = false }: LogoProps) {
  const light = variant === "footer";
  const stacked = variant === "admin";
  const small = variant === "mobile";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2.5 select-none",
        stacked && "flex-col gap-1 text-center",
        light ? "text-ivory" : variant === "mono" ? "text-foreground" : "text-primary",
        className,
      )}
    >
      <RoseMark
        className={cn(small ? "h-9 w-8" : stacked ? "h-12 w-11" : "h-11 w-10", "shrink-0")}
      />
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "font-display font-medium tracking-tight whitespace-nowrap italic",
            small ? "text-[1.45rem]" : "text-[1.8rem]",
          )}
        >
          Mels’ Florist
        </span>
        <span
          className={cn(
            "mt-1 font-sans font-medium uppercase",
            small ? "text-[0.52rem] tracking-[0.42em]" : "text-[0.6rem] tracking-[0.46em]",
            stacked ? "pl-[0.46em]" : "pl-[0.2em]",
          )}
        >
          Enterprise
        </span>
      </span>
      {withLocator && (
        <span
          className={cn(
            "ml-3 hidden border-l pl-5 font-sans text-[0.62rem] font-medium tracking-[0.4em] uppercase xl:inline",
            light ? "border-ivory/40" : "border-primary/40",
          )}
        >
          Freetown
        </span>
      )}
    </span>
  );
}
