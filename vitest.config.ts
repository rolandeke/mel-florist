import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

const alias = {
  "@": fileURLToPath(new URL("./src", import.meta.url)),
  "server-only": fileURLToPath(new URL("./tests/fixtures/server-only.ts", import.meta.url)),
};

export default defineConfig({
  resolve: { alias },
  test: {
    coverage: {
      provider: "v8",
      reporter: ["text-summary", "json-summary", "html"],
      include: [
        "src/lib/money/**",
        "src/lib/payments/**",
        "src/lib/security/tokens.ts",
        "src/lib/auth/permissions.ts",
        "src/config/env.ts",
        "src/features/**/domain/**",
        "src/features/**/services/**",
        "src/features/scheduling/**",
        "src/features/flower-finder/engine.ts",
        "src/features/catalogue/filter.ts",
        "src/features/checkout/quote.ts",
        "src/features/checkout/place-order.ts",
        "src/features/inventory/**",
      ],
      exclude: ["**/.gitkeep"],
      thresholds: {
        "src/features/deposits/domain/**": { lines: 90, branches: 90 },
        "src/features/orders/domain/**": { lines: 90 },
        "src/features/payments/domain/**": { lines: 90 },
        "src/lib/money/**": { lines: 90 },
        // Money-critical services, exercised by tests/integration against embedded Postgres.
        "src/features/orders/services/**": { lines: 90 },
        "src/features/payments/services/**": { lines: 90 },
        "src/features/checkout/**": { lines: 90 },
        "src/features/inventory/**": { lines: 90 },
        "src/features/scheduling/domain.ts": { lines: 90, branches: 90 },
      },
    },
    projects: [
      {
        resolve: { alias },
        test: { name: "unit", include: ["tests/unit/**/*.test.ts"], environment: "node" },
      },
      {
        resolve: { alias },
        test: {
          name: "integration",
          include: ["tests/integration/**/*.test.ts", "tests/security/**/*.test.ts"],
          environment: "node",
          setupFiles: ["tests/integration/helpers/setup-env.ts"],
          testTimeout: 30_000,
          hookTimeout: 60_000,
          pool: "forks",
        },
      },
    ],
  },
});
