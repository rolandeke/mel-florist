/**
 * Demonstration catalogue. Names follow the brief; photographs are the
 * owner's own arrangements where one exists. All prices, delivery zones and
 * fees are ILLUSTRATIVE demonstration values — not the owner's verified prices.
 */
import { nle } from "@/lib/money";

export const CATEGORIES = [
  {
    slug: "rose-bouquets",
    name: "Rose bouquets",
    description: "Hand-tied roses for every sentiment.",
  },
  {
    slug: "mixed-bouquets",
    name: "Mixed bouquets",
    description: "Roses with lilies and seasonal blooms.",
  },
  {
    slug: "petite-posies",
    name: "Petite posies",
    description: "Small gestures, beautifully wrapped.",
  },
  {
    slug: "florists-choice",
    name: "Florist’s choice",
    description: "Designed for you with the best of the day.",
  },
] as const;

export const OCCASIONS = [
  {
    slug: "birthdays",
    name: "Birthdays",
    image: "products/blush-whisper",
    fallback: "",
    description: "Joyful bouquets to mark another year.",
  },
  {
    slug: "love-romance",
    name: "Love & Romance",
    image: "products/the-scarlet-affair",
    fallback: "",
    description: "For the one who has your heart.",
  },
  {
    slug: "anniversaries",
    name: "Anniversaries",
    image: "products/pure-affection",
    fallback: "",
    description: "Celebrate the years together.",
  },
  {
    slug: "graduation",
    name: "Graduation",
    image: "occasions/graduation",
    fallback: "products/endless-devotion-2",
    description: "Honour the hard work and the big day.",
  },
  {
    slug: "congratulations",
    name: "Congratulations",
    image: "products/the-celebration",
    fallback: "",
    description: "New jobs, new homes, new arrivals.",
  },
  {
    slug: "appreciation",
    name: "Appreciation",
    image: "products/sweet-serenity",
    fallback: "",
    description: "A graceful way to say thank you.",
  },
  {
    slug: "get-well-soon",
    name: "Get Well Soon",
    image: "occasions/get-well-soon",
    fallback: "products/lavender-dreams",
    description: "Bright wishes for a speedy recovery.",
  },
  {
    slug: "sympathy",
    name: "Sympathy",
    image: "occasions/sympathy",
    fallback: "products/forever-yours",
    description: "Gentle flowers for difficult moments.",
  },
  {
    slug: "just-because",
    name: "Just Because",
    image: "products/a-gentle-thought",
    fallback: "",
    description: "No reason needed.",
  },
  {
    slug: "apologies",
    name: "Apologies",
    image: "occasions/apologies",
    fallback: "products/endless-devotion-1",
    description: "When sorry needs a little help.",
  },
] as const;

export const INVENTORY = [
  {
    sku: "ROSE-RED",
    name: "Red roses",
    kind: "flower",
    unit: "stems",
    onHand: 30,
    committed: 18,
    low: 20,
  },
  {
    sku: "ROSE-IVORY",
    name: "Ivory roses",
    kind: "flower",
    unit: "stems",
    onHand: 64,
    committed: 9,
    low: 20,
  },
  {
    sku: "ROSE-PINK",
    name: "Pink roses",
    kind: "flower",
    unit: "stems",
    onHand: 72,
    committed: 6,
    low: 20,
  },
  {
    sku: "ROSE-LAV",
    name: "Lavender roses",
    kind: "flower",
    unit: "stems",
    onHand: 28,
    committed: 0,
    low: 10,
  },
  {
    sku: "ROSE-YEL",
    name: "Yellow roses",
    kind: "flower",
    unit: "stems",
    onHand: 24,
    committed: 0,
    low: 10,
  },
  {
    sku: "LILY-WHT",
    name: "White lilies",
    kind: "flower",
    unit: "stems",
    onHand: 26,
    committed: 3,
    low: 8,
  },
  {
    sku: "GYP",
    name: "Baby’s breath",
    kind: "flower",
    unit: "bunches",
    onHand: 34,
    committed: 5,
    low: 8,
  },
  {
    sku: "WRAP-IVORY",
    name: "Ivory wrap",
    kind: "wrap",
    unit: "sheets",
    onHand: 7,
    committed: 2,
    low: 10,
  },
  {
    sku: "WRAP-BLUSH",
    name: "Blush wrap",
    kind: "wrap",
    unit: "sheets",
    onHand: 40,
    committed: 2,
    low: 10,
  },
  {
    sku: "WRAP-BURG",
    name: "Burgundy wrap",
    kind: "wrap",
    unit: "sheets",
    onHand: 30,
    committed: 0,
    low: 10,
  },
  {
    sku: "WRAP-BLACK",
    name: "Black wrap",
    kind: "wrap",
    unit: "sheets",
    onHand: 22,
    committed: 0,
    low: 8,
  },
  {
    sku: "WRAP-GOLD",
    name: "Champagne gold wrap",
    kind: "wrap",
    unit: "sheets",
    onHand: 18,
    committed: 0,
    low: 8,
  },
  {
    sku: "RIBBON",
    name: "Satin ribbon",
    kind: "ribbon",
    unit: "metres",
    onHand: 120,
    committed: 0,
    low: 25,
    tracked: false,
  },
  {
    sku: "CHOC",
    name: "Boxed chocolates",
    kind: "extra",
    unit: "boxes",
    onHand: 14,
    committed: 1,
    low: 5,
  },
  {
    sku: "TEDDY",
    name: "Teddy bears",
    kind: "extra",
    unit: "pieces",
    onHand: 9,
    committed: 0,
    low: 3,
  },
  {
    sku: "BALLOON",
    name: "Balloons",
    kind: "extra",
    unit: "pieces",
    onHand: 40,
    committed: 0,
    low: 10,
  },
  {
    sku: "CARD",
    name: "Greeting cards",
    kind: "extra",
    unit: "pieces",
    onHand: 80,
    committed: 1,
    low: 15,
    tracked: false,
  },
] as const;

export const WRAPS = [
  {
    slug: "blush",
    name: "Blush pink",
    hex: "#F1C9CF",
    accentHex: "#E3A9B4",
    priceDelta: 0,
    inventorySku: "WRAP-BLUSH",
  },
  {
    slug: "ivory",
    name: "Ivory",
    hex: "#F6EFE2",
    accentHex: "#E3D5BE",
    priceDelta: 0,
    inventorySku: "WRAP-IVORY",
  },
  {
    slug: "burgundy",
    name: "Burgundy",
    hex: "#6E1228",
    accentHex: "#4C1020",
    priceDelta: 0,
    inventorySku: "WRAP-BURG",
  },
  {
    slug: "black",
    name: "Black",
    hex: "#231F20",
    accentHex: "#3A3436",
    priceDelta: 0,
    inventorySku: "WRAP-BLACK",
  },
  {
    slug: "champagne-gold",
    name: "Champagne gold",
    hex: "#DCC08A",
    accentHex: "#C69C52",
    priceDelta: nle(30),
    inventorySku: "WRAP-GOLD",
  },
  {
    slug: "florists-choice",
    name: "Florist’s choice",
    hex: "#F4DDE2",
    accentHex: "#C69C52",
    priceDelta: 0,
    inventorySku: null,
  },
] as const;

export const RIBBONS = [
  { slug: "burgundy", name: "Burgundy", hex: "#780F2B" },
  { slug: "white", name: "White", hex: "#FFFFFF" },
  { slug: "gold", name: "Gold", hex: "#C69C52" },
  { slug: "pink", name: "Pink", hex: "#EFA9B8" },
  { slug: "ivory", name: "Ivory", hex: "#F3E9D8" },
] as const;

export const EXTRAS = [
  {
    slug: "message-card",
    name: "Personalised message card",
    description: "Your words, handwritten-style on a cream card and tucked into the bouquet.",
    image: "extras/greeting-card",
    price: 0,
    maxQuantity: 1,
    kind: "card",
    inventorySku: "CARD",
  },
  {
    slug: "premium-card",
    name: "Premium greeting card",
    description: "A heavyweight folded card with envelope and your personal message.",
    image: "extras/greeting-card",
    price: nle(40),
    maxQuantity: 1,
    kind: "card",
    inventorySku: "CARD",
  },
  {
    slug: "chocolates",
    name: "Chocolates",
    description: "A box of assorted chocolates to sweeten the surprise.",
    image: "extras/chocolates",
    price: nle(150),
    maxQuantity: 3,
    kind: "gift",
    inventorySku: "CHOC",
  },
  {
    slug: "teddy-bear",
    name: "Teddy bear",
    description: "A soft cream bear with a burgundy bow.",
    image: "extras/teddy-bear",
    price: nle(200),
    maxQuantity: 2,
    kind: "gift",
    inventorySku: "TEDDY",
  },
  {
    slug: "balloons",
    name: "Balloons",
    description: "A trio of blush, ivory and gold balloons.",
    image: "extras/balloons",
    price: nle(100),
    maxQuantity: 3,
    kind: "gift",
    inventorySku: "BALLOON",
  },
  {
    slug: "additional-roses",
    name: "Additional roses",
    description: "Three extra stems worked into your bouquet.",
    image: "flowers/roses",
    price: nle(90),
    maxQuantity: 4,
    kind: "service",
    inventorySku: null,
  },
  {
    slug: "premium-wrapping",
    name: "Premium wrapping",
    description: "Layered two-tone wrap with a wide satin bow.",
    image: "extras/premium-wrap",
    price: nle(60),
    maxQuantity: 1,
    kind: "service",
    inventorySku: null,
  },
] as const;

/** Fictional demonstration zones and fees — unverified until the owner confirms coverage. */
export const ZONES = [
  { slug: "imatt", name: "IMATT", fee: nle(30), sameDay: true, express: true },
  { slug: "hill-station", name: "Hill Station", fee: nle(40), sameDay: true, express: true },
  { slug: "wilkinson-road", name: "Wilkinson Road", fee: nle(50), sameDay: true, express: true },
  { slug: "congo-cross", name: "Congo Cross", fee: nle(50), sameDay: true, express: false },
  { slug: "lumley", name: "Lumley", fee: nle(60), sameDay: true, express: false },
  { slug: "aberdeen", name: "Aberdeen", fee: nle(60), sameDay: true, express: false },
  { slug: "regent", name: "Regent", fee: nle(60), sameDay: true, express: false },
  {
    slug: "central-freetown",
    name: "Central Freetown",
    fee: nle(70),
    sameDay: true,
    express: false,
  },
  { slug: "juba", name: "Juba", fee: nle(70), sameDay: false, express: false },
  { slug: "goderich", name: "Goderich", fee: nle(90), sameDay: false, express: false },
] as const;

const min = (h: number, m = 0) => h * 60 + m;
export const SLOTS = [
  { label: "Morning · 9 am – 12 pm", start: min(9), end: min(12), kind: "delivery", capacity: 5 },
  {
    label: "Afternoon · 12 pm – 3 pm",
    start: min(12),
    end: min(15),
    kind: "delivery",
    capacity: 5,
  },
  {
    label: "Late afternoon · 3 pm – 6 pm",
    start: min(15),
    end: min(18),
    kind: "delivery",
    capacity: 5,
  },
  ...[10, 11, 12, 13, 14, 15, 16, 17].map((h) => ({
    label: `${h > 12 ? h - 12 : h}:00 ${h >= 12 ? "PM" : "AM"}`,
    start: min(h),
    end: min(h + 1),
    kind: "collection" as const,
    capacity: 4,
  })),
];

type Size = {
  name: string;
  price: number;
  stems: number;
  description: string;
  recipe: Record<string, number>;
  extraLead?: number;
};

export interface SeedProduct {
  slug: string;
  sku: string;
  name: string;
  category: (typeof CATEGORIES)[number]["slug"];
  short: string;
  description: string;
  images: { path: string; fallback?: string; alt: string }[];
  sizes: Size[];
  colours: string[];
  styles: string[];
  recipients: string[];
  occasions: string[];
  flowers: string[];
  defaultWrap: string;
  defaultRibbon: string;
  leadTimeHours: number;
  featured: boolean;
  popularity: number;
}

export const PRODUCTS: SeedProduct[] = [
  {
    slug: "pure-affection",
    sku: "MF-PA",
    name: "Pure Affection",
    category: "rose-bouquets",
    short: "Red and ivory roses with baby’s breath — a classic that always says the right thing.",
    description:
      "Velvety red roses sit beside creamy ivory blooms, softened with clouds of baby’s breath and framed in fine black mesh. Wrapped in white with a rose-gold edge and finished with a satin ribbon, Pure Affection is our most loved bouquet for birthdays, anniversaries and heartfelt thank-yous.",
    images: [
      {
        path: "products/pure-affection",
        alt: "Pure Affection: three red and three ivory roses with baby’s breath in white wrap with a red ribbon",
      },
    ],
    sizes: [
      {
        name: "Petite",
        price: 350,
        stems: 4,
        description: "4 roses — a sweet gesture",
        recipe: { "ROSE-RED": 2, "ROSE-IVORY": 2, GYP: 1 },
      },
      {
        name: "Classic",
        price: 550,
        stems: 6,
        description: "6 roses — as pictured",
        recipe: { "ROSE-RED": 3, "ROSE-IVORY": 3, GYP: 1 },
      },
      {
        name: "Deluxe",
        price: 800,
        stems: 12,
        description: "12 roses — full and generous",
        recipe: { "ROSE-RED": 6, "ROSE-IVORY": 6, GYP: 2 },
      },
      {
        name: "Grand",
        price: 1200,
        stems: 20,
        description: "20 roses — a statement",
        recipe: { "ROSE-RED": 10, "ROSE-IVORY": 10, GYP: 3 },
        extraLead: 3,
      },
    ],
    colours: ["red", "ivory"],
    styles: ["classic", "romantic"],
    recipients: ["partner", "mother", "friend", "family", "colleague"],
    occasions: ["birthdays", "love-romance", "anniversaries", "appreciation"],
    flowers: ["roses", "babys-breath"],
    defaultWrap: "ivory",
    defaultRibbon: "burgundy",
    leadTimeHours: 3,
    featured: true,
    popularity: 98,
  },
  {
    slug: "blush-whisper",
    sku: "MF-BW",
    name: "Blush Whisper",
    category: "rose-bouquets",
    short: "Soft pink and white roses in a cloud of blush wrap.",
    description:
      "Pink and white roses gathered with baby’s breath and wrapped in layers of soft pink paper and tulle. Light, pretty and easy to love — a bouquet for birthdays, new beginnings and anyone who deserves a gentle surprise.",
    images: [
      {
        path: "products/blush-whisper",
        alt: "Blush Whisper: pink and white roses with baby’s breath in soft pink wrap",
      },
    ],
    sizes: [
      {
        name: "Petite",
        price: 350,
        stems: 6,
        description: "6 roses — as pictured",
        recipe: { "ROSE-PINK": 3, "ROSE-IVORY": 3, GYP: 1 },
      },
      {
        name: "Classic",
        price: 550,
        stems: 10,
        description: "10 roses",
        recipe: { "ROSE-PINK": 5, "ROSE-IVORY": 5, GYP: 1 },
      },
      {
        name: "Deluxe",
        price: 750,
        stems: 16,
        description: "16 roses",
        recipe: { "ROSE-PINK": 8, "ROSE-IVORY": 8, GYP: 2 },
      },
    ],
    colours: ["pink", "white"],
    styles: ["soft", "romantic"],
    recipients: ["partner", "mother", "friend", "family", "myself"],
    occasions: ["birthdays", "just-because", "appreciation", "congratulations"],
    flowers: ["roses", "babys-breath"],
    defaultWrap: "blush",
    defaultRibbon: "ivory",
    leadTimeHours: 3,
    featured: true,
    popularity: 91,
  },
  {
    slug: "lavender-dreams",
    sku: "MF-LD",
    name: "Lavender Dreams",
    category: "rose-bouquets",
    short: "Lavender, pink and deep red roses in dusky mauve wrap.",
    description:
      "An unexpected palette of lavender and pink roses with a single deep red bloom and a white rose for light. Wrapped in mauve with an ivory satin bow, it is a thoughtful choice for someone with a style of their own.",
    images: [
      {
        path: "products/lavender-dreams",
        alt: "Lavender Dreams: lavender, pink, red and white roses with baby’s breath in mauve wrap",
      },
    ],
    sizes: [
      {
        name: "Petite",
        price: 450,
        stems: 5,
        description: "5 roses — as pictured",
        recipe: { "ROSE-LAV": 2, "ROSE-PINK": 1, "ROSE-RED": 1, "ROSE-IVORY": 1, GYP: 1 },
      },
      {
        name: "Classic",
        price: 600,
        stems: 8,
        description: "8 roses",
        recipe: { "ROSE-LAV": 4, "ROSE-PINK": 2, "ROSE-RED": 1, "ROSE-IVORY": 1, GYP: 1 },
      },
      {
        name: "Deluxe",
        price: 800,
        stems: 12,
        description: "12 roses",
        recipe: { "ROSE-LAV": 6, "ROSE-PINK": 3, "ROSE-RED": 1, "ROSE-IVORY": 2, GYP: 2 },
      },
    ],
    colours: ["lavender", "pink", "red"],
    styles: ["soft", "bold"],
    recipients: ["friend", "mother", "partner", "myself", "family"],
    occasions: ["birthdays", "just-because", "get-well-soon", "appreciation"],
    flowers: ["roses", "babys-breath"],
    defaultWrap: "blush",
    defaultRibbon: "ivory",
    leadTimeHours: 4,
    featured: true,
    popularity: 84,
  },
  {
    slug: "the-scarlet-affair",
    sku: "MF-SA",
    name: "The Scarlet Affair",
    category: "rose-bouquets",
    short: "All-red roses in bold red and gold wrap. Unmistakable.",
    description:
      "Deep red roses and baby’s breath in vivid red wrap with a gold edge and a white satin tie. When the message is love, say it without hesitation.",
    images: [
      {
        path: "products/the-scarlet-affair",
        alt: "The Scarlet Affair: red roses with baby’s breath in red wrap with a gold edge",
      },
    ],
    sizes: [
      {
        name: "Classic",
        price: 550,
        stems: 7,
        description: "7 roses — as pictured",
        recipe: { "ROSE-RED": 7, GYP: 1 },
      },
      {
        name: "Deluxe",
        price: 800,
        stems: 12,
        description: "A dozen roses",
        recipe: { "ROSE-RED": 12, GYP: 2 },
      },
      {
        name: "Grand",
        price: 1200,
        stems: 24,
        description: "Two dozen roses",
        recipe: { "ROSE-RED": 24, GYP: 3 },
        extraLead: 3,
      },
    ],
    colours: ["red"],
    styles: ["romantic", "bold"],
    recipients: ["partner"],
    occasions: ["love-romance", "anniversaries", "apologies"],
    flowers: ["roses", "babys-breath"],
    defaultWrap: "burgundy",
    defaultRibbon: "white",
    leadTimeHours: 3,
    featured: true,
    popularity: 88,
  },
  {
    slug: "sweet-serenity",
    sku: "MF-SS",
    name: "Sweet Serenity",
    category: "rose-bouquets",
    short: "Pink and white roses in crisp white wrap with a rose-gold edge.",
    description:
      "Calm, graceful and quietly elegant. Pink and white roses nestle in baby’s breath, wrapped in white with a rose-gold border and a pale pink ribbon. A lovely way to say thank you or thinking of you.",
    images: [
      {
        path: "products/sweet-serenity",
        alt: "Sweet Serenity: pink and white roses with baby’s breath in white wrap",
      },
    ],
    sizes: [
      {
        name: "Petite",
        price: 450,
        stems: 6,
        description: "6 roses — as pictured",
        recipe: { "ROSE-PINK": 3, "ROSE-IVORY": 3, GYP: 1 },
      },
      {
        name: "Classic",
        price: 600,
        stems: 10,
        description: "10 roses",
        recipe: { "ROSE-PINK": 5, "ROSE-IVORY": 5, GYP: 1 },
      },
    ],
    colours: ["pink", "white"],
    styles: ["soft", "classic", "minimal"],
    recipients: ["mother", "friend", "colleague", "family"],
    occasions: ["appreciation", "get-well-soon", "just-because", "sympathy"],
    flowers: ["roses", "babys-breath"],
    defaultWrap: "ivory",
    defaultRibbon: "pink",
    leadTimeHours: 3,
    featured: true,
    popularity: 80,
  },
  {
    slug: "the-celebration",
    sku: "MF-TC",
    name: "The Celebration",
    category: "mixed-bouquets",
    short: "A generous mix of roses and lilies for the big moments.",
    description:
      "Red, cerise, pink and white roses with white lilies and plenty of baby’s breath, wrapped in blush with a gold border. Lilies open over the following days, so the celebration keeps unfolding.",
    images: [
      {
        path: "products/the-celebration",
        alt: "The Celebration: mixed red, pink and white roses with white lilies in blush wrap with a gold border",
      },
    ],
    sizes: [
      {
        name: "Classic",
        price: 800,
        stems: 14,
        description: "As pictured",
        recipe: { "ROSE-RED": 4, "ROSE-PINK": 4, "ROSE-IVORY": 3, "LILY-WHT": 3, GYP: 2 },
      },
      {
        name: "Grand",
        price: 1200,
        stems: 22,
        description: "Fuller, with extra lilies",
        recipe: { "ROSE-RED": 6, "ROSE-PINK": 6, "ROSE-IVORY": 5, "LILY-WHT": 5, GYP: 3 },
        extraLead: 3,
      },
    ],
    colours: ["red", "pink", "white"],
    styles: ["bold"],
    recipients: ["mother", "father", "friend", "family", "colleague"],
    occasions: ["congratulations", "graduation", "birthdays", "anniversaries"],
    flowers: ["roses", "lilies", "babys-breath"],
    defaultWrap: "blush",
    defaultRibbon: "pink",
    leadTimeHours: 4,
    featured: true,
    popularity: 77,
  },
  {
    slug: "endless-devotion",
    sku: "MF-ED",
    name: "Endless Devotion",
    category: "mixed-bouquets",
    short: "Deep red roses and white lilies in red lace-effect mesh.",
    description:
      "A rich gathering of deep red roses with white lily buds, baby’s breath and fern, layered in red mesh over white wrap. The lilies open slowly, extending the gift for days.",
    images: [
      {
        path: "products/endless-devotion-1",
        alt: "Endless Devotion: deep red roses and white lily buds in red mesh and white wrap",
      },
      { path: "products/endless-devotion-2", alt: "Endless Devotion viewed from above" },
    ],
    sizes: [
      {
        name: "Classic",
        price: 750,
        stems: 12,
        description: "As pictured",
        recipe: { "ROSE-RED": 8, "LILY-WHT": 4, GYP: 2 },
      },
      {
        name: "Grand",
        price: 1200,
        stems: 20,
        description: "Larger, with more lilies",
        recipe: { "ROSE-RED": 14, "LILY-WHT": 6, GYP: 3 },
        extraLead: 3,
      },
    ],
    colours: ["red", "white"],
    styles: ["romantic", "classic"],
    recipients: ["partner", "mother"],
    occasions: ["love-romance", "anniversaries", "apologies"],
    flowers: ["roses", "lilies", "babys-breath"],
    defaultWrap: "ivory",
    defaultRibbon: "white",
    leadTimeHours: 4,
    featured: false,
    popularity: 70,
  },
  {
    slug: "the-golden-promise",
    sku: "MF-GP",
    name: "The Golden Promise",
    category: "rose-bouquets",
    short: "Ivory and yellow roses in champagne-gold wrap.",
    description:
      "Sunny yellow and ivory roses with baby’s breath, wrapped in champagne gold. Warm and optimistic — for graduations, new chapters and get-well wishes.",
    images: [
      {
        path: "products/the-golden-promise",
        alt: "The Golden Promise: ivory and yellow roses in champagne-gold wrap",
      },
    ],
    sizes: [
      {
        name: "Classic",
        price: 600,
        stems: 8,
        description: "8 roses",
        recipe: { "ROSE-YEL": 4, "ROSE-IVORY": 4, GYP: 1 },
      },
      {
        name: "Deluxe",
        price: 800,
        stems: 12,
        description: "12 roses",
        recipe: { "ROSE-YEL": 6, "ROSE-IVORY": 6, GYP: 2 },
      },
    ],
    colours: ["yellow", "ivory"],
    styles: ["classic", "bold"],
    recipients: ["friend", "father", "colleague", "family"],
    occasions: ["graduation", "congratulations", "get-well-soon"],
    flowers: ["roses", "babys-breath"],
    defaultWrap: "champagne-gold",
    defaultRibbon: "gold",
    leadTimeHours: 5,
    featured: false,
    popularity: 52,
  },
  {
    slug: "a-gentle-thought",
    sku: "MF-GT",
    name: "A Gentle Thought",
    category: "petite-posies",
    short: "One ivory rose, one pink — small, sincere and beautifully wrapped.",
    description:
      "Two perfect roses with a sprig of baby’s breath in dusty pink wrap and a satin bow. Proof that a small gesture can mean a great deal.",
    images: [
      {
        path: "products/a-gentle-thought",
        alt: "A Gentle Thought: one ivory and one pink rose in dusty pink wrap with a pink ribbon",
      },
    ],
    sizes: [
      {
        name: "Petite",
        price: 250,
        stems: 2,
        description: "2 roses — as pictured",
        recipe: { "ROSE-PINK": 1, "ROSE-IVORY": 1, GYP: 1 },
      },
      {
        name: "Classic",
        price: 350,
        stems: 4,
        description: "4 roses",
        recipe: { "ROSE-PINK": 2, "ROSE-IVORY": 2, GYP: 1 },
      },
    ],
    colours: ["pink", "ivory"],
    styles: ["minimal", "soft"],
    recipients: ["friend", "colleague", "myself", "family", "partner"],
    occasions: ["just-because", "appreciation", "apologies", "get-well-soon"],
    flowers: ["roses", "babys-breath"],
    defaultWrap: "blush",
    defaultRibbon: "pink",
    leadTimeHours: 2,
    featured: false,
    popularity: 73,
  },
  {
    slug: "forever-yours",
    sku: "MF-FY",
    name: "Forever Yours",
    category: "rose-bouquets",
    short: "White, red and pink roses in white wrap with a coral bow.",
    description:
      "A romantic trio of colours — white for sincerity, red for love, pink for tenderness — tied in white wrap with a soft tan border.",
    images: [
      {
        path: "products/forever-yours",
        alt: "Forever Yours: white, red and pink roses with baby’s breath in white wrap",
      },
    ],
    sizes: [
      {
        name: "Classic",
        price: 450,
        stems: 6,
        description: "6 roses — as pictured",
        recipe: { "ROSE-RED": 2, "ROSE-IVORY": 2, "ROSE-PINK": 2, GYP: 1 },
      },
      {
        name: "Deluxe",
        price: 750,
        stems: 12,
        description: "12 roses",
        recipe: { "ROSE-RED": 4, "ROSE-IVORY": 4, "ROSE-PINK": 4, GYP: 2 },
      },
    ],
    colours: ["white", "red", "pink"],
    styles: ["romantic", "classic"],
    recipients: ["partner", "mother", "friend"],
    occasions: ["anniversaries", "love-romance", "birthdays"],
    flowers: ["roses", "babys-breath"],
    defaultWrap: "ivory",
    defaultRibbon: "pink",
    leadTimeHours: 3,
    featured: false,
    popularity: 66,
  },
  {
    slug: "precious-moments",
    sku: "MF-PM",
    name: "Precious Moments",
    category: "mixed-bouquets",
    short: "Pastel pink roses with open white lilies.",
    description:
      "Soft pink roses and fragrant white lilies in white wrap with a blush ribbon. Serene and graceful, for welcoming a new arrival or offering comfort.",
    images: [
      {
        path: "products/precious-moments",
        alt: "Precious Moments: pastel pink roses with white lilies in white wrap",
      },
    ],
    sizes: [
      {
        name: "Classic",
        price: 750,
        stems: 10,
        description: "10 stems",
        recipe: { "ROSE-PINK": 6, "LILY-WHT": 4, GYP: 1 },
      },
      {
        name: "Deluxe",
        price: 1200,
        stems: 18,
        description: "18 stems",
        recipe: { "ROSE-PINK": 11, "LILY-WHT": 7, GYP: 2 },
        extraLead: 3,
      },
    ],
    colours: ["pink", "white"],
    styles: ["soft", "classic"],
    recipients: ["mother", "family", "friend", "colleague"],
    occasions: ["congratulations", "sympathy", "get-well-soon", "appreciation"],
    flowers: ["roses", "lilies", "babys-breath"],
    defaultWrap: "ivory",
    defaultRibbon: "pink",
    leadTimeHours: 5,
    featured: false,
    popularity: 48,
  },
  {
    slug: "the-florists-choice",
    sku: "MF-FC",
    name: "The Florist’s Choice",
    category: "florists-choice",
    short: "Tell us the occasion; we choose the best blooms of the day.",
    description:
      "Leave it in our hands. We select the freshest roses and seasonal stems available on the day and compose a one-of-a-kind bouquet to suit your occasion and colour preferences. Every Florist’s Choice is different — that is the charm.",
    images: [
      {
        path: "products/the-florists-choice",
        alt: "The Florist’s Choice: a seasonal mixed bouquet",
      },
    ],
    sizes: [
      { name: "Petite", price: 350, stems: 5, description: "A posy of the day’s best", recipe: {} },
      { name: "Classic", price: 550, stems: 9, description: "Our most popular size", recipe: {} },
      { name: "Deluxe", price: 800, stems: 14, description: "Full and abundant", recipe: {} },
    ],
    colours: ["mixed"],
    styles: ["surprise", "bold", "classic"],
    recipients: [
      "partner",
      "mother",
      "father",
      "friend",
      "family",
      "colleague",
      "myself",
      "someone-else",
    ],
    occasions: [
      "birthdays",
      "love-romance",
      "anniversaries",
      "graduation",
      "congratulations",
      "appreciation",
      "get-well-soon",
      "sympathy",
      "just-because",
      "apologies",
    ],
    flowers: ["roses", "lilies", "babys-breath"],
    defaultWrap: "florists-choice",
    defaultRibbon: "burgundy",
    leadTimeHours: 4,
    featured: false,
    popularity: 60,
  },
];
