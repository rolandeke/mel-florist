import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3100);
const baseURL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  timeout: 60_000,
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    { name: "e2e", testDir: "./tests/e2e", use: { ...devices["Desktop Chrome"] } },
    {
      name: "accessibility",
      testDir: "./tests/accessibility",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: `pnpm build && pnpm start --port ${PORT}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
    env: {
      APP_MODE: "demo",
      PAYMENT_MODE: "mock",
      PGLITE_DATA_DIR: ".data/pglite-e2e",
      DEMO_RESET_ON_BOOT: "true",
      SESSION_SECRET: "e2e-only-session-secret-not-for-production-use",
      NEXT_PUBLIC_APP_URL: baseURL,
    },
  },
});
