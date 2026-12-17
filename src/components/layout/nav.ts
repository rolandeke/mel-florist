export const whatsappLink = (number: string, text?: string): string =>
  `https://wa.me/${number.replace(/\D/g, "")}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

export const SHOP_LINKS = [
  { href: "/shop", label: "All bouquets", note: "The full collection" },
  { href: "/shop?sort=popular", label: "Most loved", note: "Customer favourites" },
  { href: "/shop?size=petite", label: "Petite posies", note: "Small, thoughtful gestures" },
  { href: "/shop?flower=lilies", label: "Roses & lilies", note: "Generous mixed bouquets" },
  { href: "/help-me-choose", label: "Help me choose", note: "Five quick questions" },
  { href: "/custom-order", label: "Florist’s choice", note: "Request something bespoke" },
] as const;
