/**
 * Deterministic demonstration seed. Every order is priced through the real
 * deposit engine so stored figures always agree with the business rules.
 * All people, prices, zones and reviews here are fictional / illustrative.
 */
import { createHash } from "node:crypto";
import { eq, getTableName, is, sql } from "drizzle-orm";
import { PgTable } from "drizzle-orm/pg-core";
import type { Database, Tx } from "@/db/client";
import * as s from "@/db/schema";
import { calculateDeposit } from "@/features/deposits/domain/calculate";
import { DEMO_POLICY, type PolicySnapshot } from "@/features/deposits/domain/types";
import { derivePaymentStatus } from "@/features/orders/domain/state-machine";
import {
  ORDER_STATUS_LABELS,
  type ExtraSnapshot,
  type OrderStatus,
} from "@/features/orders/domain/types";
import { formatMoney, nle } from "@/lib/money";
import { hashPassword, hashToken, maskPhone } from "@/lib/security/tokens";
import { siteConfig } from "@/config/site";
import {
  CATEGORIES,
  EXTRAS,
  INVENTORY,
  OCCASIONS,
  PRODUCTS,
  RIBBONS,
  SLOTS,
  WRAPS,
  ZONES,
} from "./catalogue";
import { ARTICLES, FLOWERS } from "./content";
import { TRIBUTES } from "./tributes";
import { img } from "./images";
import { CUSTOMERS, DEMO_ACCOUNTS, DEMO_PASSWORD, ILLUSTRATIVE_REVIEWS } from "./people";

export { DEMO_ACCOUNTS, DEMO_PASSWORD };

const MIN = 60_000;
const DAY = 24 * 60 * MIN;

/** Demo-only: predictable guest tracking token so the demo guide can link to seeded orders. */
export function demoAccessToken(reference: string): string {
  return createHash("sha256").update(`mels-demo-seed-token:${reference}`).digest("base64url");
}

/** Settings key written by the demo seed; destructive demo commands look for it before wiping a hosted database. */
export const DEMO_DATABASE_MARKER = "demo_database";

export async function isDemoDatabase(db: Database): Promise<boolean> {
  const rows = await db
    .select({ key: s.settings.key })
    .from(s.settings)
    .where(eq(s.settings.key, DEMO_DATABASE_MARKER))
    .limit(1);
  return rows.length > 0;
}

export async function isSeeded(db: Database): Promise<boolean> {
  const rows = await db.select({ id: s.paymentPolicies.id }).from(s.paymentPolicies).limit(1);
  return rows.length > 0;
}

const ALL_TABLES = (Object.values(s) as unknown[]).filter((v): v is PgTable => is(v, PgTable));

type Pay = "none" | "pending" | "deposit" | "full" | "deposit+balance" | "deposit+cash";
interface OrderSpec {
  ref: string;
  customer: number;
  recipient: string;
  product: string;
  size: string;
  extras?: [slug: string, qty: number][];
  zone?: string;
  /** Fulfilment day relative to today. */
  day: number;
  slot: string;
  status: OrderStatus;
  pay: Pay;
  sameDay?: boolean;
  card?: { message: string; sender: string; anonymous?: boolean };
  prefs?: Partial<s_Prefs>;
  refund?: "completed" | "requested";
  promo?: { code: string; discount: number };
  flagged?: string;
}
type s_Prefs = {
  hidePrices: boolean;
  unsignedCard: boolean;
  senderPrivate: boolean;
  contactPurchaserFirst: boolean;
};

const AFTERNOON = "Afternoon · 12 pm – 3 pm";
const MORNING = "Morning · 9 am – 12 pm";
const LATE = "Late afternoon · 3 pm – 6 pm";

const ORDER_SPECS: OrderSpec[] = [
  // ── Completed history ──
  {
    ref: "MF-1001",
    customer: 1,
    recipient: "Mrs Kamara",
    product: "pure-affection",
    size: "Deluxe",
    day: -34,
    slot: "11:00 AM",
    status: "COMPLETED",
    pay: "deposit+cash",
  },
  {
    ref: "MF-1002",
    customer: 12,
    recipient: "Grace Williams",
    product: "the-celebration",
    size: "Classic",
    extras: [["chocolates", 1]],
    zone: "hill-station",
    day: -31,
    slot: AFTERNOON,
    status: "COMPLETED",
    pay: "full",
    prefs: { contactPurchaserFirst: true, hidePrices: true },
    card: {
      message: "Happy birthday, Mum. Wish I could be there. All my love.",
      sender: "Emmanuel",
    },
  },
  {
    ref: "MF-1003",
    customer: 2,
    recipient: "Hassanatu Bangura",
    product: "the-scarlet-affair",
    size: "Classic",
    day: -28,
    slot: "4:00 PM",
    status: "COMPLETED",
    pay: "deposit+balance",
  },
  {
    ref: "MF-1004",
    customer: 3,
    recipient: "Fatmata Koroma",
    product: "blush-whisper",
    size: "Petite",
    day: -26,
    slot: "1:00 PM",
    status: "COMPLETED",
    pay: "full",
  },
  {
    ref: "MF-1005",
    customer: 4,
    recipient: "Mabinty Conteh",
    product: "forever-yours",
    size: "Classic",
    extras: [["teddy-bear", 1]],
    zone: "lumley",
    day: -23,
    slot: MORNING,
    status: "COMPLETED",
    pay: "deposit+balance",
  },
  {
    ref: "MF-1006",
    customer: 13,
    recipient: "Pa Dumbuya",
    product: "the-golden-promise",
    size: "Classic",
    zone: "wilkinson-road",
    day: -21,
    slot: AFTERNOON,
    status: "COMPLETED",
    pay: "full",
    prefs: { contactPurchaserFirst: true },
    card: { message: "Get well soon, Papa. We are praying for you.", sender: "Adama" },
  },
  {
    ref: "MF-1007",
    customer: 5,
    recipient: "Isatu Turay",
    product: "a-gentle-thought",
    size: "Petite",
    day: -18,
    slot: "10:00 AM",
    status: "COMPLETED",
    pay: "full",
  },
  {
    ref: "MF-1008",
    customer: 6,
    recipient: "Kadija Jalloh",
    product: "lavender-dreams",
    size: "Classic",
    extras: [["balloons", 1]],
    day: -15,
    slot: "2:00 PM",
    status: "COMPLETED",
    pay: "deposit+cash",
  },
  {
    ref: "MF-1009",
    customer: 7,
    recipient: "Mariatu Mansaray",
    product: "sweet-serenity",
    size: "Petite",
    zone: "aberdeen",
    day: -12,
    slot: LATE,
    status: "COMPLETED",
    pay: "deposit+balance",
  },
  {
    ref: "MF-1010",
    customer: 8,
    recipient: "Mrs Cole",
    product: "endless-devotion",
    size: "Classic",
    day: -10,
    slot: "12:00 PM",
    status: "COMPLETED",
    pay: "full",
    promo: { code: "WELCOME10", discount: nle(75) },
  },
  {
    ref: "MF-1011",
    customer: 9,
    recipient: "Hawa Kargbo",
    product: "pure-affection",
    size: "Classic",
    extras: [["chocolates", 1]],
    zone: "congo-cross",
    day: -7,
    slot: AFTERNOON,
    status: "COMPLETED",
    pay: "deposit+balance",
  },
  {
    ref: "MF-1012",
    customer: 10,
    recipient: "Haja Fofanah",
    product: "precious-moments",
    size: "Classic",
    day: -5,
    slot: "3:00 PM",
    status: "COMPLETED",
    pay: "deposit+cash",
  },
  // ── Closed without fulfilment ──
  {
    ref: "MF-1013",
    customer: 11,
    recipient: "Zainab Bah",
    product: "blush-whisper",
    size: "Classic",
    day: -9,
    slot: "11:00 AM",
    status: "CANCELLED",
    pay: "deposit",
    refund: "completed",
  },
  {
    ref: "MF-1014",
    customer: 14,
    recipient: "Sorie Kanu",
    product: "a-gentle-thought",
    size: "Classic",
    day: -6,
    slot: "1:00 PM",
    status: "CANCELLED",
    pay: "none",
  },
  {
    ref: "MF-1015",
    customer: 15,
    recipient: "Josephine Macauley",
    product: "the-scarlet-affair",
    size: "Deluxe",
    day: -4,
    slot: "2:00 PM",
    status: "EXPIRED",
    pay: "none",
  },
  {
    ref: "MF-1016",
    customer: 2,
    recipient: "Hassanatu Bangura",
    product: "sweet-serenity",
    size: "Classic",
    zone: "goderich",
    day: -3,
    slot: AFTERNOON,
    status: "EXPIRED",
    pay: "none",
  },
  {
    ref: "MF-1017",
    customer: 4,
    recipient: "Mabinty Conteh",
    product: "the-celebration",
    size: "Grand",
    zone: "juba",
    day: -2,
    slot: MORNING,
    status: "DECLINED",
    pay: "deposit",
    refund: "requested",
  },
  // ── Recently handed over ──
  {
    ref: "MF-1018",
    customer: 5,
    recipient: "Isatu Turay",
    product: "forever-yours",
    size: "Classic",
    day: 0,
    slot: "10:00 AM",
    status: "COLLECTED",
    pay: "deposit+cash",
  },
  {
    ref: "MF-1019",
    customer: 12,
    recipient: "Grace Williams",
    product: "pure-affection",
    size: "Deluxe",
    extras: [
      ["balloons", 1],
      ["premium-card", 1],
    ],
    zone: "hill-station",
    day: 0,
    slot: MORNING,
    status: "DELIVERED",
    pay: "full",
    prefs: { contactPurchaserFirst: true, hidePrices: true },
    card: {
      message: "Congratulations on your retirement. You have earned every flower.",
      sender: "Emmanuel",
    },
  },
  // ── In progress today ──
  {
    ref: "MF-1020",
    customer: 3,
    recipient: "Fatmata Koroma",
    product: "lavender-dreams",
    size: "Petite",
    zone: "imatt",
    day: 0,
    slot: AFTERNOON,
    status: "OUT_FOR_DELIVERY",
    pay: "full",
    sameDay: true,
  },
  {
    ref: "MF-1021",
    customer: 6,
    recipient: "Kadija Jalloh",
    product: "the-scarlet-affair",
    size: "Classic",
    extras: [["chocolates", 1]],
    zone: "wilkinson-road",
    day: 0,
    slot: LATE,
    status: "READY_FOR_DISPATCH",
    pay: "deposit",
    card: { message: "Seven years and still my favourite person.", sender: "Abu" },
  },
  {
    ref: "MF-1022",
    customer: 8,
    recipient: "Mrs Cole",
    product: "blush-whisper",
    size: "Classic",
    day: 0,
    slot: "1:00 PM",
    status: "READY_FOR_PICKUP",
    pay: "deposit",
  },
  {
    ref: "MF-1023",
    customer: 9,
    recipient: "Hawa Kargbo",
    product: "a-gentle-thought",
    size: "Petite",
    day: 0,
    slot: "2:00 PM",
    status: "READY_FOR_PICKUP",
    pay: "full",
  },
  {
    ref: "MF-1024",
    customer: 0,
    recipient: "Mariama",
    product: "pure-affection",
    size: "Classic",
    extras: [
      ["chocolates", 1],
      ["message-card", 1],
    ],
    day: 0,
    slot: "3:00 PM",
    status: "PREPARING",
    pay: "deposit",
    card: { message: "Happy birthday, Mariama!", sender: "K." },
  },
  {
    ref: "MF-1025",
    customer: 13,
    recipient: "Pa Dumbuya",
    product: "the-celebration",
    size: "Classic",
    extras: [["balloons", 2]],
    zone: "lumley",
    day: 0,
    slot: LATE,
    status: "PREPARING",
    pay: "full",
    prefs: { contactPurchaserFirst: true },
    card: { message: "Happy 70th birthday, Papa!", sender: "Adama and family" },
  },
  {
    ref: "MF-1026",
    customer: 10,
    recipient: "Haja Fofanah",
    product: "sweet-serenity",
    size: "Classic",
    day: 1,
    slot: "11:00 AM",
    status: "PREPARING",
    pay: "deposit",
  },
  // ── Confirmed for the coming days ──
  {
    ref: "MF-1027",
    customer: 1,
    recipient: "Mrs Kamara",
    product: "endless-devotion",
    size: "Classic",
    zone: "regent",
    day: 1,
    slot: MORNING,
    status: "CONFIRMED",
    pay: "deposit",
  },
  {
    ref: "MF-1028",
    customer: 7,
    recipient: "Mariatu Mansaray",
    product: "the-florists-choice",
    size: "Classic",
    day: 2,
    slot: "12:00 PM",
    status: "CONFIRMED",
    pay: "deposit",
  },
  {
    ref: "MF-1029",
    customer: 11,
    recipient: "Zainab Bah",
    product: "the-golden-promise",
    size: "Deluxe",
    extras: [["teddy-bear", 1]],
    zone: "central-freetown",
    day: 3,
    slot: AFTERNOON,
    status: "CONFIRMED",
    pay: "full",
    card: { message: "So proud of you, graduate!", sender: "Auntie Zainab" },
  },
  // ── Waiting on the shop ──
  {
    ref: "MF-1030",
    customer: 14,
    recipient: "Sorie Kanu",
    product: "pure-affection",
    size: "Petite",
    day: 1,
    slot: "4:00 PM",
    status: "AWAITING_CONFIRMATION",
    pay: "deposit",
  },
  {
    ref: "MF-1031",
    customer: 12,
    recipient: "Grace Williams",
    product: "precious-moments",
    size: "Classic",
    extras: [["chocolates", 1]],
    zone: "hill-station",
    day: 2,
    slot: AFTERNOON,
    status: "AWAITING_CONFIRMATION",
    pay: "full",
    prefs: { contactPurchaserFirst: true, senderPrivate: true },
    card: { message: "Thinking of you today.", sender: "", anonymous: true },
  },
  {
    ref: "MF-1032",
    customer: 15,
    recipient: "Josephine Macauley",
    product: "forever-yours",
    size: "Deluxe",
    zone: "aberdeen",
    day: 4,
    slot: MORNING,
    status: "AWAITING_CONFIRMATION",
    pay: "deposit",
    flagged: "Customer asked whether lilies can be added — reply before confirming.",
  },
  // ── Waiting on the customer ──
  {
    ref: "MF-1033",
    customer: 2,
    recipient: "Hassanatu Bangura",
    product: "lavender-dreams",
    size: "Classic",
    day: 2,
    slot: "1:00 PM",
    status: "AWAITING_PAYMENT",
    pay: "none",
  },
  {
    ref: "MF-1034",
    customer: 9,
    recipient: "Hawa Kargbo",
    product: "blush-whisper",
    size: "Deluxe",
    zone: "congo-cross",
    day: 3,
    slot: LATE,
    status: "AWAITING_PAYMENT",
    pay: "pending",
  },
];

const HISTORY_COPY: Partial<Record<OrderStatus, string>> = {
  AWAITING_PAYMENT: "Order placed. Awaiting the initial payment.",
  AWAITING_CONFIRMATION: "Initial payment received. Waiting for the shop to confirm.",
  CONFIRMED: "Order confirmed by Mels’ Florist.",
  PREPARING: "Your flowers are being arranged.",
  READY_FOR_PICKUP: "Your order is ready for collection.",
  READY_FOR_DISPATCH: "Your order is ready and waiting for the rider.",
  OUT_FOR_DELIVERY: "Your order is on its way.",
  DELIVERED: "Delivered to the recipient.",
  COLLECTED: "Collected from the shop.",
  COMPLETED: "Order completed. Thank you!",
  CANCELLED: "Order cancelled.",
  DECLINED: "The shop was unable to accept this order.",
  EXPIRED: "Payment was not received in time, so the order expired.",
};

function pathTo(status: OrderStatus, delivery: boolean, paid: boolean): OrderStatus[] {
  const ready: OrderStatus[] = delivery
    ? ["READY_FOR_DISPATCH", "OUT_FOR_DELIVERY", "DELIVERED"]
    : ["READY_FOR_PICKUP", "COLLECTED"];
  const happy: OrderStatus[] = [
    "AWAITING_PAYMENT",
    "AWAITING_CONFIRMATION",
    "CONFIRMED",
    "PREPARING",
    ...ready,
    "COMPLETED",
  ];
  const at = happy.indexOf(status);
  if (at >= 0) return happy.slice(0, at + 1);
  if (status === "EXPIRED") return ["AWAITING_PAYMENT", "EXPIRED"];
  if (status === "DECLINED") return ["AWAITING_PAYMENT", "AWAITING_CONFIRMATION", "DECLINED"];
  // Seeded cancellations happen before confirmation.
  return paid
    ? ["AWAITING_PAYMENT", "AWAITING_CONFIRMATION", "CANCELLED"]
    : ["AWAITING_PAYMENT", "CANCELLED"];
}

const ymd = (d: Date) => d.toISOString().slice(0, 10);

/**
 * The shop's catalogue and operating set-up: categories, occasions, wraps, ribbons, extras,
 * flowers, bouquets, delivery zones, slots and opening hours. Shared by the demo and by a new
 * live shop, where every bouquet starts as a hidden draft for the owner to check and publish.
 */
async function seedCatalogue(tx: Tx, today: Date, productStatus: "published" | "draft") {
  /* ── Catalogue ── */
  for (const [i, tribute] of TRIBUTES.entries()) {
    const { images, ...fields } = tribute;
    await tx.insert(s.tributes).values({ id: `tribute_${tribute.slug}`, ...fields, sortOrder: i });
    await tx
      .insert(s.tributeImages)
      .values(
        images.map((im, n) => ({ tributeId: `tribute_${tribute.slug}`, ...im, sortOrder: n })),
      );
  }
  await tx.insert(s.categories).values(
    CATEGORIES.map((c, i) => ({
      id: `cat_${c.slug}`,
      slug: c.slug,
      name: c.name,
      description: c.description,
      sortOrder: i,
    })),
  );
  await tx.insert(s.occasions).values(
    OCCASIONS.map((o, i) => {
      const image = img(o.image, o.fallback);
      return {
        id: `occ_${o.slug}`,
        slug: o.slug,
        name: o.name,
        description: o.description,
        image: image.url,
        isIllustrative: image.illustrative,
        sortOrder: i,
      };
    }),
  );
  await tx
    .insert(s.wrapOptions)
    .values(WRAPS.map((w, i) => ({ id: `wrap_${w.slug}`, ...w, sortOrder: i })));
  await tx.insert(s.ribbonOptions).values(
    RIBBONS.map((r, i) => ({
      id: `ribbon_${r.slug}`,
      ...r,
      inventorySku: "RIBBON",
      sortOrder: i,
    })),
  );
  await tx.insert(s.extras).values(
    EXTRAS.map((e, i) => {
      const image = img(e.image);
      return {
        id: `extra_${e.slug}`,
        ...e,
        image: image.url,
        isIllustrative: image.url ? image.illustrative : true,
        sortOrder: i,
      };
    }),
  );
  await tx.insert(s.flowers).values(
    FLOWERS.map((f, i) => {
      const image = img(f.image);
      const { image: _image, ...rest } = f;
      return {
        id: `flower_${f.slug}`,
        ...rest,
        image: image.url,
        isIllustrative: image.url ? image.illustrative : true,
        sortOrder: i,
      };
    }),
  );

  for (const [i, p] of PRODUCTS.entries()) {
    const images = p.images
      .map((im) => ({ ...img(im.path, im.fallback), alt: im.alt }))
      .filter((im) => im.url);
    await tx.insert(s.products).values({
      id: `prod_${p.slug}`,
      slug: p.slug,
      sku: p.sku,
      name: p.name,
      shortDescription: p.short,
      description: p.description,
      categoryId: `cat_${p.category}`,
      basePrice: nle(Math.min(...p.sizes.map((v) => v.price))),
      colours: p.colours,
      styles: p.styles,
      recipients: p.recipients,
      defaultWrap: p.defaultWrap,
      defaultRibbon: p.defaultRibbon,
      leadTimeHours: p.leadTimeHours,
      featured: p.featured,
      status: productStatus,
      popularity: p.popularity,
      sortOrder: i,
      // No photograph yet: the storefront shows a labelled botanical panel.
      isIllustrative: images.length === 0 || images.every((im) => im.illustrative),
      createdAt: new Date(today.getTime() - (60 - i * 4) * DAY),
    });
    if (images.length) {
      await tx.insert(s.productImages).values(
        images.map((im, n) => ({
          id: `pimg_${p.slug}_${n + 1}`,
          productId: `prod_${p.slug}`,
          url: im.url,
          alt: im.alt,
          isIllustrative: im.illustrative,
          sortOrder: n,
        })),
      );
    }
    await tx.insert(s.productVariants).values(
      p.sizes.map((v, n) => ({
        id: `var_${p.slug}_${v.name.toLowerCase()}`,
        productId: `prod_${p.slug}`,
        name: v.name,
        price: nle(v.price),
        stems: v.stems,
        description: v.description,
        extraLeadHours: v.extraLead ?? 0,
        recipe: Object.entries(v.recipe).map(([sku, quantity]) => ({ sku, quantity })),
        sortOrder: n,
      })),
    );
    await tx
      .insert(s.productOccasions)
      .values(p.occasions.map((o) => ({ productId: `prod_${p.slug}`, occasionId: `occ_${o}` })));
    await tx
      .insert(s.productFlowers)
      .values(p.flowers.map((f) => ({ productId: `prod_${p.slug}`, flowerId: `flower_${f}` })));
  }

  /* ── Operations ── */
  await tx.insert(s.deliveryZones).values(
    ZONES.map((z, i) => ({
      id: `zone_${z.slug}`,
      slug: z.slug,
      name: z.name,
      fee: z.fee,
      expressFee: z.express ? z.fee + nle(40) : 0,
      sameDay: z.sameDay,
      express: z.express,
      verified: false,
      sortOrder: i,
    })),
  );
  await tx.insert(s.deliverySlots).values(
    SLOTS.map((sl, i) => ({
      id: `slot_${i + 1}`,
      label: sl.label,
      startMinutes: sl.start,
      endMinutes: sl.end,
      kind: sl.kind as "delivery" | "collection",
      capacity: sl.capacity,
      sortOrder: i,
    })),
  );
  await tx.insert(s.businessHours).values(
    [0, 1, 2, 3, 4, 5, 6].map((d) => ({
      dayOfWeek: d,
      open: true,
      opensMinutes: d === 0 ? 600 : 540,
      closesMinutes: d === 0 ? 960 : 1080,
    })),
  );
}

export async function resetAndSeed(db: Database, now = new Date()): Promise<void> {
  const names = ALL_TABLES.map((t) => `"${getTableName(t)}"`).join(", ");
  await db.execute(sql.raw(`TRUNCATE TABLE ${names} RESTART IDENTITY CASCADE`));

  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

  await db.transaction(async (tx) => {
    /* ── Identity ── */
    const passwordHash = hashPassword(DEMO_PASSWORD);
    await tx.insert(s.users).values(
      DEMO_ACCOUNTS.map((a) => ({
        id: `user_${a.key}`,
        email: a.email,
        name: a.name,
        role: a.role,
        passwordHash,
      })),
    );
    await tx.insert(s.customers).values(
      CUSTOMERS.map((c, i) => ({
        id: `cust_${i + 1}`,
        userId: i === 0 ? "user_customer" : null,
        name: c.name,
        phone: c.phone,
        whatsapp: c.phone,
        email: c.email,
        notifyEmail: Boolean(c.email),
        notes: "Demonstration customer (fictional).",
        createdAt: new Date(today.getTime() - (40 - i) * DAY),
      })),
    );

    await seedCatalogue(tx, today, "published");

    await tx.insert(s.paymentPolicies).values({
      id: "policy_v1",
      version: 1,
      config: DEMO_POLICY,
      isActive: true,
      note: "Demonstration defaults — to be confirmed by the business owner.",
      createdBy: "Seed",
      createdAt: new Date(today.getTime() - 60 * DAY),
    });

    /* ── Orders ── */
    const committed = new Map<string, number>();
    const reservedHeld = new Map<string, number>();
    const reservations: (typeof s.inventoryReservations.$inferInsert)[] = [];
    const completedOrders: { id: string; spec: OrderSpec; productName: string; at: Date }[] = [];
    let reviewIdx = 0;

    for (const spec of ORDER_SPECS) {
      const product = PRODUCTS.find((p) => p.slug === spec.product)!;
      const size = product.sizes.find((v) => v.name === spec.size)!;
      const customer = CUSTOMERS[spec.customer]!;
      const zone = spec.zone ? ZONES.find((z) => z.slug === spec.zone)! : null;
      const delivery = Boolean(zone);
      const wrap = WRAPS.find((w) => w.slug === product.defaultWrap)!;
      const ribbon = RIBBONS.find((r) => r.slug === product.defaultRibbon)!;
      const extras: ExtraSnapshot[] = (spec.extras ?? []).map(([slug, quantity]) => {
        const e = EXTRAS.find((x) => x.slug === slug)!;
        return { id: `extra_${slug}`, slug, name: e.name, unitPrice: e.price, quantity };
      });
      // Seeded orders were placed before the December price list, at the earlier prices.
      const unitPrice = nle(size.previousPrice);
      const lineTotal =
        unitPrice + wrap.priceDelta + extras.reduce((sum, e) => sum + e.unitPrice * e.quantity, 0);
      const discount = spec.promo?.discount ?? 0;
      const deliveryFee = zone?.fee ?? 0;
      const deposit = calculateDeposit({
        lines: [
          { key: "1", label: `${product.name} (${size.name})`, amount: lineTotal - discount },
        ],
        deliveryFee,
        sameDay: Boolean(spec.sameDay),
        policy: DEMO_POLICY,
      });
      const total = deposit.total;

      const fulfilDay = new Date(today.getTime() + spec.day * DAY);
      const path = pathTo(spec.status, delivery, spec.pay !== "none" && spec.pay !== "pending");
      // Timeline: created the day before fulfilment (or earlier today), steps spread up to "now".
      const end =
        spec.day < 0
          ? new Date(fulfilDay.getTime() + 15 * 60 * MIN)
          : new Date(now.getTime() - 12 * MIN);
      const startCandidate = new Date(
        fulfilDay.getTime() - 1 * DAY + (9 * 60 + (Number(spec.ref.slice(-2)) % 8) * 37) * MIN,
      );
      const created =
        startCandidate < end ? startCandidate : new Date(end.getTime() - 3 * 60 * MIN);
      const paidAt = new Date(created.getTime() + 6 * MIN);
      const stepAt = (i: number) =>
        path[i] === "EXPIRED"
          ? new Date(created.getTime() + DEMO_POLICY.paymentExpiryMinutes * MIN)
          : i === 0
            ? created
            : i === 1
              ? paidAt
              : new Date(
                  paidAt.getTime() +
                    ((end.getTime() - paidAt.getTime()) * (i - 1)) / Math.max(path.length - 2, 1),
                );

      const payments: {
        amount: number;
        method: "mock" | "offline_cash";
        at: Date;
        purpose: "initial" | "balance";
      }[] = [];
      if (spec.pay === "full")
        payments.push({ amount: total, method: "mock", at: paidAt, purpose: "initial" });
      if (spec.pay.startsWith("deposit"))
        payments.push({
          amount: deposit.minimumDue,
          method: "mock",
          at: paidAt,
          purpose: "initial",
        });
      const balance = total - deposit.minimumDue;
      if (balance > 0 && spec.pay === "deposit+balance")
        payments.push({
          amount: balance,
          method: "mock",
          at: new Date(end.getTime() - 5 * 60 * MIN),
          purpose: "balance",
        });
      if (balance > 0 && spec.pay === "deposit+cash")
        payments.push({
          amount: balance,
          method: "offline_cash",
          at: new Date(end.getTime() - 20 * MIN),
          purpose: "balance",
        });
      const grossPaid = payments.reduce((sum, p) => sum + p.amount, 0);
      const refunded = spec.refund === "completed" ? grossPaid : 0;

      const snapshot: PolicySnapshot = {
        policyVersion: 1,
        config: DEMO_POLICY,
        lines: deposit.lines,
        deliveryDueNow: deposit.deliveryDueNow,
        floorApplied: deposit.floorApplied,
        minimumDue: deposit.minimumDue,
        total,
        headlinePercent: deposit.headlinePercent,
        sameDay: Boolean(spec.sameDay),
        capturedAt: created.toISOString(),
      };
      const orderId = `order_${spec.ref.toLowerCase()}`;
      const image = img(product.images[0]!.path, product.images[0]!.fallback);
      const unpaidOpen = spec.status === "AWAITING_PAYMENT";

      await tx.insert(s.orders).values({
        id: orderId,
        reference: spec.ref,
        customerId: `cust_${spec.customer + 1}`,
        status: spec.status,
        paymentStatus: derivePaymentStatus({
          total,
          minimumDue: deposit.minimumDue,
          grossPaid,
          refunded,
          hasPendingAttempt: spec.pay === "pending",
          hasOpenRefund: spec.refund === "requested",
        }),
        fulfilment: delivery ? "delivery" : "collection",
        deliveryType: delivery ? (spec.sameDay ? "same_day" : "scheduled") : null,
        fulfilmentDate: ymd(fulfilDay),
        slotLabel: spec.slot,
        zoneId: zone ? `zone_${zone.slug}` : null,
        zoneName: zone?.name ?? null,
        purchaser: {
          name: customer.name,
          phone: customer.phone,
          whatsapp: customer.phone,
          email: customer.email,
        },
        recipient: {
          name: spec.recipient,
          phone: delivery ? `+232 00 555 2${spec.ref.slice(-2)}` : null,
          address: delivery ? `${(Number(spec.ref.slice(-2)) % 40) + 3} Demo Street` : null,
          area: zone?.name ?? null,
          landmark: delivery ? "Near the community field (demonstration address)" : null,
          instructions: delivery ? "Please call on arrival." : null,
        },
        preferences: {
          hidePrices: false,
          unsignedCard: false,
          senderPrivate: false,
          contactPurchaserFirst: false,
          ...spec.prefs,
        },
        subtotal: lineTotal,
        discount,
        promoCode: spec.promo?.code ?? null,
        deliveryFee,
        total,
        minimumDue: deposit.minimumDue,
        amountPaid: grossPaid,
        amountRefunded: refunded,
        policySnapshot: snapshot,
        accessTokenHash: hashToken(demoAccessToken(spec.ref)),
        accessTokenExpiresAt: new Date(now.getTime() + 90 * DAY),
        paymentExpiresAt: unpaidOpen ? new Date(now.getTime() + 25 * MIN) : null,
        balanceDueAt: new Date(fulfilDay.getTime() + 10 * 60 * MIN),
        declineReason:
          spec.status === "DECLINED"
            ? "Grand size could not be sourced for the requested date."
            : null,
        flaggedForReview: Boolean(spec.flagged),
        reviewNote: spec.flagged ?? null,
        termsAcceptedAt: created,
        createdAt: created,
        updatedAt: stepAt(path.length - 1),
      });

      await tx.insert(s.orderItems).values({
        id: `item_${spec.ref.toLowerCase()}`,
        orderId,
        productId: `prod_${product.slug}`,
        variantId: `var_${product.slug}_${size.name.toLowerCase()}`,
        name: product.name,
        variantName: size.name,
        image: image.url || null,
        unitPrice,
        quantity: 1,
        lineTotal,
        lineDiscount: discount,
        depositPercent: deposit.lines[0]!.percent,
        depositRule: deposit.lines[0]!.rule,
        customisation: {
          wrap: { slug: wrap.slug, name: wrap.name, priceDelta: wrap.priceDelta },
          ribbon: { slug: ribbon.slug, name: ribbon.name },
        },
        extras,
        card: spec.card
          ? {
              design: "classic",
              recipientName: spec.recipient,
              message: spec.card.message,
              senderName: spec.card.sender,
              anonymous: Boolean(spec.card.anonymous),
            }
          : null,
      });

      /* History */
      const history: (typeof s.orderStatusHistory.$inferInsert)[] = path.map((to, i) => ({
        orderId,
        kind: "status" as const,
        fromStatus: i === 0 ? null : path[i - 1]!,
        toStatus: to,
        message: HISTORY_COPY[to] ?? ORDER_STATUS_LABELS[to],
        customerVisible: true,
        actorType:
          i === 0
            ? ("customer" as const)
            : to === "AWAITING_CONFIRMATION" || to === "EXPIRED" || to === "COMPLETED"
              ? ("system" as const)
              : ("staff" as const),
        actorName:
          i === 0
            ? customer.name
            : to === "AWAITING_CONFIRMATION" || to === "EXPIRED" || to === "COMPLETED"
              ? null
              : "Demo Florist",
        createdAt: stepAt(i),
      }));

      /* Payments */
      for (const [n, p] of payments.entries()) {
        let attemptId: string | null = null;
        if (p.method === "mock") {
          attemptId = `attempt_${spec.ref.toLowerCase()}_${n + 1}`;
          await tx.insert(s.paymentAttempts).values({
            id: attemptId,
            reference: `PA-${spec.ref.slice(3)}-${n + 1}`,
            orderId,
            purpose: p.purpose,
            amount: p.amount,
            status: "SUCCEEDED",
            provider: "mock",
            providerSessionId: `mock_sess_${spec.ref.slice(3)}_${n + 1}`,
            idempotencyKey: `seed-${spec.ref}-${n + 1}`,
            channel: "Demo mobile money",
            expiresAt: new Date(p.at.getTime() + 30 * MIN),
            createdAt: new Date(p.at.getTime() - 4 * MIN),
            updatedAt: p.at,
          });
          await tx.insert(s.paymentEvents).values({
            provider: "mock",
            eventId: `mock_evt_${spec.ref.slice(3)}_${n + 1}`,
            type: "payment.succeeded",
            attemptId,
            orderId,
            payload: { simulated: true, amount: p.amount, currency: "SLE" },
            outcome: "applied",
            note: "Seeded demonstration event.",
            receivedAt: p.at,
          });
        }
        await tx.insert(s.paymentTransactions).values({
          orderId,
          attemptId,
          type: "payment",
          method: p.method,
          amount: p.amount,
          providerRef: p.method === "mock" ? `mock_txn_${spec.ref.slice(3)}_${n + 1}` : null,
          note: p.method === "offline_cash" ? "Balance paid in cash on collection." : null,
          recordedBy: p.method === "offline_cash" ? "Demo Florist" : null,
          createdAt: p.at,
        });
        history.push({
          orderId,
          kind: "payment",
          message: `${p.purpose === "initial" ? "Payment" : "Balance payment"} of ${formatMoney(p.amount)} received${p.method === "offline_cash" ? " in cash at the shop" : ""}.`,
          customerVisible: true,
          actorType: p.method === "offline_cash" ? "staff" : "system",
          actorName: p.method === "offline_cash" ? "Demo Florist" : null,
          createdAt: p.at,
        });
        if (p.method === "offline_cash") {
          await tx.insert(s.auditLogs).values({
            actorId: "user_staff",
            actorName: "Demo Florist",
            actorRole: "staff",
            action: "payment.offline_recorded",
            entityType: "order",
            entityId: orderId,
            summary: `Recorded ${formatMoney(p.amount)} cash for ${spec.ref}.`,
            meta: { amount: p.amount, reason: "Balance paid in cash on collection." },
            createdAt: p.at,
          });
        }
      }
      if (spec.pay === "pending") {
        await tx.insert(s.paymentAttempts).values({
          id: `attempt_${spec.ref.toLowerCase()}_1`,
          reference: `PA-${spec.ref.slice(3)}-1`,
          orderId,
          purpose: "initial",
          amount: deposit.minimumDue,
          status: "PENDING",
          provider: "mock",
          providerSessionId: `mock_sess_${spec.ref.slice(3)}_1`,
          idempotencyKey: `seed-${spec.ref}-1`,
          checkoutUrl: `/checkout/mock/mock_sess_${spec.ref.slice(3)}_1`,
          expiresAt: new Date(now.getTime() + 25 * MIN),
          createdAt: paidAt,
        });
      }
      if (spec.refund) {
        const done = spec.refund === "completed";
        await tx.insert(s.refunds).values({
          orderId,
          amount: grossPaid,
          reason:
            spec.status === "DECLINED"
              ? "Order declined by the shop."
              : "Customer cancelled before preparation began.",
          status: done ? "completed" : "requested",
          method: done ? "Demo mobile money" : null,
          reference: done ? `RF-${spec.ref.slice(3)}` : null,
          requestedBy: "Demo Florist",
          reviewedBy: done ? "Mel (demo owner)" : null,
          createdAt: end,
        });
        if (done) {
          await tx.insert(s.paymentTransactions).values({
            orderId,
            type: "refund",
            method: "mock",
            amount: grossPaid,
            providerRef: `mock_refund_${spec.ref.slice(3)}`,
            note: "Simulated refund.",
            recordedBy: "Mel (demo owner)",
            createdAt: end,
          });
        }
        history.push({
          orderId,
          kind: "payment",
          message: done
            ? `Refund of ${formatMoney(grossPaid)} completed.`
            : `Refund of ${formatMoney(grossPaid)} is being reviewed.`,
          customerVisible: true,
          actorType: "staff",
          actorName: "Demo Florist",
          createdAt: end,
        });
      }
      await tx.insert(s.orderStatusHistory).values(history);

      /* Inventory held by open orders */
      const active = ![
        "COMPLETED",
        "COLLECTED",
        "DELIVERED",
        "CANCELLED",
        "DECLINED",
        "EXPIRED",
      ].includes(spec.status);
      if (active) {
        const needs = new Map<string, number>(Object.entries(size.recipe));
        if (wrap.inventorySku)
          needs.set(wrap.inventorySku, (needs.get(wrap.inventorySku) ?? 0) + 1);
        for (const e of extras) {
          const sku = EXTRAS.find((x) => x.slug === e.slug)!.inventorySku;
          if (sku) needs.set(sku, (needs.get(sku) ?? 0) + e.quantity);
        }
        const held = grossPaid >= deposit.minimumDue;
        for (const [sku, quantity] of needs) {
          const item = INVENTORY.find((it) => it.sku === sku);
          if (!item || ("tracked" in item && item.tracked === false)) continue;
          (held ? committed : reservedHeld).set(
            sku,
            ((held ? committed : reservedHeld).get(sku) ?? 0) + quantity,
          );
          reservations.push({
            orderId,
            itemId: `inv_${sku.toLowerCase()}`,
            quantity,
            status: held ? "committed" : "active",
            expiresAt: held ? null : new Date(now.getTime() + 25 * MIN),
            createdAt: created,
          });
        }
      }

      if (spec.status === "COMPLETED")
        completedOrders.push({ id: orderId, spec, productName: product.name, at: end });

      /* Simulated notifications for the most recent orders */
      if (spec.day >= -2 && grossPaid > 0) {
        await tx.insert(s.notifications).values({
          channel: "whatsapp",
          template: "payment_received",
          orderId,
          recipientMasked: maskPhone(customer.phone),
          status: "simulated",
          preview: `Thank you! We received ${formatMoney(payments[0]!.amount)} for order ${spec.ref}.`,
          createdAt: paidAt,
        });
      }
    }

    /* ── Inventory (after orders so committed stock is consistent) ── */
    await tx.insert(s.inventoryItems).values(
      INVENTORY.map((it) => {
        const c = committed.get(it.sku) ?? 0;
        const r = reservedHeld.get(it.sku) ?? 0;
        // Red roses and ivory wrap are deliberately left low for the dashboard alert.
        const lowExample = it.sku === "ROSE-RED" || it.sku === "WRAP-IVORY";
        const onHand = lowExample
          ? c + r + Math.floor(it.low / 2)
          : Math.max(it.onHand, c + r + it.low + 6);
        return {
          id: `inv_${it.sku.toLowerCase()}`,
          sku: it.sku,
          name: it.name,
          kind: it.kind,
          unit: it.unit,
          onHand,
          committed: c,
          reserved: r,
          lowStockThreshold: it.low,
          tracked: !("tracked" in it && it.tracked === false),
        };
      }),
    );
    if (reservations.length) await tx.insert(s.inventoryReservations).values(reservations);
    await tx.insert(s.inventoryMovements).values(
      INVENTORY.filter((it) => it.kind === "flower").map((it, i) => ({
        itemId: `inv_${it.sku.toLowerCase()}`,
        delta: 40,
        kind: "restock" as const,
        note: "Weekly flower delivery (demonstration).",
        actorName: "Demo Florist",
        createdAt: new Date(today.getTime() - 2 * DAY + i * MIN),
      })),
    );

    /* ── Reviews (illustrative, never genuine endorsements) ── */
    for (const c of completedOrders.slice(0, ILLUSTRATIVE_REVIEWS.length)) {
      const r = ILLUSTRATIVE_REVIEWS[reviewIdx]!;
      const customer = CUSTOMERS[c.spec.customer]!;
      const first = customer.name.split(" ")[0]!;
      await tx.insert(s.reviews).values({
        orderId: c.id,
        productId: `prod_${c.spec.product}`,
        productName: c.productName,
        rating: r.rating,
        body: r.body,
        displayName: `${first} ${customer.name.split(" ").at(-1)![0]}.`,
        status: reviewIdx === 9 ? "pending" : reviewIdx === 8 ? "rejected" : "approved",
        ownerResponse:
          reviewIdx === 1 ? "Thank you — it was a joy to prepare. (Demonstration reply.)" : null,
        isIllustrative: true,
        createdAt: new Date(c.at.getTime() + DAY),
      });
      reviewIdx++;
    }

    /* ── Custom requests & quotations ── */
    const requests = [
      {
        n: 1,
        customer: 3,
        source: "florists_choice",
        occasion: "anniversaries",
        recipientType: "partner",
        colours: ["red", "white"],
        flowers: ["roses", "lilies"],
        budget: nle(900),
        status: "new",
        day: 5,
        instructions: "Twenty-fifth anniversary. Something elegant, not too tall.",
      },
      {
        n: 2,
        customer: 13,
        source: "florists_choice",
        occasion: "sympathy",
        recipientType: "family",
        colours: ["white"],
        flowers: ["lilies"],
        budget: nle(700),
        status: "new",
        day: 2,
        instructions: "For a family friend. Please keep it simple and white.",
      },
      {
        n: 3,
        customer: 7,
        source: "builder",
        occasion: "birthdays",
        recipientType: "friend",
        colours: ["pink", "lavender"],
        flowers: ["roses"],
        budget: nle(650),
        status: "quoted",
        day: 6,
        instructions: "Could you add a few lavender roses around the edge?",
      },
      {
        n: 4,
        customer: 10,
        source: "florists_choice",
        occasion: "congratulations",
        recipientType: "colleague",
        colours: ["yellow", "ivory"],
        flowers: ["roses"],
        budget: nle(500),
        status: "quoted",
        day: 4,
        instructions: "Office presentation — needs to stand in a vase.",
      },
      {
        n: 5,
        customer: 5,
        source: "florists_choice",
        occasion: "graduation",
        recipientType: "family",
        colours: ["mixed"],
        flowers: ["sunflowers"],
        budget: nle(400),
        status: "declined",
        day: -1,
        instructions: "Sunflowers if at all possible.",
      },
    ] as const;
    for (const r of requests) {
      const customer = CUSTOMERS[r.customer]!;
      const id = `req_${r.n}`;
      const createdAt = new Date(now.getTime() - (r.n * 7 + 2) * 60 * MIN);
      await tx.insert(s.customRequests).values({
        id,
        reference: `CR-20${r.n}`,
        customerId: `cust_${r.customer + 1}`,
        purchaser: {
          name: customer.name,
          phone: customer.phone,
          whatsapp: customer.phone,
          email: customer.email,
        },
        source: r.source,
        occasion: r.occasion,
        recipientType: r.recipientType,
        colours: [...r.colours],
        preferredFlowers: [...r.flowers],
        budget: r.budget,
        fulfilment: "collection",
        fulfilmentDate: ymd(new Date(today.getTime() + r.day * DAY)),
        instructions: r.instructions,
        builder:
          r.source === "builder"
            ? {
                stems: [
                  { flower: "roses", colour: "pink", quantity: 6 },
                  { flower: "roses", colour: "lavender", quantity: 3 },
                ],
                wrap: "blush",
                ribbon: "ivory",
              }
            : null,
        status: r.status,
        accessTokenHash: hashToken(demoAccessToken(`CR-20${r.n}`)),
        createdAt,
      });
      if (r.status !== "new") {
        const total = r.budget - nle(50);
        await tx.insert(s.quotations).values({
          id: `quote_${r.n}`,
          requestId: id,
          items: [
            { description: "Bespoke bouquet, designed to your brief", amount: total - nle(60) },
            { description: "Premium wrapping and ribbon", amount: nle(60) },
          ],
          total,
          note:
            r.status === "declined"
              ? "Sunflowers are unavailable this week; we suggested yellow roses instead."
              : "Illustrative quotation prepared for the demonstration.",
          status: r.status === "declined" ? "declined" : "sent",
          validUntil: ymd(new Date(today.getTime() + 3 * DAY)),
          createdBy: "Demo Florist",
          createdAt: new Date(createdAt.getTime() + 40 * MIN),
          respondedAt: r.status === "declined" ? new Date(createdAt.getTime() + 90 * MIN) : null,
        });
      }
    }

    /* ── Content ── */
    await tx.insert(s.articles).values(
      ARTICLES.map((a, i) => {
        const image = img(a.image);
        return {
          id: `article_${i + 1}`,
          slug: a.slug,
          title: a.title,
          excerpt: a.excerpt,
          body: a.body,
          image: image.url,
          imageAlt: a.imageAlt,
          // Photographs are details of the shop's own bouquets used editorially.
          isIllustrative: image.url ? image.illustrative : true,
          relatedProductSlugs: [...a.related],
          readingMinutes: a.readingMinutes,
          seoDescription: a.excerpt,
          status: "published" as const,
          publishedAt: new Date(today.getTime() - (i * 6 + 3) * DAY),
        };
      }),
    );
    await tx.insert(s.promotions).values([
      {
        code: "WELCOME10",
        description: "10% off a first order over NLe 300 (demonstration code)",
        type: "percent",
        value: 10,
        minSubtotal: nle(300),
        usedCount: 1,
      },
      {
        code: "BLOOM50",
        description: "NLe 50 off orders over NLe 600 (demonstration code)",
        type: "fixed",
        value: nle(50),
        minSubtotal: nle(600),
        usageLimit: 100,
      },
      {
        code: "EASTER25",
        description: "Expired seasonal code",
        type: "percent",
        value: 25,
        endsAt: new Date(today.getTime() - 200 * DAY),
        active: false,
      },
    ]);
    await tx.insert(s.announcements).values([
      {
        message: "Order by 2 pm for same-day collection at IMAT Junction",
        linkUrl: "/delivery-information",
        linkLabel: "Delivery & collection",
        sortOrder: 0,
      },
      {
        message: "Sending from abroad? Pay securely online and follow your order home",
        linkUrl: "/journal/send-flowers-to-freetown-from-abroad",
        linkLabel: "How it works",
        sortOrder: 1,
      },
    ]);
    await tx.insert(s.settings).values([
      // Marks the database as demonstration data so `demo:reset` may wipe it.
      { key: DEMO_DATABASE_MARKER, value: true },
      {
        key: "business",
        value: {
          name: siteConfig.name,
          tagline: siteConfig.tagline,
          phone: siteConfig.phoneDisplay,
          whatsapp: siteConfig.whatsappNumber,
          email: "",
          address: siteConfig.address,
        },
      },
      {
        key: "scheduling",
        value: { sameDayCutoffMinutes: 14 * 60, maxAdvanceDays: 60, timezone: "Africa/Freetown" },
      },
      { key: "inventory", value: { mode: "tracked" } },
      {
        key: "notifications",
        value: { whatsapp: false, email: false, sms: false, simulate: true },
      },
    ]);
    await tx.insert(s.auditLogs).values([
      {
        actorId: "user_owner",
        actorName: "Mel (demo owner)",
        actorRole: "owner",
        action: "policy.created",
        entityType: "payment_policy",
        entityId: "policy_v1",
        summary: "Payment policy v1 activated (50% default, 70% custom, 100% same-day).",
        createdAt: new Date(today.getTime() - 60 * DAY),
      },
      {
        actorId: "user_staff",
        actorName: "Demo Florist",
        actorRole: "staff",
        action: "inventory.restock",
        entityType: "inventory",
        entityId: null,
        summary: "Weekly flower delivery recorded.",
        createdAt: new Date(today.getTime() - 2 * DAY),
      },
    ]);
  });
}

/** Settings row naming the database as a real shop, so no demo command will touch it. */
export const SHOP_DATABASE_MARKER = "shop_database";

/**
 * Starting data for a new live shop: the catalogue and operating set-up only. Bouquets and
 * journal articles start as hidden drafts for the owner to check and publish. There are no
 * accounts, customers, orders, payments, reviews or promotion codes. Stock is not counted
 * ("availability" mode) until the owner records real quantities. Expects empty tables.
 */
export async function seedShop(db: Database, now = new Date()): Promise<void> {
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  await db.transaction(async (tx) => {
    await seedCatalogue(tx, today, "draft");
    await tx.insert(s.paymentPolicies).values({
      id: "policy_v1",
      version: 1,
      config: DEMO_POLICY,
      isActive: true,
      note: "Starting values carried over from the demonstration — confirm with the owner before launch.",
      createdBy: "Setup",
      createdAt: now,
    });
    await tx.insert(s.inventoryItems).values(
      INVENTORY.map((it) => ({
        id: `inv_${it.sku.toLowerCase()}`,
        sku: it.sku,
        name: it.name,
        kind: it.kind,
        unit: it.unit,
        onHand: 0,
        committed: 0,
        reserved: 0,
        lowStockThreshold: it.low,
        // Matches the dashboard's "availability" mode: nothing is counted until the owner
        // records real quantities and switches back to tracked stock.
        tracked: false,
      })),
    );
    await tx.insert(s.articles).values(
      ARTICLES.map((a, i) => {
        const image = img(a.image);
        return {
          id: `article_${i + 1}`,
          slug: a.slug,
          title: a.title,
          excerpt: a.excerpt,
          body: a.body,
          image: image.url,
          imageAlt: a.imageAlt,
          isIllustrative: image.url ? image.illustrative : true,
          relatedProductSlugs: [...a.related],
          readingMinutes: a.readingMinutes,
          seoDescription: a.excerpt,
          status: "draft" as const,
        };
      }),
    );
    await tx.insert(s.settings).values([
      { key: SHOP_DATABASE_MARKER, value: true },
      {
        key: "business",
        value: {
          name: siteConfig.name,
          tagline: siteConfig.tagline,
          phone: siteConfig.phoneDisplay,
          whatsapp: siteConfig.whatsappNumber,
          email: "",
          address: siteConfig.address,
        },
      },
      {
        key: "scheduling",
        value: { sameDayCutoffMinutes: 14 * 60, maxAdvanceDays: 60, timezone: "Africa/Freetown" },
      },
      { key: "inventory", value: { mode: "availability" } },
      {
        key: "notifications",
        value: { whatsapp: false, email: false, sms: false, simulate: false },
      },
    ]);
    await tx.insert(s.auditLogs).values({
      actorName: "Setup",
      actorRole: "owner",
      action: "shop.created",
      entityType: "settings",
      entityId: null,
      summary:
        "Shop set up from the starting catalogue: bouquets and articles are drafts; payment policy v1 holds the starting values.",
      createdAt: now,
    });
  });
}
