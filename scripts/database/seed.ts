/** Seeds the demo database if it is empty. Demo mode only. */
import { closeDb, getDb } from "@/db/client";
import { isSeeded, resetAndSeed } from "@/db/seeds";
import { assertDemoDatabase } from "./guard";

async function main() {
  await assertDemoDatabase("db:seed");
  const db = await getDb(); // the embedded database seeds itself when empty; a hosted one does not
  if (!(await isSeeded(db))) await resetAndSeed(db);
  console.log((await isSeeded(db)) ? "Demo database is seeded." : "Seeding did not complete.");
  await closeDb();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
