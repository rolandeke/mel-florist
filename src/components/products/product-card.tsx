import Link from "next/link";
import { IllustrativeTag } from "@/components/ui/badge";
import { Photo } from "@/components/ui/photo";
import type { ProductView } from "@/features/catalogue/types";
import { formatMoney } from "@/lib/money";
import { FavouriteButton } from "./favourite-button";
import { QuickView } from "./quick-view";

/** Catalogue card: photograph, italic serif name, hairline divider, price. Deliberately quiet. */
export function ProductCard({
  product,
  priority,
  sizes,
}: {
  product: ProductView;
  priority?: boolean;
  sizes?: string;
}) {
  const image = product.images[0];
  const multi = product.variants.length > 1;
  return (
    <article className="group border-border bg-surface hover:shadow-soft relative flex flex-col overflow-hidden rounded-md border transition-shadow duration-300">
      <div className="relative">
        <Link href={`/shop/${product.slug}`} tabIndex={-1} aria-hidden className="block">
          <Photo
            src={image?.url}
            alt=""
            priority={priority}
            sizes={sizes}
            imgClassName="transition-transform duration-700 ease-out group-hover:scale-[1.03]"
          />
        </Link>
        <FavouriteButton
          slug={product.slug}
          name={product.name}
          className="absolute top-3 right-3"
        />
        <div className="absolute top-3 left-3 flex flex-col items-start gap-1.5">
          {!product.available && (
            <span className="bg-charcoal/85 rounded-sm px-2 py-0.5 text-xs font-medium text-white">
              Currently unavailable
            </span>
          )}
          {(product.isIllustrative || image?.illustrative) && image && (
            <IllustrativeTag>Illustrative image</IllustrativeTag>
          )}
        </div>
        <div className="pointer-events-none absolute inset-x-3 bottom-3 hidden opacity-0 transition-opacity duration-200 group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100 lg:block">
          <QuickView product={product} />
        </div>
      </div>
      <div className="flex flex-1 items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
        <h3 className="font-display min-w-0 text-[1.35rem] leading-tight font-medium italic sm:text-2xl">
          <Link
            href={`/shop/${product.slug}`}
            className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-[var(--focus-ring)] lg:after:hidden"
          >
            {product.name}
          </Link>
        </h3>
        <p className="border-border-strong shrink-0 border-l pl-3 text-[0.95rem] font-medium tabular-nums sm:pl-4 sm:text-base">
          {multi && <span className="sr-only">from </span>}
          {formatMoney(product.basePrice)}
        </p>
      </div>
    </article>
  );
}
