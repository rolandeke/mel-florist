import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, beforeAll, vi } from "vitest";
import { MIGRATIONS_DIR, schema, type Database } from "@/db/client";
import { resetAndSeed } from "@/db/seeds";

/**
 * A fixed "now" for every integration test: Wednesday 13 January 2027,
 * 09:00 in Freetown (UTC). The shop is open, same-day ordering has not closed,
 * and only `Date` is faked so database I/O keeps its real timers.
 */
export const NOW = new Date("2027-01-13T09:00:00.000Z");
export const TODAY = "2027-01-13";
/** A weekday comfortably in the future: never same-day, never short of lead time. */
export const FUTURE_DATE = "2027-01-20";

interface Holder {
  promise?: Promise<Database>;
  close?: () => Promise<void>;
}

/**
 * Gives the test file its own in-memory Postgres (PGlite) with the real
 * migrations and the real demonstration seed (or the given one), and installs it as the handle
 * `getDb()` returns. Nothing is written to disk and `.data/pglite` is never opened.
 */
export function installTestDatabase(
  seed: (db: Database, now: Date) => Promise<void> = resetAndSeed,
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
