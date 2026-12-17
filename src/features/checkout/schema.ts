import { z } from "zod";

const text = (max: number) => z.string().trim().max(max);
/** International numbers allowed: optional +, 7–15 digits, common separators. */
export const phoneSchema = z
  .string()
  .trim()
  .max(24)
  .refine(
    (v) =>
      /^\+?[\d\s().-]+$/.test(v) &&
      v.replace(/\D/g, "").length >= 7 &&
      v.replace(/\D/g, "").length <= 15,
    {
      message: "Enter a valid phone number, including the country code if outside Sierra Leone.",
    },
  );

export const CARD_MESSAGE_MAX = 220;
export const cardSchema = z.object({
  design: z.enum(["classic", "blush", "botanical"]).default("classic"),
  recipientName: text(40).default(""),
  message: text(CARD_MESSAGE_MAX).min(1, "Write a short message for the card."),
  senderName: text(40).default(""),
  anonymous: z.boolean().default(false),
});
export type CardInput = z.infer<typeof cardSchema>;

const extrasSchema = z
  .array(z.object({ slug: z.string().max(60), quantity: z.number().int().min(1).max(10) }))
  .max(10)
  .default([]);
const slug = z.string().max(60).nullable().default(null);

export const productLineSchema = z.object({
  kind: z.literal("product"),
  id: z.string().max(64),
  productSlug: z.string().max(80),
  variantId: z.string().max(120),
  quantity: z.number().int().min(1).max(10),
  wrap: slug,
  ribbon: slug,
  extras: extrasSchema,
  card: cardSchema.nullable().default(null),
  notes: text(300).nullable().default(null),
  /** Unit price the customer saw; a mismatch is reported, never silently applied. */
  seenUnitPrice: z.number().int().nonnegative().optional(),
});

export const customLineSchema = z.object({
  kind: z.literal("custom"),
  id: z.string().max(64),
  stems: z
    .array(
      z.object({
        flower: z.string().max(60),
        colour: z.string().max(60),
        quantity: z.number().int().min(1).max(40),
      }),
    )
    .min(1)
    .max(12),
  wrap: slug,
  ribbon: slug,
  extras: extrasSchema,
  card: cardSchema.nullable().default(null),
  notes: text(300).nullable().default(null),
  seenUnitPrice: z.number().int().nonnegative().optional(),
});

export const cartLineSchema = z.discriminatedUnion("kind", [productLineSchema, customLineSchema]);
export type CartLineInput = z.infer<typeof cartLineSchema>;
export type CartLine = z.input<typeof cartLineSchema>;

export const quoteInputSchema = z.object({
  lines: z.array(cartLineSchema).max(20),
  promoCode: text(30).nullable().default(null),
  fulfilment: z.enum(["collection", "delivery"]).default("collection"),
  zoneSlug: slug,
  express: z.boolean().default(false),
  date: z.string().max(10).nullable().default(null),
});
export type QuoteInput = z.input<typeof quoteInputSchema>;

export const checkoutSchema = quoteInputSchema.extend({
  lines: z.array(cartLineSchema).min(1, "Your bag is empty.").max(20),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date."),
  slotId: z.string().min(1, "Choose a time.").max(64),
  purchaser: z.object({
    name: text(80).min(2, "Enter your full name."),
    phone: phoneSchema,
    whatsapp: z.union([phoneSchema, z.literal("")]).default(""),
    email: z
      .union([z.string().trim().email("Enter a valid email address.").max(120), z.literal("")])
      .default(""),
  }),
  recipient: z.object({
    name: text(80).min(2, "Enter the recipient’s name."),
    phone: z.union([phoneSchema, z.literal("")]).default(""),
    address: text(200).default(""),
    landmark: text(160).default(""),
    instructions: text(300).default(""),
    locationPin: text(200).default(""),
  }),
  preferences: z.object({
    hidePrices: z.boolean().default(false),
    unsignedCard: z.boolean().default(false),
    senderPrivate: z.boolean().default(false),
    contactPurchaserFirst: z.boolean().default(false),
  }),
  termsAccepted: z.literal(true, { message: "Please accept the order terms to continue." }),
});
export type CheckoutInput = z.input<typeof checkoutSchema>;
