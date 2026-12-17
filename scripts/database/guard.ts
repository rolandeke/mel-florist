import { existsSync, readFileSync } from "node:fs";
import { getEnv } from "@/config/env";
import { closeDb, getDb, type Database } from "@/db/client";
import { isDemoDatabase, isSeeded } from "@/db/seeds";

/**
 * Destructive demo commands may only ever touch demonstration data. Refuses in
 * live mode, when DATABASE_URL (the live database) is configured, on a
 * production deployment, and — for a hosted demo database — unless that
 * database is empty or carries the marker the demo seed writes.
 */
export async function assertDemoDatabase(command: string): Promise<void> {
  const env = getEnv();
  const reasons: string[] = [];
  if (!env.isDemo) reasons.push(`APP_MODE is "${env.APP_MODE}", not "demo"`);
  if (env.DATABASE_URL) reasons.push("DATABASE_URL is set (a real database is configured)");
  if (process.env.VERCEL_ENV === "production") reasons.push("this is a production deployment");
  if (env.DEMO_DATABASE_URL && sameHostedDatabases())
    reasons.push(
      ".env.hosted-demo and .env.hosted-preview point at the same database; previews must not share the client's demo data",
    );
  if (!reasons.length && env.DEMO_DATABASE_URL) {
    const db = await getDb();
    if ((await seeded(db)) && !(await isDemoDatabase(db)))
      reasons.push("the hosted database holds data that was not created by the demo seed");
    if (reasons.length) await closeDb();
  }
  if (reasons.length) {
    console.error(`Refusing to run ${command}: ${reasons.join("; ")}.`);
    process.exit(1);
  }
}

/** A database whose tables do not exist yet is simply empty. */
async function seeded(db: Database): Promise<boolean> {
  try {
    return await isSeeded(db);
  } catch (err) {
    const code =
      (err as { code?: string; cause?: { code?: string } }).cause?.code ??
      (err as { code?: string }).code;
    if (code === "42P01") return false; // undefined_table
    throw err;
  }
}

/** Reads DEMO_DATABASE_URL from a local env file without exposing it. */
function demoUrlIn(file: string): string | undefined {
  if (!existsSync(file)) return undefined;
  const line = readFileSync(file, "utf8")
    .split(/\r?\n/)
    .find((l) => l.trim().startsWith("DEMO_DATABASE_URL="));
  const value = line
    ?.slice(line.indexOf("=") + 1)
    .trim()
    .replace(/^["']|["']$/g, "");
  return value || undefined;
}

/** True when both hosted demo env files exist and name the same database. */
export function sameHostedDatabases(): boolean {
  const production = demoUrlIn(".env.hosted-demo");
  const preview = demoUrlIn(".env.hosted-preview");
  return Boolean(production && preview && production === preview);
}
