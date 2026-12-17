import { existsSync } from "node:fs";
import { chromium, defineConfig, devices } from "@playwright/test";

/**
 * End-to-end and accessibility suites run against their OWN production server
 * on port 3100 with their OWN embedded database (.data/pglite-e2e). They never
 * touch the development server on port 3000 or its database (.data/pglite):
 * PGlite is single-process, so the two must not share a directory.
 *
 * `next build` writes to .next while `next dev` uses .next/dev, so building
 * here is safe while a development server is running (Next.js 16).
 *
 * The host is `localhost`, not 127.0.0.1: the payment return route redirects to
 * the server's own host name, and guest-order cookies are host-scoped.
 */
const PORT = Number(process.env.E2E_PORT ?? 3100);
const baseURL = `http://localhost:${PORT}`;

/** Fall back to the installed Google Chrome when Playwright's own Chromium has not been downloaded. */
const channel =
  process.env.PW_CHANNEL ?? (existsSync(chromium.executablePath()) ? undefined : "chrome");

const desktop = { ...devices["Desktop Chrome"], channel };
const mobile = {
  ...devices["Desktop Chrome"],
  channel,
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
};

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  // One worker: every test shares the single embedded database.
  workers: 1,
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  timeout: 90_000,
  expect: { timeout: 10_000 },
  use: { baseURL, trace: "retain-on-failure", locale: "en-GB", actionTimeout: 15_000 },
  projects: [
    // Runs first: tops up the demo stock the journeys consume (see the file for why).
    { name: "setup", testDir: "./tests/e2e/support", testMatch: /.*\.setup\.ts/, use: desktop },
    { name: "e2e", testDir: "./tests/e2e", dependencies: ["setup"], use: desktop },
    {
      name: "e2e-mobile",
      testDir: "./tests/e2e",
      testMatch: /(01-shop-to-bag|02-checkout-payments)\.spec\.ts/,
      grep: /@mobile/,
      dependencies: ["setup"],
      use: mobile,
    },
    {
      name: "accessibility",
      testDir: "./tests/accessibility",
      dependencies: ["setup"],
      use: desktop,
    },
  ],
  webServer: {
    command: `pnpm build && pnpm start --port ${PORT}`,
    url: baseURL,
    // A fresh server reseeds the e2e database on boot (DEMO_RESET_ON_BOOT), so
    // every run starts from known demo data. Set E2E_REUSE_SERVER=true to reuse
    // a server you started yourself with the same environment while iterating.
    reuseExistingServer: process.env.E2E_REUSE_SERVER === "true",
    timeout: 300_000,
    env: {
      APP_MODE: "demo",
      PAYMENT_MODE: "mock",
      PGLITE_DATA_DIR: ".data/pglite-e2e",
      // Always the embedded test database: an empty value here wins over any
      // DEMO_DATABASE_URL or DATABASE_URL in .env.local, so tests never write
      // to a hosted demo (such as the client's site).
      DEMO_DATABASE_URL: "",
      DATABASE_URL: "",
      DEMO_RESET_ON_BOOT: "true",
      SESSION_SECRET: "e2e-only-session-secret-not-for-production-use",
      NEXT_PUBLIC_APP_URL: baseURL,
    },
  },
});
