/**
 * Applies pending migrations.
 *  - demo: PGlite migrates automatically when the handle opens.
 *  - live: runs the Drizzle migrator against DATABASE_URL (explicit, never implicit).
 */
import { getEnv } from "@/config/env";
import { MIGRATIONS_DIR, closeDb, getDb } from "@/db/client";

async function main() {
  const env = getEnv();
  if (env.isLive) {
    const { default: postgres } = await import("postgres");
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const { migrate } = await import("drizzle-orm/postgres-js/migrator");
    const client = postgres(env.DATABASE_URL!, { max: 1 });
    await migrate(drizzle(client), { migrationsFolder: MIGRATIONS_DIR });
    await client.end();
  } else {
    await getDb();
    await closeDb();
  }
  console.log(`Migrations applied (${env.APP_MODE}).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
