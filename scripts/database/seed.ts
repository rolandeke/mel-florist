/** Seeds the demo database if it is empty. Demo mode only. */
import { closeDb, getDb } from "@/db/client";
import { isSeeded } from "@/db/seeds";
import { assertDemoDatabase } from "./guard";

async function main() {
  assertDemoDatabase("db:seed");
  const db = await getDb(); // opens PGlite, migrates and seeds when empty
  console.log((await isSeeded(db)) ? "Demo database is seeded." : "Seeding did not complete.");
  await closeDb();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
