/**
 * Runs before every integration test file. Pins the environment to demo mode
 * with the mock payment provider and points the on-disk database setting at a
 * throwaway location, so a test can never open the developer's `.data/pglite`
 * even if it forgot to install the in-memory database first.
 */
import os from "node:os";
import path from "node:path";

process.env.APP_MODE = "demo";
process.env.PAYMENT_MODE = "mock";
process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
process.env.DEMO_RESET_ON_BOOT = "false";
process.env.PGLITE_DATA_DIR = path.join(os.tmpdir(), `mels-florist-vitest-${process.pid}`);
delete process.env.DATABASE_URL;
