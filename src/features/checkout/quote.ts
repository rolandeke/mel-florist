import "server-only";
import { stemsPrice } from "@/features/pricing/stems";
import { eq } from "drizzle-orm";
import { getDb, schema as s, type DbOrTx } from "@/db/client";
import {
  buildPaymentOptions,
  calculateDeposit,
  type PaymentOption,
} from "@/features/deposits/domain/calculate";
import type { DepositResult, PaymentPolicyConfig } from "@/features/deposits/domain/types";
import type {
  CardSnapshot,
  CustomisationSnapshot,
  ExtraSnapshot,
} from "@/features/orders/domain/types";
import { priceOrder, type Promotion } from "@/features/pricing/domain/pricing";
import { getActivePolicy } from "@/features/settings/service";
import { businessDate } from "@/features/scheduling/domain";
import { formatMoney, type Money } from "@/lib/money";
import { quoteInputSchema, type QuoteInput } from "./schema";

export interface QuotedLine {
  id: string;
  kind: "product" | "custom";
  productId: string | null;
  productSlug: string | null;
  variantId: string | null;
  name: string;
  variantName: string;
  image: string | null;
  unitPrice: Money;
  quantity: number;
  customisation: CustomisationSnapshot;
  extras: ExtraSnapshot[];
  card: CardSnapshot | null;
  lineTotal: Money;
  discount: Money;
  net: Money;
  depositPercent: number;
  depositRule: string;
  leadHours: number;
  /** Problems that block checkout for this line. */
  issues: string[];
  /** Things the customer should know (e.g. a price changed). */
  notices: string[];
  /** Tracked stock this line consumes: sku → quantity. */
  needs: Record<string, number>;
}

export interface Quote {
  lines: QuotedLine[];
  valid: boolean;
  issues: string[];
  subtotal: Money;
  discount: Money;
  promo: { code: string; ok: boolean; message: string } | null;
  fulfilment: "collection" | "delivery";
  zone: {
    id: string;
    slug: string;
    name: string;
    sameDay: boolean;
    express: boolean;
    verified: boolean;
  } | null;
  deliveryFee: Money;
  total: Money;
  sameDay: boolean;
  leadHours: number;
  deposit: DepositResult;
  options: PaymentOption[];
  customRange: { min: Money; max: Money } | null;
  policyVersion: number;
  policy: PaymentPolicyConfig;
}

/**
 * Authoritative pricing of a bag. Everything is re-read from the database:
 * the browser only supplies identifiers, quantities and choices.
 */
export async function quoteCart(raw: QuoteInput, conn?: DbOrTx, now = new Date()): Promise<Quote> {
  const input = quoteInputSchema.parse(raw);
  const db = conn ?? (await getDb());
  const [
    products,
    variants,
    images,
    categories,
    wraps,
    ribbons,
    extras,
    flowers,
    inventory,
    zones,
    policy,
  ] = await Promise.all([
    db.select().from(s.products),
    db.select().from(s.productVariants),
    db.select().from(s.productImages),
    db.select().from(s.categories),
    db.select().from(s.wrapOptions),
    db.select().from(s.ribbonOptions),
    db.select().from(s.extras),
    db.select().from(s.flowers),
    db.select().from(s.inventoryItems),
    db.select().from(s.deliveryZones),
    getActivePolicy(db),
  ]);

  const stock = new Map(inventory.map((i) => [i.sku, i]));
  const remaining = new Map(
    inventory.map((i) => [
      i.sku,
      i.tracked ? i.onHand - i.reserved - i.committed : Number.POSITIVE_INFINITY,
    ]),
  );
  const take = (
    sku: string | null | undefined,
    qty: number,
    needs: Record<string, number>,
  ): boolean => {
    if (!sku) return true;
    const item = stock.get(sku);
    if (!item) return true;
    if (!item.available) return false;
    if (!item.tracked) return true;
    const left = remaining.get(sku) ?? 0;
    if (left < qty) return false;
    remaining.set(sku, left - qty);
    needs[sku] = (needs[sku] ?? 0) + qty;
    return true;
  };

  const lines: (QuotedLine & { productDeposit: number | null; categoryDeposit: number | null })[] =
    [];
  for (const line of input.lines) {
    const issues: string[] = [];
    const notices: string[] = [];
    const needs: Record<string, number> = {};

    const wrap = line.wrap ? wraps.find((w) => w.slug === line.wrap && w.active) : null;
    if (line.wrap && !wrap) issues.push("The selected wrapping is no longer offered.");
    const ribbon = line.ribbon ? ribbons.find((r) => r.slug === line.ribbon && r.active) : null;
    if (line.ribbon && !ribbon) issues.push("The selected ribbon is no longer offered.");

    const lineExtras: ExtraSnapshot[] = [];
    for (const e of line.extras) {
      const extra = extras.find((x) => x.slug === e.slug);
      if (!extra || !extra.enabled || !extra.available) {
        issues.push(`${extra?.name ?? "An extra"} is no longer available.`);
        continue;
      }
      if (e.quantity > extra.maxQuantity) {
        issues.push(`You can add at most ${extra.maxQuantity} × ${extra.name}.`);
        continue;
      }
      if (!take(extra.inventorySku, e.quantity, needs))
        issues.push(`${extra.name} is out of stock.`);
      lineExtras.push({
        id: extra.id,
        slug: extra.slug,
        name: extra.name,
        unitPrice: extra.price,
        quantity: e.quantity,
      });
    }
    const hasCardExtra = lineExtras.some(
      (e) => extras.find((x) => x.slug === e.slug)?.kind === "card",
    );
    const card: CardSnapshot | null = line.card && hasCardExtra ? { ...line.card } : null;

    let name = "Custom bouquet";
    let variantName = "";
    let image: string | null = null;
    let unitPrice = 0;
    let leadHours = 4;
    let productId: string | null = null;
    let variantId: string | null = null;
    let productSlug: string | null = null;
    let productDeposit: number | null = null;
    let categoryDeposit: number | null = null;
    const customisation: CustomisationSnapshot = {
      wrap: wrap ? { slug: wrap.slug, name: wrap.name, priceDelta: wrap.priceDelta } : null,
      ribbon: ribbon ? { slug: ribbon.slug, name: ribbon.name } : null,
      notes: line.notes || null,
    };

    if (line.kind === "product") {
      const product = products.find((p) => p.slug === line.productSlug);
      const variant = variants.find((v) => v.id === line.variantId && v.productId === product?.id);
      if (
        !product ||
        product.status !== "published" ||
        !product.available ||
        !variant ||
        !variant.available
      ) {
        issues.push(`${product?.name ?? "This bouquet"} is no longer available.`);
      }
      if (product && variant) {
        name = product.name;
        variantName = variant.name;
        unitPrice = variant.price;
        productId = product.id;
        variantId = variant.id;
        productSlug = product.slug;
        image =
          images
            .filter((i) => i.productId === product.id)
            .sort((a, b) => a.sortOrder - b.sortOrder)[0]?.url ?? null;
        leadHours = product.leadTimeHours + variant.extraLeadHours;
        productDeposit = product.depositPercent;
        categoryDeposit =
          categories.find((c) => c.id === product.categoryId)?.depositPercent ?? null;
        for (const r of variant.recipe) {
          if (!take(r.sku, r.quantity * line.quantity, needs)) {
            issues.push(
              `${product.name} (${variant.name}) is out of stock in the quantity requested.`,
            );
            break;
          }
        }
        if (line.seenUnitPrice !== undefined && line.seenUnitPrice !== variant.price) {
          notices.push(
            `The price of ${product.name} (${variant.name}) has changed from ${formatMoney(line.seenUnitPrice)} to ${formatMoney(variant.price)}.`,
          );
        }
      }
    } else {
      const stems: NonNullable<CustomisationSnapshot["stems"]> = [];
      // Stems are priced per flower on the total count across its colours (e.g. 6 roses).
      const perFlower = new Map<string, { flower: (typeof flowers)[number]; quantity: number }>();
      for (const st of line.stems) {
        const flower = flowers.find((f) => f.slug === st.flower && f.builderEnabled && f.published);
        const colour = flower?.builderVariants.find((v) => v.slug === st.colour);
        if (!flower || !colour) {
          issues.push("One of the flowers in your design is no longer offered.");
          continue;
        }
        if (!take(colour.inventorySku, st.quantity, needs))
          issues.push(
            `${colour.name} ${flower.name.toLowerCase()} are out of stock in the quantity requested.`,
          );
        stems.push({
          flower: flower.name,
          colour: colour.name,
          quantity: st.quantity,
          unitPrice: flower.pricePerStem,
        });
        const sum = perFlower.get(flower.slug) ?? { flower, quantity: 0 };
        sum.quantity += st.quantity;
        perFlower.set(flower.slug, sum);
      }
      for (const { flower, quantity } of perFlower.values())
        unitPrice += stemsPrice(flower, quantity);
      const totalStems = stems.reduce((n, x) => n + x.quantity, 0);
      if (totalStems < 3) issues.push("A custom bouquet needs at least 3 stems.");
      if (totalStems > 40) issues.push("For more than 40 stems, please send us a custom request.");
      customisation.stems = stems;
      variantName = `${totalStems} stems`;
      name = "Your custom bouquet";
      leadHours = 5;
      if (line.seenUnitPrice !== undefined && line.seenUnitPrice !== unitPrice) {
        notices.push(`The price of your custom bouquet has changed to ${formatMoney(unitPrice)}.`);
      }
    }
    const quantity = line.kind === "product" ? line.quantity : 1;
    if (wrap && !take(wrap.inventorySku, quantity, needs))
      issues.push(`${wrap.name} wrapping is out of stock.`);

    lines.push({
      id: line.id,
      kind: line.kind,
      productId,
      productSlug,
      variantId,
      name,
      variantName,
      image,
      unitPrice,
      quantity,
      customisation,
      extras: lineExtras,
      card,
      lineTotal: 0,
      discount: 0,
      net: 0,
      depositPercent: 0,
      depositRule: "default",
      leadHours,
      issues,
      notices,
      needs,
      productDeposit,
      categoryDeposit,
    });
  }

  /* Promotion */
  let promotion: Promotion | null = null;
  let promo: Quote["promo"] = null;
  if (input.promoCode) {
    const code = input.promoCode.toUpperCase();
    const [row] = await db.select().from(s.promotions).where(eq(s.promotions.code, code)).limit(1);
    const t = now.getTime();
    if (
      !row ||
      !row.active ||
      (row.startsAt && row.startsAt.getTime() > t) ||
      (row.endsAt && row.endsAt.getTime() < t)
    ) {
      promo = { code, ok: false, message: "This code is not valid." };
    } else if (row.usageLimit !== null && row.usedCount >= row.usageLimit) {
      promo = { code, ok: false, message: "This code has been fully redeemed." };
    } else {
      promotion = { code, type: row.type, value: row.value, minSubtotal: row.minSubtotal };
    }
  }

  /* Delivery */
  const issues: string[] = [];
  const zoneRow =
    input.fulfilment === "delivery" && input.zoneSlug
      ? zones.find((z) => z.slug === input.zoneSlug && z.active)
      : null;
  if (input.fulfilment === "delivery" && input.zoneSlug && !zoneRow)
    issues.push("We do not currently deliver to the selected area.");
  let deliveryFee = 0;
  if (zoneRow) {
    if (input.express && !zoneRow.express)
      issues.push("Express delivery is not available for this area.");
    deliveryFee = input.express && zoneRow.express ? zoneRow.expressFee : zoneRow.fee;
  }

  const totals = priceOrder(
    lines.map((l) => ({
      key: l.id,
      unitPrice: l.unitPrice,
      wrapDelta: l.customisation.wrap?.priceDelta ?? 0,
      quantity: l.quantity,
      extras: l.extras,
    })),
    { deliveryFee, promotion },
  );
  if (promotion) {
    promo =
      totals.discount > 0
        ? {
            code: promotion.code,
            ok: true,
            message: `Code applied: ${formatMoney(totals.discount)} off.`,
          }
        : {
            code: promotion.code,
            ok: false,
            message: `Spend ${formatMoney(promotion.minSubtotal)} or more to use this code.`,
          };
  }

  const sameDay = input.date === businessDate(now);
  const deposit = calculateDeposit({
    lines: lines.map((l, i) => ({
      key: l.id,
      label: l.variantName ? `${l.name} (${l.variantName})` : l.name,
      amount: totals.lines[i]!.net,
      productDepositPercent: l.productDeposit,
      categoryDepositPercent: l.categoryDeposit,
      isCustom: l.kind === "custom",
    })),
    deliveryFee,
    sameDay,
    policy: policy.config,
  });
  const quoted: QuotedLine[] = lines.map(
    ({ productDeposit: _p, categoryDeposit: _c, ...l }, i) => ({
      ...l,
      lineTotal: totals.lines[i]!.lineTotal,
      discount: totals.lines[i]!.discount,
      net: totals.lines[i]!.net,
      depositPercent: deposit.lines[i]!.percent,
      depositRule: deposit.lines[i]!.rule,
    }),
  );
  const { options, customRange } = buildPaymentOptions(deposit, policy.config);

  return {
    lines: quoted,
    valid: quoted.length > 0 && issues.length === 0 && quoted.every((l) => l.issues.length === 0),
    issues,
    subtotal: totals.subtotal,
    discount: totals.discount,
    promo,
    fulfilment: input.fulfilment,
    zone: zoneRow
      ? {
          id: zoneRow.id,
          slug: zoneRow.slug,
          name: zoneRow.name,
          sameDay: zoneRow.sameDay,
          express: zoneRow.express,
          verified: zoneRow.verified,
        }
      : null,
    deliveryFee,
    total: totals.total,
    sameDay,
    leadHours: Math.max(0, ...quoted.map((l) => l.leadHours)),
    deposit,
    options,
    customRange,
    policyVersion: policy.version,
    policy: policy.config,
  };
}
