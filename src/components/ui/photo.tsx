import Image from "next/image";
import { cn } from "@/lib/utils/cn";
import { RoseMark } from "@/components/brand/rose-mark";

interface PhotoProps {
  src: string | null | undefined;
  alt: string;
  /** Tailwind aspect class, e.g. "aspect-[4/5]". */
  ratio?: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
  imgClassName?: string;
  /** Short caption inside the placeholder panel. */
  placeholderLabel?: string;
}

/**
 * Local image with a designed fallback. When no photograph exists the panel
 * shows the line-art rose on blush — an honest placeholder rather than a stock
 * photo pretending to be the product.
 */
export function Photo({
  src,
  alt,
  ratio = "aspect-[4/5]",
  sizes = "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw",
  priority,
  className,
  imgClassName,
  placeholderLabel,
}: PhotoProps) {
  return (
    <div className={cn("bg-ivory-deep relative overflow-hidden", ratio, className)}>
      {src ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          className={cn("object-cover", imgClassName)}
        />
      ) : (
        <div
          // A decorative photo (empty alt) stays decorative when it falls back to the placeholder.
          {...(alt ? { role: "img", "aria-label": alt } : { "aria-hidden": true })}
          className="text-primary/70 absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[radial-gradient(120%_90%_at_30%_10%,#fff8f3,transparent_60%),linear-gradient(160deg,var(--blush-soft),var(--blush))]"
        >
          <RoseMark className="h-20 w-[4.5rem]" />
          <span className="px-4 text-center text-[0.68rem] font-medium tracking-[0.28em] uppercase">
            {placeholderLabel ?? "Photograph coming soon"}
          </span>
        </div>
      )}
    </div>
  );
}
