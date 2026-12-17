import "server-only";
import path from "node:path";
import { mkdirSync } from "node:fs";
import type { PgliteDatabase } from "drizzle-orm/pglite";
import { getEnv } from "@/config/env";
import * as schema from "./schema";

/**
 * One database handle for the whole server process.
 *  - demo: PGlite (embedded Postgres) persisted on disk, migrated and seeded
 *          automatically on first use.
 *  - hosted demo (DEMO_DATABASE_URL set, e.g. on Vercel, whose disk is read-only):
 *          a Postgres such as Supabase via postgres-js. Migrate and seed it
 *          explicitly with `pnpm db:migrate` and `pnpm db:seed`.
 *  - live: Supabase Postgres via postgres-js (DATABASE_URL). Migrations are
 *          applied with `pnpm db:migrate`, never implicitly, and nothing is ever seeded.
 * Both drivers expose the same Drizzle query API; the PGlite type is used as
 * the common static type.
 */
export type Database = PgliteDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
export type DbOrTx = Database | Tx;

interface Holder {
  promise?: Promise<Database>;
  close?: () => Promise<void>;
}
const holder = ((globalThis as unknown as { __melsDb?: Holder }).__melsDb ??= {});

export const MIGRATIONS_DIR = path.join(process.cwd(), "supabase", "migrations");

async function connect(): Promise<Database> {
  const env = getEnv();
  const hostedUrl = env.isLive ? env.DATABASE_URL : env.DEMO_DATABASE_URL;
  if (hostedUrl) {
    const { default: postgres } = await import("postgres");
    const { drizzle } = await import("drizzle-orm/postgres-js");
    if (!env.isLive && !env.VERCEL)
      console.warn(
        "[mels] Using the hosted demo database (DEMO_DATABASE_URL), not the embedded one. Changes made here appear on every site that shares it.",
      );
    // Supabase's transaction pooler (Supavisor) rejects pipelined and prepared statements
    // ("invalid message format"), so each connection sends one query at a time.
    const client = postgres(hostedUrl, {
      max: env.isLive ? 10 : 3,
      prepare: false,
      max_pipeline: 1,
      idle_timeout: 20,
    });
    holder.close = () => client.end();
    return drizzle(client, { schema }) as unknown as Database;
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const dataDir = path.resolve(process.cwd(), env.PGLITE_DATA_DIR);
  mkdirSync(dataDir, { recursive: true });
  const client = new PGlite(dataDir);
  holder.close = () => client.close();
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: MIGRATIONS_DIR });

  const { isSeeded, resetAndSeed } = await import("./seeds");
  if (env.DEMO_RESET_ON_BOOT || !(await isSeeded(db))) {
    await resetAndSeed(db);
  }
  return db;
}

export function getDb(): Promise<Database> {
  holder.promise ??= connect().catch((err) => {
    holder.promise = undefined;
    throw err;
  });
  return holder.promise;
}

export async function closeDb(): Promise<void> {
  await holder.close?.();
  holder.promise = undefined;
  holder.close = undefined;
}

export { schema };
