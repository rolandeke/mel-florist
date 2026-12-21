import type { Money } from "@/lib/money";

export interface ImageView {
  url: string;
  alt: string;
  illustrative: boolean;
}

export interface VariantView {
  id: string;
  name: string;
  price: Money;
  stems: number | null;
  description: string;
  available: boolean;
  extraLeadHours: number;
  /** Enough tracked stock to make one right now. */
  inStock: boolean;
}

export interface ProductView {
  id: string;
  slug: string;
  sku: string;
  name: string;
  shortDescription: string;
  description: string;
  category: { slug: string; name: string } | null;
  basePrice: Money;
  maxPrice: Money;
  colours: string[];
  styles: string[];
  recipients: string[];
  images: ImageView[];
  variants: VariantView[];
  occasions: string[];
  flowers: string[];
  defaultWrap: string | null;
  defaultRibbon: string | null;
  personalisable: boolean;
  leadTimeHours: number;
  /** Published, switched on and at least one size can be made. */
  available: boolean;
  featured: boolean;
  popularity: number;
  /** True when no real photograph exists for this product yet. */
  isIllustrative: boolean;
  createdAt: string;
}

export interface OccasionView {
  slug: string;
  name: string;
  description: string;
  image: string;
  isIllustrative: boolean;
}

export interface WrapView {
  slug: string;
  name: string;
  hex: string;
  accentHex: string | null;
  priceDelta: Money;
  available: boolean;
}

export interface RibbonView {
  slug: string;
  name: string;
  hex: string;
}

export interface ExtraView {
  id: string;
  slug: string;
  name: string;
  description: string;
  image: string;
  isIllustrative: boolean;
  price: Money;
  maxQuantity: number;
  kind: "gift" | "card" | "service";
  available: boolean;
  featured: boolean;
}

export interface FlowerView {
  slug: string;
  name: string;
  summary: string;
  description: string;
  meanings: string[];
  suitableOccasions: string[];
  colours: string[];
  care: string[];
  image: string;
  isIllustrative: boolean;
  builderEnabled: boolean;
  builderVariants: { slug: string; name: string; hex: string; available: boolean }[];
  pricePerStem: Money;
  stemPriceTiers: { stems: number; price: Money }[];
  maxStems: number;
}

export const COLOUR_SWATCHES: Record<string, { name: string; hex: string }> = {
  red: { name: "Red", hex: "#8E1127" },
  pink: { name: "Pink", hex: "#EC9DB1" },
  white: { name: "White", hex: "#FBF8F1" },
  ivory: { name: "Ivory", hex: "#F1E6CD" },
  lavender: { name: "Lavender", hex: "#B79AC8" },
  yellow: { name: "Yellow", hex: "#F0CF6B" },
  mixed: { name: "Mixed", hex: "conic-gradient(#8E1127, #EC9DB1, #F0CF6B, #B79AC8, #8E1127)" },
};
