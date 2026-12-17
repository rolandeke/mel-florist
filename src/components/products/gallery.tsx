"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { IllustrativeTag } from "@/components/ui/badge";
import { Photo } from "@/components/ui/photo";
import type { ImageView } from "@/features/catalogue/types";
import { cn } from "@/lib/utils/cn";

/** Swipeable on touch (native scroll-snap), thumbnail-driven on desktop. No autoplay. */
export function Gallery({ images, name }: { images: ImageView[]; name: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  if (!images.length) {
    return (
      <Photo
        src={null}
        alt={`${name} — photograph coming soon`}
        className="rounded-md"
        placeholderLabel="Photograph coming soon"
      />
    );
  }
  const go = (i: number) => {
    const el = track.current;
    if (!el) return;
    el.scrollTo({
      left: el.clientWidth * i,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  };
  return (
    <div className="lg:flex lg:flex-row-reverse lg:gap-4">
      <div className="relative min-w-0 flex-1">
        <div
          ref={track}
          tabIndex={images.length > 1 ? 0 : undefined}
          role={images.length > 1 ? "group" : undefined}
          aria-label={images.length > 1 ? `${name} photographs` : undefined}
          onScroll={(e) =>
            setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))
          }
          className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto rounded-md"
        >
          {images.map((img, i) => (
            <div
              key={img.url}
              className="bg-ivory-deep relative aspect-[4/5] w-full shrink-0 snap-center"
            >
              <Image
                src={img.url}
                alt={img.alt}
                fill
                priority={i === 0}
                sizes="(min-width: 1024px) 46vw, 100vw"
                className="object-cover"
              />
              {img.illustrative && (
                <IllustrativeTag className="absolute bottom-3 left-3">
                  Illustrative image
                </IllustrativeTag>
              )}
            </div>
          ))}
        </div>
        {images.length > 1 && (
          <div className="mt-3 flex justify-center gap-2 lg:hidden">
            {images.map((img, i) => (
              <button
                key={img.url}
                type="button"
                onClick={() => go(i)}
                aria-label={`Show photograph ${i + 1} of ${images.length}`}
                aria-current={i === index}
                className="flex size-11 items-center justify-center"
              >
                <span
                  className={cn(
                    "size-2 rounded-full transition-colors",
                    i === index ? "bg-primary" : "bg-border-strong",
                  )}
                />
              </button>
            ))}
          </div>
        )}
      </div>
      {images.length > 1 && (
        <ul className="hidden w-20 shrink-0 flex-col gap-3 lg:flex">
          {images.map((img, i) => (
            <li key={img.url}>
              <button
                type="button"
                onClick={() => go(i)}
                aria-label={`Show photograph ${i + 1} of ${images.length}`}
                aria-current={i === index}
                className={cn(
                  "relative block aspect-[4/5] w-full overflow-hidden rounded-sm border",
                  i === index ? "border-primary ring-primary ring-1" : "border-border",
                )}
              >
                <Image src={img.url} alt="" fill sizes="80px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
