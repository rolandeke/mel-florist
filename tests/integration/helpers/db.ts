import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, vi } from "vitest";
import { MIGRATIONS_DIR, schema, type Database } from "@/db/client";
import { resetAndSeed } from "@/db/seeds";
import { PRODUCTS } from "@/db/seeds/catalogue";
import { nle } from "@/lib/money";

/**
 * A fixed "now" for every integration test: Wednesday 13 January 2027,
 * 09:00 in Freetown (UTC). The shop is open, same-day ordering has not closed,
 * and only `Date` is faked so database I/O keeps its real timers.
 */
export const NOW = new Date("2027-01-13T09:00:00.000Z");
export const TODAY = "2027-01-13";
/** A weekday comfortably in the future: never same-day, never short of lead time. */
export const FUTURE_DATE = "2027-01-20";

/**
 * The demonstration seed, priced as in the specification's examples (§20.3: Pure Affection Classic
 * NLe 550; roses NLe 70, lilies NLe 90 and baby's breath NLe 60 a stem) rather than at the shop's
 * current price list, so the deposit and checkout tests keep checking the specification's numbers.
 */
export async function seedAtSpecificationPrices(db: Database, now: Date): Promise<void> {
  await resetAndSeed(db, now);
  for (const p of PRODUCTS) {
    for (const v of p.sizes)
      await db
        .update(schema.productVariants)
        .set({ price: nle(v.previousPrice) })
        .where(eq(schema.productVariants.id, `var_${p.slug}_${v.name.toLowerCase()}`));
    await db
      .update(schema.products)
      .set({ basePrice: nle(Math.min(...p.sizes.map((v) => v.previousPrice))) })
      .where(eq(schema.products.id, `prod_${p.slug}`));
  }
  for (const [slug, leones] of [
    ["roses", 70],
    ["lilies", 90],
    ["babys-breath", 60],
  ] as const)
    await db
      .update(schema.flowers)
      .set({ pricePerStem: nle(leones), stemPriceTiers: [] })
      .where(eq(schema.flowers.slug, slug));
}

interface Holder {
  promise?: Promise<Database>;
  close?: () => Promise<void>;
}

/**
 * Gives the test file its own in-memory Postgres (PGlite) with the real
 * migrations and the real demonstration seed at the specification's prices (or the given seed), and installs it as the handle
 * `getDb()` returns. Nothing is written to disk and `.data/pglite` is never opened.
 */
export function installTestDatabase(
  seed: (db: Database, now: Date) => Promise<void> = seedAtSpecificationPrices,
): { db: () => Database } {
  let db: Database | undefined;
  let client: PGlite | undefined;

  beforeAll(async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: NOW });
    client = new PGlite();
    db = drizzle(client, { schema });
    await migrate(db, { migrationsFolder: MIGRATIONS_DIR });
    await seed(db, NOW);
    // `@/db/client` created this holder when it was imported above; getDb() reads from it.
    const holder = (globalThis as unknown as { __melsDb: Holder }).__melsDb;
    holder.promise = Promise.resolve(db);
    holder.close = () => client!.close();
  });

  afterAll(async () => {
    const holder = (globalThis as unknown as { __melsDb: Holder }).__melsDb;
    holder.promise = undefined;
    holder.close = undefined;
    await client?.close();
    vi.useRealTimers();
  });

  return {
    db: () => {
      if (!db) throw new Error("The test database is not ready yet.");
      return db;
    },
  };
}
