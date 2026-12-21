/**
 * Mels' Florist — relational schema (PostgreSQL via Drizzle).
 * One dialect for demo (PGlite) and live (Supabase Postgres).
 * Money columns are integers in minor units of SLE.
 * Documentation + ER diagram: docs/architecture/database-schema.md
 */
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  customType,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import type {
  CardSnapshot,
  CustomisationSnapshot,
  ExtraSnapshot,
  OrderPreferences,
  PurchaserSnapshot,
  RecipientSnapshot,
} from "@/features/orders/domain/types";
import type { PaymentPolicyConfig, PolicySnapshot } from "@/features/deposits/domain/types";

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/* ───────────────────────── Identity ───────────────────────── */

export const users = pgTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  role: text("role").$type<"owner" | "admin" | "staff" | "customer">().notNull(),
  /** scrypt hash; demo accounts only. Live mode uses Supabase Auth (authUserId). */
  passwordHash: text("password_hash"),
  authUserId: text("auth_user_id").unique(),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
});

export const customers = pgTable(
  "customers",
  {
    id: id(),
    userId: text("user_id").references(() => users.id),
    name: text("name").notNull(),
    phone: text("phone").notNull(),
    whatsapp: text("whatsapp"),
    email: text("email"),
    /** Communication preferences: which channels the customer agreed to. */
    notifyWhatsapp: boolean("notify_whatsapp").notNull().default(true),
    notifyEmail: boolean("notify_email").notNull().default(false),
    notifySms: boolean("notify_sms").notNull().default(false),
    marketingOptIn: boolean("marketing_opt_in").notNull().default(false),
    notes: text("notes"),
    createdAt: createdAt(),
  },
  (t) => [index("customers_phone_idx").on(t.phone), index("customers_user_idx").on(t.userId)],
);

export const customerAddresses = pgTable("customer_addresses", {
  id: id(),
  customerId: text("customer_id")
    .notNull()
    .references(() => customers.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  recipientName: text("recipient_name").notNull(),
  phone: text("phone"),
  zoneId: text("zone_id"),
  address: text("address").notNull(),
  landmark: text("landmark"),
  createdAt: createdAt(),
});

/* ───────────────────────── Catalogue ───────────────────────── */

export const categories = pgTable("categories", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  /** Category-specific deposit rule (percent). Null = use default. */
  depositPercent: integer("deposit_percent"),
  sortOrder: integer("sort_order").notNull().default(0),
  active: boolean("active").notNull().default(true),
});

export const occasions = pgTable("occasions", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  image: text("image").notNull(),
  isIllustrative: boolean("is_illustrative").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  active: boolean("active").notNull().default(true),
});

export const inventoryItems = pgTable(
  "inventory_items",
  {
    id: id(),
    sku: text("sku").notNull().unique(),
    name: text("name").notNull(),
    kind: text("kind").$type<"flower" | "wrap" | "ribbon" | "extra" | "other">().notNull(),
    unit: text("unit").notNull().default("stems"),
    onHand: integer("on_hand").notNull().default(0),
    /** Held for orders awaiting payment. */
    reserved: integer("reserved").notNull().default(0),
    /** Allocated to paid orders not yet handed over. */
    committed: integer("committed").notNull().default(0),
    lowStockThreshold: integer("low_stock_threshold").notNull().default(0),
    /** false = availability-only mode (quantities are not enforced). */
    tracked: boolean("tracked").notNull().default(true),
    available: boolean("available").notNull().default(true),
    updatedAt: updatedAt(),
  },
  (t) => [
    check(
      "inventory_non_negative",
      sql`${t.onHand} >= 0 and ${t.reserved} >= 0 and ${t.committed} >= 0`,
    ),
    // Database-level oversell guard for tracked items.
    check(
      "inventory_not_oversold",
      sql`${t.tracked} = false or ${t.onHand} >= ${t.reserved} + ${t.committed}`,
    ),
  ],
);

export const flowers = pgTable("flowers", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  summary: text("summary").notNull().default(""),
  description: text("description").notNull().default(""),
  meanings: jsonb("meanings").$type<string[]>().notNull().default([]),
  suitableOccasions: jsonb("suitable_occasions").$type<string[]>().notNull().default([]),
  colours: jsonb("colours").$type<string[]>().notNull().default([]),
  care: jsonb("care").$type<string[]>().notNull().default([]),
  image: text("image").notNull(),
  isIllustrative: boolean("is_illustrative").notNull().default(true),
  /** Offered in the bouquet builder (with per-stem pricing). */
  builderEnabled: boolean("builder_enabled").notNull().default(false),
  /** Builder colour variants: [{ slug, name, hex, inventorySku }] */
  builderVariants: jsonb("builder_variants")
    .$type<{ slug: string; name: string; hex: string; inventorySku: string | null }[]>()
    .notNull()
    .default([]),
  pricePerStem: integer("price_per_stem").notNull().default(0),
  /** Optional price list by stem count ([{ stems, price }]); overrides the per-stem price. */
  stemPriceTiers: jsonb("stem_price_tiers")
    .$type<{ stems: number; price: number }[]>()
    .notNull()
    .default([]),
  maxStems: integer("max_stems").notNull().default(24),
  published: boolean("published").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const wrapOptions = pgTable("wrap_options", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  hex: text("hex").notNull(),
  accentHex: text("accent_hex"),
  priceDelta: integer("price_delta").notNull().default(0),
  inventorySku: text("inventory_sku"),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const ribbonOptions = pgTable("ribbon_options", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  hex: text("hex").notNull(),
  inventorySku: text("inventory_sku"),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const extras = pgTable(
  "extras",
  {
    id: id(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    image: text("image").notNull(),
    isIllustrative: boolean("is_illustrative").notNull().default(true),
    price: integer("price").notNull().default(0),
    maxQuantity: integer("max_quantity").notNull().default(1),
    /** "card" extras open the greeting-card composer. */
    kind: text("kind").$type<"gift" | "card" | "service">().notNull().default("gift"),
    inventorySku: text("inventory_sku"),
    available: boolean("available").notNull().default(true),
    enabled: boolean("enabled").notNull().default(true),
    featured: boolean("featured").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [check("extras_price_non_negative", sql`${t.price} >= 0 and ${t.maxQuantity} >= 1`)],
);

export const products = pgTable(
  "products",
  {
    id: id(),
    slug: text("slug").notNull().unique(),
    sku: text("sku").notNull().unique(),
    name: text("name").notNull(),
    shortDescription: text("short_description").notNull().default(""),
    description: text("description").notNull().default(""),
    categoryId: text("category_id").references(() => categories.id),
    /** Denormalised lowest available variant price for listing/sorting. */
    basePrice: integer("base_price").notNull().default(0),
    colours: jsonb("colours").$type<string[]>().notNull().default([]),
    styles: jsonb("styles").$type<string[]>().notNull().default([]),
    recipients: jsonb("recipients").$type<string[]>().notNull().default([]),
    /** Allowed wrap / ribbon slugs. Empty = all active options. */
    wrapSlugs: jsonb("wrap_slugs").$type<string[]>().notNull().default([]),
    ribbonSlugs: jsonb("ribbon_slugs").$type<string[]>().notNull().default([]),
    defaultWrap: text("default_wrap"),
    defaultRibbon: text("default_ribbon"),
    personalisable: boolean("personalisable").notNull().default(true),
    leadTimeHours: integer("lead_time_hours").notNull().default(3),
    available: boolean("available").notNull().default(true),
    featured: boolean("featured").notNull().default(false),
    status: text("status").$type<"draft" | "published" | "archived">().notNull().default("draft"),
    /** Product-specific deposit rule (percent). Null = use category/default. */
    depositPercent: integer("deposit_percent"),
    popularity: integer("popularity").notNull().default(0),
    sortOrder: integer("sort_order").notNull().default(0),
    isIllustrative: boolean("is_illustrative").notNull().default(false),
    seoTitle: text("seo_title"),
    seoDescription: text("seo_description"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("products_status_idx").on(t.status, t.sortOrder),
    check(
      "products_deposit_percent_range",
      sql`${t.depositPercent} is null or (${t.depositPercent} > 0 and ${t.depositPercent} <= 100)`,
    ),
  ],
);

export const productImages = pgTable(
  "product_images",
  {
    id: id(),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    alt: text("alt").notNull().default(""),
    isIllustrative: boolean("is_illustrative").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [index("product_images_product_idx").on(t.productId)],
);

export const productVariants = pgTable(
  "product_variants",
  {
    id: id(),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    price: integer("price").notNull(),
    stems: integer("stems"),
    description: text("description").notNull().default(""),
    available: boolean("available").notNull().default(true),
    extraLeadHours: integer("extra_lead_hours").notNull().default(0),
    /** Inventory consumed by one unit: [{ sku, quantity }] */
    recipe: jsonb("recipe").$type<{ sku: string; quantity: number }[]>().notNull().default([]),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [
    index("product_variants_product_idx").on(t.productId),
    check("variant_price_non_negative", sql`${t.price} >= 0`),
  ],
);

export const productOccasions = pgTable(
  "product_occasions",
  {
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    occasionId: text("occasion_id")
      .notNull()
      .references(() => occasions.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.productId, t.occasionId] })],
);

export const productFlowers = pgTable(
  "product_flowers",
  {
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    flowerId: text("flower_id")
      .notNull()
      .references(() => flowers.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.productId, t.flowerId] })],
);

/** Restricts which extras a product offers. No rows = all enabled extras. */
export const productExtras = pgTable(
  "product_extras",
  {
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    extraId: text("extra_id")
      .notNull()
      .references(() => extras.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.productId, t.extraId] })],
);

/* ───────────────────────── Operations ───────────────────────── */

export const inventoryMovements = pgTable(
  "inventory_movements",
  {
    id: id(),
    itemId: text("item_id")
      .notNull()
      .references(() => inventoryItems.id, { onDelete: "cascade" }),
    delta: integer("delta").notNull(),
    kind: text("kind")
      .$type<"restock" | "adjustment" | "spoilage" | "reserve" | "release" | "commit" | "fulfil">()
      .notNull(),
    note: text("note"),
    orderId: text("order_id"),
    actorName: text("actor_name"),
    createdAt: createdAt(),
  },
  (t) => [index("inventory_movements_item_idx").on(t.itemId, t.createdAt)],
);

export const inventoryReservations = pgTable(
  "inventory_reservations",
  {
    id: id(),
    orderId: text("order_id").notNull(),
    itemId: text("item_id")
      .notNull()
      .references(() => inventoryItems.id, { onDelete: "cascade" }),
    quantity: integer("quantity").notNull(),
    status: text("status").$type<"active" | "committed" | "released" | "fulfilled">().notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index("inventory_reservations_order_idx").on(t.orderId),
    index("inventory_reservations_status_idx").on(t.status, t.expiresAt),
    check("reservation_quantity_positive", sql`${t.quantity} > 0`),
  ],
);

export const deliveryZones = pgTable("delivery_zones", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  fee: integer("fee").notNull().default(0),
  expressFee: integer("express_fee").notNull().default(0),
  sameDay: boolean("same_day").notNull().default(true),
  express: boolean("express").notNull().default(false),
  /** Demo zones are unverified until the owner confirms coverage. */
  verified: boolean("verified").notNull().default(false),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const deliverySlots = pgTable("delivery_slots", {
  id: id(),
  label: text("label").notNull(),
  /** Minutes after midnight, Africa/Freetown. */
  startMinutes: integer("start_minutes").notNull(),
  endMinutes: integer("end_minutes").notNull(),
  kind: text("kind").$type<"delivery" | "collection" | "both">().notNull().default("both"),
  capacity: integer("capacity").notNull().default(6),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const businessHours = pgTable("business_hours", {
  /** 0 = Sunday … 6 = Saturday */
  dayOfWeek: integer("day_of_week").primaryKey(),
  open: boolean("open").notNull().default(true),
  opensMinutes: integer("opens_minutes").notNull().default(540),
  closesMinutes: integer("closes_minutes").notNull().default(1080),
});

export const blackoutDates = pgTable("blackout_dates", {
  id: id(),
  date: date("date").notNull().unique(),
  reason: text("reason").notNull().default(""),
  scope: text("scope").$type<"all" | "delivery">().notNull().default("all"),
});

/* ───────────────────────── Commerce ───────────────────────── */

export const orders = pgTable(
  "orders",
  {
    id: id(),
    reference: text("reference").notNull().unique(),
    customerId: text("customer_id")
      .notNull()
      .references(() => customers.id),
    status: text("status").notNull(),
    paymentStatus: text("payment_status").notNull(),
    fulfilment: text("fulfilment").$type<"collection" | "delivery">().notNull(),
    deliveryType: text("delivery_type").$type<"scheduled" | "same_day" | "express">(),
    fulfilmentDate: date("fulfilment_date").notNull(),
    slotId: text("slot_id"),
    slotLabel: text("slot_label").notNull().default(""),
    zoneId: text("zone_id"),
    zoneName: text("zone_name"),
    purchaser: jsonb("purchaser").$type<PurchaserSnapshot>().notNull(),
    recipient: jsonb("recipient").$type<RecipientSnapshot>().notNull(),
    preferences: jsonb("preferences").$type<OrderPreferences>().notNull(),
    /* Immutable financial snapshot (minor units). */
    subtotal: integer("subtotal").notNull(),
    discount: integer("discount").notNull().default(0),
    promoCode: text("promo_code"),
    deliveryFee: integer("delivery_fee").notNull().default(0),
    total: integer("total").notNull(),
    /** Minimum initial payment required to secure the order. */
    minimumDue: integer("minimum_due").notNull(),
    amountPaid: integer("amount_paid").notNull().default(0),
    amountRefunded: integer("amount_refunded").notNull().default(0),
    policySnapshot: jsonb("policy_snapshot").$type<PolicySnapshot>().notNull(),
    /* Guest access */
    accessTokenHash: text("access_token_hash").notNull().unique(),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }).notNull(),
    accessTokenRevoked: boolean("access_token_revoked").notNull().default(false),
    /** When an unpaid order expires and its reservations are released. */
    paymentExpiresAt: timestamp("payment_expires_at", { withTimezone: true }),
    balanceDueAt: timestamp("balance_due_at", { withTimezone: true }),
    isCustom: boolean("is_custom").notNull().default(false),
    quotationId: text("quotation_id"),
    completedPhoto: text("completed_photo"),
    declineReason: text("decline_reason"),
    flaggedForReview: boolean("flagged_for_review").notNull().default(false),
    reviewNote: text("review_note"),
    termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("orders_status_idx").on(t.status),
    index("orders_customer_idx").on(t.customerId),
    index("orders_fulfilment_date_idx").on(t.fulfilmentDate),
    index("orders_created_idx").on(t.createdAt),
    check(
      "orders_amounts_valid",
      sql`${t.subtotal} >= 0 and ${t.discount} >= 0 and ${t.deliveryFee} >= 0 and ${t.total} >= 0
          and ${t.minimumDue} >= 0 and ${t.minimumDue} <= ${t.total}
          and ${t.amountPaid} >= 0 and ${t.amountRefunded} >= 0`,
    ),
  ],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: id(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    /** Nullable so archived catalogue rows never break history. */
    productId: text("product_id").references(() => products.id, { onDelete: "set null" }),
    variantId: text("variant_id"),
    kind: text("kind").$type<"product" | "custom">().notNull().default("product"),
    /* Snapshots — never re-read from the catalogue. */
    name: text("name").notNull(),
    variantName: text("variant_name").notNull().default(""),
    image: text("image"),
    unitPrice: integer("unit_price").notNull(),
    quantity: integer("quantity").notNull(),
    /** (unit price + wrap delta) × quantity + extras. */
    lineTotal: integer("line_total").notNull(),
    lineDiscount: integer("line_discount").notNull().default(0),
    depositPercent: integer("deposit_percent").notNull(),
    depositRule: text("deposit_rule").notNull(),
    customisation: jsonb("customisation").$type<CustomisationSnapshot>().notNull(),
    extras: jsonb("extras").$type<ExtraSnapshot[]>().notNull().default([]),
    card: jsonb("card").$type<CardSnapshot | null>(),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [
    index("order_items_order_idx").on(t.orderId),
    check(
      "order_items_valid",
      sql`${t.quantity} > 0 and ${t.unitPrice} >= 0 and ${t.lineTotal} >= 0`,
    ),
  ],
);

export const orderStatusHistory = pgTable(
  "order_status_history",
  {
    id: id(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    kind: text("kind")
      .$type<"status" | "payment" | "note" | "system">()
      .notNull()
      .default("status"),
    fromStatus: text("from_status"),
    toStatus: text("to_status"),
    message: text("message").notNull(),
    /** Shown on the customer tracking page when true. */
    customerVisible: boolean("customer_visible").notNull().default(false),
    actorType: text("actor_type").$type<"customer" | "staff" | "system">().notNull(),
    actorName: text("actor_name"),
    createdAt: createdAt(),
  },
  (t) => [index("order_history_order_idx").on(t.orderId, t.createdAt)],
);

export const customRequests = pgTable(
  "custom_requests",
  {
    id: id(),
    reference: text("reference").notNull().unique(),
    customerId: text("customer_id")
      .notNull()
      .references(() => customers.id),
    purchaser: jsonb("purchaser").$type<PurchaserSnapshot>().notNull(),
    source: text("source").$type<"florists_choice" | "builder">().notNull(),
    occasion: text("occasion"),
    recipientType: text("recipient_type"),
    colours: jsonb("colours").$type<string[]>().notNull().default([]),
    preferredFlowers: jsonb("preferred_flowers").$type<string[]>().notNull().default([]),
    avoid: text("avoid"),
    budget: integer("budget"),
    fulfilment: text("fulfilment")
      .$type<"collection" | "delivery">()
      .notNull()
      .default("collection"),
    fulfilmentDate: date("fulfilment_date"),
    instructions: text("instructions"),
    /** Private upload path (never served from /public). */
    referenceImage: text("reference_image"),
    builder: jsonb("builder").$type<Record<string, unknown> | null>(),
    status: text("status")
      .$type<"new" | "quoted" | "accepted" | "declined" | "closed">()
      .notNull()
      .default("new"),
    accessTokenHash: text("access_token_hash").notNull().unique(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("custom_requests_status_idx").on(t.status)],
);

export const quotations = pgTable("quotations", {
  id: id(),
  requestId: text("request_id")
    .notNull()
    .references(() => customRequests.id, { onDelete: "cascade" }),
  items: jsonb("items").$type<{ description: string; amount: number }[]>().notNull(),
  total: integer("total").notNull(),
  note: text("note"),
  status: text("status")
    .$type<"sent" | "accepted" | "declined" | "expired">()
    .notNull()
    .default("sent"),
  validUntil: date("valid_until"),
  orderId: text("order_id"),
  createdBy: text("created_by"),
  createdAt: createdAt(),
  respondedAt: timestamp("responded_at", { withTimezone: true }),
});

/* ───────────────────────── Payments ───────────────────────── */

export const paymentPolicies = pgTable("payment_policies", {
  id: id(),
  version: integer("version").notNull().unique(),
  config: jsonb("config").$type<PaymentPolicyConfig>().notNull(),
  isActive: boolean("is_active").notNull().default(false),
  note: text("note"),
  createdBy: text("created_by"),
  createdAt: createdAt(),
});

export const paymentAttempts = pgTable(
  "payment_attempts",
  {
    id: id(),
    reference: text("reference").notNull().unique(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    purpose: text("purpose").$type<"initial" | "balance" | "additional">().notNull(),
    amount: integer("amount").notNull(),
    currency: text("currency").notNull().default("SLE"),
    status: text("status")
      .$type<"CREATED" | "PENDING" | "SUCCEEDED" | "FAILED" | "CANCELLED" | "EXPIRED">()
      .notNull(),
    provider: text("provider").$type<"mock" | "monime">().notNull(),
    providerSessionId: text("provider_session_id"),
    idempotencyKey: text("idempotency_key").notNull().unique(),
    checkoutUrl: text("checkout_url"),
    channel: text("channel"),
    failureReason: text("failure_reason"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("payment_attempts_order_idx").on(t.orderId),
    index("payment_attempts_session_idx").on(t.provider, t.providerSessionId),
    check("payment_attempt_amount_positive", sql`${t.amount} > 0`),
  ],
);

/** The ledger. Rows are append-only; a verified payment is never deleted. */
export const paymentTransactions = pgTable(
  "payment_transactions",
  {
    id: id(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id),
    attemptId: text("attempt_id").references(() => paymentAttempts.id),
    type: text("type").$type<"payment" | "refund">().notNull(),
    /** "offline_*" methods are never recorded with a provider. */
    method: text("method")
      .$type<"mock" | "monime" | "offline_cash" | "offline_mobile_money" | "offline_bank">()
      .notNull(),
    amount: integer("amount").notNull(),
    currency: text("currency").notNull().default("SLE"),
    providerRef: text("provider_ref"),
    note: text("note"),
    recordedBy: text("recorded_by"),
    createdAt: createdAt(),
  },
  (t) => [
    index("payment_transactions_order_idx").on(t.orderId),
    uniqueIndex("payment_transactions_provider_ref_uq").on(t.method, t.providerRef),
    check("payment_transaction_amount_positive", sql`${t.amount} > 0`),
  ],
);

/** Every provider event received, including duplicates and rejects. */
export const paymentEvents = pgTable(
  "payment_events",
  {
    id: id(),
    provider: text("provider").notNull(),
    eventId: text("event_id").notNull(),
    type: text("type").notNull(),
    attemptId: text("attempt_id"),
    orderId: text("order_id"),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    outcome: text("outcome")
      .$type<"applied" | "duplicate" | "ignored" | "flagged" | "rejected">()
      .notNull(),
    note: text("note"),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("payment_events_provider_event_uq").on(t.provider, t.eventId),
    index("payment_events_attempt_idx").on(t.attemptId),
  ],
);

export const refunds = pgTable(
  "refunds",
  {
    id: id(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id),
    amount: integer("amount").notNull(),
    reason: text("reason").notNull(),
    status: text("status")
      .$type<"requested" | "approved" | "completed" | "rejected">()
      .notNull()
      .default("requested"),
    method: text("method"),
    reference: text("reference"),
    requestedBy: text("requested_by"),
    reviewedBy: text("reviewed_by"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("refunds_order_idx").on(t.orderId),
    check("refund_amount_positive", sql`${t.amount} > 0`),
  ],
);

/* ───────────────────────── Content ───────────────────────── */

export const articles = pgTable("articles", {
  id: id(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  excerpt: text("excerpt").notNull().default(""),
  /** Lightweight markdown (headings, paragraphs, lists). */
  body: text("body").notNull().default(""),
  image: text("image").notNull(),
  imageAlt: text("image_alt").notNull().default(""),
  isIllustrative: boolean("is_illustrative").notNull().default(true),
  relatedProductSlugs: jsonb("related_product_slugs").$type<string[]>().notNull().default([]),
  readingMinutes: integer("reading_minutes").notNull().default(3),
  seoTitle: text("seo_title"),
  seoDescription: text("seo_description"),
  status: text("status").$type<"draft" | "published">().notNull().default("draft"),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const reviews = pgTable(
  "reviews",
  {
    id: id(),
    /** One review per completed order. */
    orderId: text("order_id")
      .notNull()
      .unique()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: text("product_id").references(() => products.id, { onDelete: "set null" }),
    productName: text("product_name"),
    rating: integer("rating").notNull(),
    body: text("body").notNull(),
    displayName: text("display_name").notNull(),
    image: text("image"),
    status: text("status")
      .$type<"pending" | "approved" | "rejected">()
      .notNull()
      .default("pending"),
    ownerResponse: text("owner_response"),
    /** Seeded demonstration reviews are illustrative, never real endorsements. */
    isIllustrative: boolean("is_illustrative").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [check("review_rating_range", sql`${t.rating} between 1 and 5`)],
);

export const promotions = pgTable(
  "promotions",
  {
    id: id(),
    code: text("code").notNull().unique(),
    description: text("description").notNull().default(""),
    type: text("type").$type<"percent" | "fixed">().notNull(),
    value: integer("value").notNull(),
    minSubtotal: integer("min_subtotal").notNull().default(0),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    usageLimit: integer("usage_limit"),
    usedCount: integer("used_count").notNull().default(0),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [check("promotion_value_positive", sql`${t.value} > 0`)],
);

export const announcements = pgTable("announcements", {
  id: id(),
  message: text("message").notNull(),
  linkUrl: text("link_url"),
  linkLabel: text("link_label"),
  startsAt: timestamp("starts_at", { withTimezone: true }),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
});

/** Key/value business settings (business profile, appearance, notifications…). */
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<unknown>().notNull(),
  updatedAt: updatedAt(),
});

/* ───────────────────────── Governance ───────────────────────── */

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: id(),
    actorId: text("actor_id"),
    actorName: text("actor_name").notNull(),
    actorRole: text("actor_role").notNull(),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    summary: text("summary").notNull(),
    /** Never contains card messages, addresses or credentials. */
    meta: jsonb("meta").$type<Record<string, unknown>>(),
    createdAt: createdAt(),
  },
  (t) => [index("audit_logs_created_idx").on(t.createdAt)],
);

export const notifications = pgTable(
  "notifications",
  {
    id: id(),
    channel: text("channel").$type<"whatsapp" | "email" | "sms">().notNull(),
    template: text("template").notNull(),
    orderId: text("order_id"),
    /** Masked recipient (e.g. +232 •• ••• 89). */
    recipientMasked: text("recipient_masked").notNull(),
    status: text("status")
      .$type<"simulated" | "queued" | "sending" | "sent" | "failed" | "skipped">()
      .notNull(),
    preview: text("preview").notNull().default(""),
    /** For a message about a custom request (quotation) rather than an order. */
    customRequestId: text("custom_request_id"),
    /** Email delivery: tries so far, the last error (no personal data), when sent, the provider's id. */
    attempts: integer("attempts").notNull().default(0),
    lastError: text("last_error"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    providerMessageId: text("provider_message_id"),
    createdAt: createdAt(),
  },
  (t) => [
    index("notifications_order_idx").on(t.orderId),
    index("notifications_status_idx").on(t.channel, t.status),
  ],
);

/* ───────────────────────── Private uploads ───────────────────────── */

const bytea = customType<{ data: Buffer; driverData: Buffer | Uint8Array }>({
  dataType: () => "bytea",
  fromDriver: (value) => Buffer.from(value),
});

/**
 * Customer reference photos and completed-arrangement photographs, already
 * validated and re-encoded to WebP. Kept in the database so a hosted demo (whose
 * disk is read-only) keeps them, and so they are never publicly addressable:
 * they are served only through authorised routes.
 */
export const privateImages = pgTable("private_images", {
  key: text("key").primaryKey(),
  bytes: bytea("bytes").notNull(),
  createdAt: createdAt(),
});

/**
 * The shop's Instagram connection (one row, id "main"). The access token is a
 * server-only secret: it is never selected by storefront queries.
 */
export const instagramAccount = pgTable("instagram_account", {
  id: text("id").primaryKey(),
  accessToken: text("access_token"),
  /** sha256 of the INSTAGRAM_ACCESS_TOKEN it was seeded from, so a new env token replaces it. */
  seedTokenHash: text("seed_token_hash"),
  tokenRefreshedAt: timestamp("token_refreshed_at", { withTimezone: true }),
  igUserId: text("ig_user_id"),
  username: text("username"),
  syncedAt: timestamp("synced_at", { withTimezone: true }),
  lastError: text("last_error"),
});

/** Recent Instagram posts shown on the homepage, with a copy of each image served by the shop. */
export const instagramPosts = pgTable(
  "instagram_posts",
  {
    id: text("id").primaryKey(),
    permalink: text("permalink").notNull(),
    caption: text("caption"),
    mediaType: text("media_type").notNull(),
    postedAt: timestamp("posted_at", { withTimezone: true }).notNull(),
    image: bytea("image").notNull(),
    fetchedAt: createdAt(),
  },
  (t) => [index("instagram_posts_posted_idx").on(t.postedAt)],
);

/* ───────────────────────── Funeral tributes ───────────────────────── */

/** Made-to-order funeral pieces shown on the Sympathy page. Priced by quotation, never sold from the bag. */
export const tributes = pgTable("tributes", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  /** One line naming the flowers used, e.g. "White roses, lilies and fern." */
  flowers: text("flowers").notNull().default(""),
  published: boolean("published").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/**
 * A tribute's photographs: either a prepared file under public/images (`url`) or a photograph
 * uploaded in the dashboard, re-encoded to WebP and kept here (`image`), served from
 * /tributes/photo/<id>. The shop's own work, so never illustrative.
 */
export const tributeImages = pgTable(
  "tribute_images",
  {
    id: id(),
    tributeId: text("tribute_id")
      .notNull()
      .references(() => tributes.id, { onDelete: "cascade" }),
    url: text("url"),
    image: bytea("image"),
    alt: text("alt").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("tribute_images_tribute_idx").on(t.tributeId, t.sortOrder)],
);
