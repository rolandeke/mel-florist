import { count, eq, ne } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { schema as s } from "@/db/client";
import { isDemoDatabase, isSeeded, seedShop } from "@/db/seeds";
import { loadCatalogue } from "@/features/catalogue/queries";
import { loadSettings } from "@/features/settings/service";
import { installTestDatabase } from "./helpers/db";

const { db } = installTestDatabase(seedShop);

const rows = async (table: Parameters<ReturnType<ReturnType<typeof db>["select"]>["from"]>[0]) =>
  (await db().select({ n: count() }).from(table))[0]!.n;

describe("a new live shop", () => {
  it("starts with the catalogue, every bouquet and article hidden as a draft", async () => {
    expect(await rows(s.products)).toBe(12);
    expect(await rows(s.productVariants)).toBeGreaterThan(12);
    expect(
      await db()
        .select({ id: s.products.id })
        .from(s.products)
        .where(ne(s.products.status, "draft")),
    ).toEqual([]);
    expect(
      await db()
        .select({ id: s.articles.id })
        .from(s.articles)
        .where(ne(s.articles.status, "draft")),
    ).toEqual([]);
    expect((await loadCatalogue()).products).toEqual([]);
    expect(await rows(s.deliveryZones)).toBe(10);
    expect(await rows(s.extras)).toBeGreaterThan(0);
  });

  it("holds no demonstration people, orders, payments, reviews or codes", async () => {
    for (const table of [
      s.users,
      s.customers,
      s.orders,
      s.paymentAttempts,
      s.paymentTransactions,
      s.reviews,
      s.customRequests,
      s.promotions,
      s.announcements,
      s.notifications,
      s.inventoryMovements,
    ])
      expect(await rows(table)).toBe(0);
  });

  it("is marked as a real shop, not demonstration data", async () => {
    expect(await isSeeded(db())).toBe(true);
    expect(await isDemoDatabase(db())).toBe(false);
    const [marker] = await db()
      .select()
      .from(s.settings)
      .where(eq(s.settings.key, "shop_database"));
    expect(marker?.value).toBe(true);
  });

  it("does not count stock until the owner records it, and simulates no messages", async () => {
    const settings = await loadSettings(db());
    expect(settings.inventory.mode).toBe("availability");
    expect(settings.notifications.simulate).toBe(false);
    const stock = await db()
      .select({ onHand: s.inventoryItems.onHand, tracked: s.inventoryItems.tracked })
      .from(s.inventoryItems);
    expect(stock.length).toBeGreaterThan(0);
    expect(stock.every((i) => i.onHand === 0 && !i.tracked)).toBe(true);
  });

  it("lets a bouquet be ordered once the owner publishes it", async () => {
    await db()
      .update(s.products)
      .set({ status: "published" })
      .where(eq(s.products.slug, "blush-whisper"));
    const product = (await loadCatalogue()).products.find((p) => p.slug === "blush-whisper");
    expect(product?.available).toBe(true);
  });

  it("starts payment policy version 1 with the starting values", async () => {
    const [policy] = await db().select().from(s.paymentPolicies);
    expect(policy).toMatchObject({ version: 1, isActive: true });
  });
});
