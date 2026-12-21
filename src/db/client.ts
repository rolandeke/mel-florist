import "server-only";
import path from "node:path";
import { mkdirSync } from "node:fs";
import type { PgliteDatabase } from "drizzle-orm/pglite";
import { getEnv } from "@/config/env";
import type { Sql } from "postgres";
import { freshPool, type Pool, type PoolSlot } from "./fresh-pool";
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
  /** The hosted (network) pool, replaced after a quiet spell; see ./fresh-pool. */
  hosted?: PoolSlot<Database>;
}
const holder = ((globalThis as unknown as { __melsDb?: Holder }).__melsDb ??= {});

/** A hosted pool unused for longer than this is replaced rather than trusted (see ./fresh-pool). */
const IDLE_LIMIT_MS = 30_000;

export const MIGRATIONS_DIR = path.join(process.cwd(), "supabase", "migrations");

function hostedUrl(): string | undefined {
  const env = getEnv();
  return env.isLive ? env.DATABASE_URL : env.DEMO_DATABASE_URL;
}

function openHosted(url: string): Pool<Database> {
  const env = getEnv();
  let client: Sql | undefined;
  const value = (async () => {
    const { default: postgres } = await import("postgres");
    const { drizzle } = await import("drizzle-orm/postgres-js");
    // Supabase's transaction pooler (Supavisor) rejects pipelined and prepared statements
    // ("invalid message format"), so each connection sends one query at a time.
    client = postgres(url, {
      max: env.isLive ? 10 : 3,
      prepare: false,
      max_pipeline: 1,
      idle_timeout: 20,
      // A new connection that cannot be made fails fast rather than hanging the page.
      connect_timeout: 10,
    });
    return drizzle(client, { schema }) as unknown as Database;
  })();
  value.catch(() => {
    if (holder.hosted?.pool?.value === value) holder.hosted.pool = undefined;
  });
  return {
    value,
    // Queries still running get 10 s to finish; dead sockets are then destroyed, not waited on.
    retire: async () => {
      await value.catch(() => undefined); // still connecting: wait, then close it
      await client?.end({ timeout: 10 }).catch(() => {});
    },
  };
}

async function connect(): Promise<Database> {
  const env = getEnv();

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
  const url = hostedUrl();
  if (url) {
    const slot = (holder.hosted ??= {});
    holder.close = async () => {
      const pool = slot.pool;
      slot.pool = undefined;
      await pool?.retire();
    };
    return freshPool(slot, () => openHosted(url), {
      now: Date.now(),
      idleLimitMs: IDLE_LIMIT_MS,
      onRetire: (idleMs) =>
        console.info(`[db] Opened fresh connections after ${Math.round(idleMs / 1000)} s idle.`),
    });
  }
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
