/**
 * Shared by the live-shop commands. They read process.env directly rather than the app's
 * validated config, so the database can be prepared before the Monime keys exist.
 */
import { existsSync, readFileSync } from "node:fs";
import type { Database } from "@/db/client";
import { schema } from "@/db/client";
import { SHOP_DATABASE_MARKER } from "@/db/seeds";
import { eq } from "drizzle-orm";

export function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

/** The live DATABASE_URL, after checking it is not one of the demo databases. */
export function liveDatabaseUrl(command: string): string {
  if (process.env.APP_MODE !== "live")
    fail(`Refusing to run ${command}: APP_MODE must be "live" in .env.live.`);
  const url = process.env.DATABASE_URL;
  if (!url) fail(`Refusing to run ${command}: DATABASE_URL is not set in .env.live.`);
  for (const file of [".env.hosted-demo", ".env.hosted-preview"]) {
    const demoUrl = readKey(file, "DEMO_DATABASE_URL");
    if (demoUrl && sameDatabase(url, demoUrl))
      fail(`Refusing to run ${command}: DATABASE_URL is the demo database named in ${file}.`);
  }
  return url;
}

/** Same server, user (Supabase pooler users carry the project) and database name. */
export function sameDatabase(a: string, b: string): boolean {
  try {
    const key = (u: URL) => `${u.username}@${u.hostname}:${u.port || "5432"}${u.pathname}`;
    return key(new URL(a)) === key(new URL(b));
  } catch {
    return a === b;
  }
}

function readKey(file: string, key: string): string | undefined {
  if (!existsSync(file)) return undefined;
  const line = readFileSync(file, "utf8")
    .split("\n")
    .find((l) => l.startsWith(`${key}=`));
  const value = line
    ?.slice(key.length + 1)
    .trim()
    .replace(/^["']|["']$/g, "");
  return value || undefined;
}

export async function connectLive(url: string) {
  const { default: postgres } = await import("postgres");
  const { drizzle } = await import("drizzle-orm/postgres-js");
  const client = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
  const db = drizzle(client, { schema }) as unknown as Database;
  return { client, db };
}

export async function isShopDatabase(db: Database): Promise<boolean> {
  const rows = await db
    .select({ key: schema.settings.key })
    .from(schema.settings)
    .where(eq(schema.settings.key, SHOP_DATABASE_MARKER))
    .limit(1);
  return rows.length > 0;
}
