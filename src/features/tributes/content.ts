/**
 * Funeral and memorial pieces made to order. They have no fixed price: each is quoted from the
 * custom-order form, then the usual minimum payment secures it. Photographs are the owner's own.
 */
export interface Tribute {
  slug: string;
  name: string;
  description: string;
  flowers: string;
  images: { url: string; alt: string }[];
}

export const TRIBUTES: Tribute[] = [
  {
    slug: "white-casket-spray",
    name: "White casket spray",
    description:
      "A long, low spray of white flowers and fern to rest on a casket, made to the size you need.",
    flowers: "White roses, lilies, chrysanthemums, peace lilies and baby’s breath, with fern.",
    images: [
      {
        url: "/images/tributes/casket-spray-1.webp",
        alt: "White casket spray seen from above: white roses, lilies, chrysanthemums and baby’s breath on fern",
      },
      {
        url: "/images/tributes/casket-spray-2.webp",
        alt: "The white casket spray seen from the side, on a marble floor",
      },
    ],
  },
];

export function findTribute(slug: string | undefined): Tribute | undefined {
  return slug ? TRIBUTES.find((t) => t.slug === slug) : undefined;
}
