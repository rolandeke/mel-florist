"use client";

import { Heart } from "lucide-react";
import { useFavourites, useHydrated } from "@/features/cart/store";
import { cn } from "@/lib/utils/cn";

export function FavouriteButton({
  slug,
  name,
  className,
}: {
  slug: string;
  name: string;
  className?: string;
}) {
  const hydrated = useHydrated();
  const active = useFavourites((s) => s.slugs.includes(slug)) && hydrated;
  const toggle = useFavourites((s) => s.toggle);
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={active ? `Remove ${name} from favourites` : `Save ${name} to favourites`}
      onClick={(e) => {
        e.preventDefault();
        toggle(slug);
      }}
      className={cn(
        "text-wine flex size-11 items-center justify-center rounded-full bg-white/92 shadow-[0_1px_4px_rgb(76_16_32/0.18)] transition-transform hover:scale-105 active:scale-95",
        className,
      )}
    >
      <Heart
        className={cn("size-5 transition-colors", active && "fill-primary text-primary")}
        aria-hidden
      />
    </button>
  );
}
