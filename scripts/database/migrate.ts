/**
 * Applies pending migrations.
 *  - demo (embedded): PGlite migrates automatically when the handle opens.
 *  - hosted demo / live: runs the Drizzle migrator against DEMO_DATABASE_URL or
 *    DATABASE_URL respectively (explicit, never implicit).
 */
import { getEnv } from "@/config/env";
import { MIGRATIONS_DIR, closeDb, getDb } from "@/db/client";

async function main() {
  const env = getEnv();
  const url = env.isLive ? env.DATABASE_URL : env.DEMO_DATABASE_URL;
  if (url) {
    const { default: postgres } = await import("postgres");
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const { migrate } = await import("drizzle-orm/postgres-js/migrator");
    const client = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
    await migrate(drizzle(client), { migrationsFolder: MIGRATIONS_DIR });
    await client.end();
  } else {
    await getDb();
    await closeDb();
  }
  const target = env.isLive
    ? "live database"
    : url
      ? "hosted demo database"
      : "embedded demo database";
  console.log(`Migrations applied to the ${target}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
