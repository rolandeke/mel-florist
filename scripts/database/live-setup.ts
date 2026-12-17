/**
 * Prepares the live shop's database (DATABASE_URL in .env.live): applies migrations, then,
 * if the database is empty, loads the starting catalogue with every bouquet as a hidden draft.
 * No demonstration orders, customers, accounts, reviews or codes. Never deletes anything:
 * a database that already holds data is left unchanged.
 */
import { MIGRATIONS_DIR } from "@/db/client";
import { isDemoDatabase, isSeeded, seedShop } from "@/db/seeds";
import { connectLive, fail, isShopDatabase, liveDatabaseUrl } from "./live-shared";

async function main() {
  const url = liveDatabaseUrl("live:setup");
  const { client, db } = await connectLive(url);
  try {
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const { migrate } = await import("drizzle-orm/postgres-js/migrator");
    await migrate(drizzle(client), { migrationsFolder: MIGRATIONS_DIR });
    console.log("Migrations applied to the live database.");

    if (await isDemoDatabase(db))
      fail("This database holds demonstration data. Use a new, empty database for the live shop.");
    if (await isSeeded(db)) {
      console.log(
        (await isShopDatabase(db))
          ? "The shop is already set up; nothing was changed."
          : "This database already holds data; nothing was changed.",
      );
      return;
    }
    await seedShop(db);
    console.log(
      "Shop set up: starting catalogue loaded with every bouquet and article hidden as a draft.\n" +
        "Next: create your sign-in in Supabase and run `pnpm live:staff` (see docs/deployment/going-live.md).",
    );
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
