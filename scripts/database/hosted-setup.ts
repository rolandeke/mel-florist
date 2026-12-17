/**
 * Prepares a hosted demo database (DEMO_DATABASE_URL, e.g. a Supabase project
 * used by a Vercel preview): applies migrations, then seeds the demonstration
 * data if the database is empty. Never wipes existing data; use
 * `pnpm demo:hosted:reset` for that.
 */
import { getEnv } from "@/config/env";
import { MIGRATIONS_DIR, closeDb, getDb } from "@/db/client";
import { isSeeded, resetAndSeed } from "@/db/seeds";
import { assertDemoDatabase } from "./guard";

async function main() {
  const env = getEnv();
  if (!env.DEMO_DATABASE_URL) {
    console.error(
      "DEMO_DATABASE_URL is not set. Put it in .env.hosted-demo (client site) or .env.hosted-preview (previews); see docs/deployment/hosted-demo.md.",
    );
    process.exit(1);
  }
  const command = process.env.npm_lifecycle_event ?? "demo:hosted:setup";
  await assertDemoDatabase(command);

  const { default: postgres } = await import("postgres");
  const { drizzle } = await import("drizzle-orm/postgres-js");
  const { migrate } = await import("drizzle-orm/postgres-js/migrator");
  const client = postgres(env.DEMO_DATABASE_URL, { max: 1, prepare: false, onnotice: () => {} });
  await migrate(drizzle(client), { migrationsFolder: MIGRATIONS_DIR });
  await client.end();
  const target = command.startsWith("demo:preview") ? "preview" : "client (production)";
  console.log(`Migrations applied to the ${target} demo database.`);

  const db = await getDb();
  if (await isSeeded(db)) {
    console.log("Demonstration data is already present; left unchanged.");
  } else {
    await resetAndSeed(db);
    console.log("Demonstration data seeded (MF-1024 and all demo records).");
  }
  await closeDb();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
