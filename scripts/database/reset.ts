/** Wipes and reseeds the embedded demo database. Demo mode only. */
import { closeDb, getDb } from "@/db/client";
import { resetAndSeed } from "@/db/seeds";
import { assertDemoDatabase } from "./guard";

async function main() {
  await assertDemoDatabase(process.env.npm_lifecycle_event ?? "demo:reset");
  const db = await getDb();
  await resetAndSeed(db);
  await closeDb();
  console.log("Demo data reset. MF-1024 and all demonstration records restored.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
