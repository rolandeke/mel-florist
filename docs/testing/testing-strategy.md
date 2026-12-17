# Testing strategy

How the product is meant to be tested, how the suites are organised and how to run them.
Specification: §34 of the
[master implementation prompt](../requirements/master-implementation-prompt.md).

**This document states no results.** The integration, end-to-end and accessibility suites were
still being written when it was prepared. Results belong in the
[section at the end](#results-to-be-filled-from-the-latest-run), filled in from an actual run.

## Layers

| Layer         | Tool                                       | Scope                                                                                                 | Location                              | Command                                            |
| ------------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------- | ------------------------------------- | -------------------------------------------------- |
| Unit          | Vitest (`unit` project)                    | Pure domain logic and small libraries; no database, no network                                        | `tests/unit`                          | `pnpm test`                                        |
| Integration   | Vitest (`integration` project)             | Services against a real embedded Postgres: checkout, payments, transitions, inventory, access control | `tests/integration`, `tests/security` | `pnpm test:integration`                            |
| End-to-end    | Playwright (`e2e` project)                 | Customer and owner journeys in a browser against a production build                                   | `tests/e2e`                           | `pnpm test:e2e`                                    |
| Accessibility | Playwright + axe (`accessibility` project) | Automated accessibility rules on key pages                                                            | `tests/accessibility`                 | `pnpm test:accessibility`                          |
| Static        | ESLint, TypeScript, Prettier               | Lint, types, formatting                                                                               | —                                     | `pnpm lint`, `pnpm typecheck`, `pnpm format:check` |

`pnpm check` runs lint, type check, format check and the **unit** project only. Integration,
end-to-end and accessibility suites are run separately.

## What each layer is for

### Unit — `tests/unit`

Fast, deterministic tests of rules. The intended subjects:

| Subject                 | Module under test                                                                                                |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Money                   | `src/lib/money`                                                                                                  |
| Pricing and promotions  | `src/features/pricing/domain/pricing.ts`                                                                         |
| Deposits                | `src/features/deposits/domain/calculate.ts`                                                                      |
| Order state machine     | `src/features/orders/domain/state-machine.ts`                                                                    |
| Payment event decisions | `src/features/payments/domain/process-event.ts`                                                                  |
| Scheduling              | `src/features/scheduling/domain.ts`                                                                              |
| Flower finder           | `src/features/flower-finder/engine.ts`                                                                           |
| Catalogue filtering     | `src/features/catalogue/filter.ts`                                                                               |
| Tokens and hashing      | `src/lib/security/tokens.ts`                                                                                     |
| Environment validation  | `src/config/env.ts`                                                                                              |
| Monime adapter          | `src/lib/payments/monime.ts` — signature verification and request/response mapping against **stubbed** responses |

Unit tests of the Monime adapter prove that the code matches the documentation it was written
from. They are **not** evidence that the integration works with Monime.

### Integration — `tests/integration`

Each file exercises services through their public functions with a real database, so
transactions, locks and constraints are part of the test.

- `tests/integration/helpers/setup-env.ts` runs before every file. It pins `APP_MODE=demo` and
  `PAYMENT_MODE=mock`, removes `DATABASE_URL` and points the on-disk database setting at a
  temporary folder, so a test can never open the developer's `.data/pglite`.
- `tests/integration/helpers/db.ts` provides the database for a test; `helpers/orders.ts` builds
  orders.
- The project runs in forked processes with longer timeouts (30s per test, 60s per hook).
- Tests in `tests/security` are included in the same project.

Intended subjects: quoting and placing orders, stock at checkout and under competition, starting
payments, provider events (success, duplicates, mismatches, failures, late payments), balance
payments, offline payments, refunds, order transitions and their guards, expiry, policy
immutability, role permissions, sessions, guest tokens, and the demonstration seed.

### End-to-end — `tests/e2e`

Playwright drives a browser through the journeys in specification §34. Files are numbered by
journey (shop to bag, checkout and payments, balance and tracking, finder / builder / custom
request, dashboard, demo-mode safeguards); shared helpers are in `tests/e2e/support`.

How the run is set up (`playwright.config.ts`):

| Aspect      | Setting                                                                                                                          |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Server      | Playwright runs `pnpm build && pnpm start --port 3100` itself                                                                    |
| Environment | Demo mode, simulated payments, its own database folder `.data/pglite-e2e`, `DEMO_RESET_ON_BOOT=true`, a test-only session secret |
| Isolation   | Separate port and database from `pnpm dev`, so both can run at once                                                              |
| Data        | Reseeded each time the server starts                                                                                             |
| Workers     | One — all tests share one embedded database                                                                                      |
| Retries     | None                                                                                                                             |
| Projects    | `e2e` (desktop Chrome), `e2e-mobile` (390 × 844, tests tagged `@mobile`), `accessibility`                                        |
| Artefacts   | HTML report in `playwright-report/`, traces kept on failure in `test-results/`                                                   |

Note that `pnpm test:e2e` runs the `e2e` project only. To run the phone-sized project:
`pnpm exec playwright test --project=e2e-mobile`.

Useful variables: `E2E_PORT`, `E2E_REUSE_SERVER=true` (reuse a server you started with the same
environment), `PW_CHANNEL` (browser channel). If Playwright's Chromium is not installed the
configuration falls back to an installed Google Chrome; otherwise run
`pnpm exec playwright install chromium`.

### Accessibility — `tests/accessibility`

`@axe-core/playwright` scans rendered pages for automatically detectable WCAG issues. Automated
scanning finds only a portion of accessibility problems. It does not replace keyboard testing,
screen-reader testing, zoom and reflow checks, or a review of copy and focus order — those remain
manual and are listed in [test scenarios](test-scenarios.md#manual-checks).

## Coverage

`pnpm test:coverage` runs the unit and integration projects with V8 coverage. Reports: text
summary in the terminal, `coverage/` (HTML and JSON summary).

Measured files: `src/lib/money/**`, `src/features/**/domain/**`, `src/features/**/services/**`.

Thresholds enforced by `vitest.config.ts` (the run fails below them):

| Path                              | Lines | Branches |
| --------------------------------- | ----- | -------- |
| `src/features/deposits/domain/**` | 90%   | 90%      |
| `src/features/orders/domain/**`   | 90%   | —        |
| `src/features/payments/domain/**` | 90%   | —        |
| `src/lib/money/**`                | 90%   | —        |

These are targets configured in the tool, not reported figures.

## Principles

- Rules are tested where they live: a pure function gets a unit test; a transaction gets an
  integration test; a journey gets an end-to-end test. Do not test business rules only through
  the browser.
- Money assertions use exact integers.
- Time is passed in (`now` parameters) rather than read from the clock where the code allows.
- Tests run in demo mode with the simulated provider and never touch a real service.
- A failing test is fixed or the code is fixed. **Never skip or disable a failing test** to make a
  check pass.
- A feature is not "verified" until the relevant suite has been run and the result recorded.

## What automated tests cannot establish here

- That Monime, Supabase Postgres or Supabase Auth work — nothing connects to them.
- That messages reach customers — none are sent.
- Visual quality, real-device behaviour and performance — these need the manual checks and
  measurements in [test scenarios](test-scenarios.md).

## Before a release

1. `pnpm check`
2. `pnpm test:integration`
3. `pnpm test:coverage`
4. `pnpm build`
5. `pnpm test:e2e`, the `e2e-mobile` project, and `pnpm test:accessibility`
6. Manual checks from [test scenarios](test-scenarios.md)
7. Record everything below

## Results (latest run)

Recorded from actual runs on 17 December 2026 on branch `feature/mels-florist-mvp`, from commit
`da32e18` onwards; nothing here is copied from an earlier report.

| Field            | Value                                                                     |
| ---------------- | ------------------------------------------------------------------------- |
| Commit           | `da32e18` (code under test)                                               |
| Date             | 17 December 2026                                                          |
| Node.js / pnpm   | 22.18.0 / 12.29.0                                                         |
| Operating system | macOS 27.2                                                                |
| Browser          | Installed Google Chrome (Playwright's bundled Chromium is not downloaded) |

| Check               | Command                   | Result                        | Notes                                                                                              |
| ------------------- | ------------------------- | ----------------------------- | -------------------------------------------------------------------------------------------------- |
| Lint                | `pnpm lint`               | Pass                          | Run as part of `pnpm check`                                                                        |
| Type check          | `pnpm typecheck`          | Pass                          |                                                                                                    |
| Formatting          | `pnpm format:check`       | Pass                          |                                                                                                    |
| Unit tests          | `pnpm test`               | 246 passed, 0 failed          |                                                                                                    |
| Integration tests   | `pnpm test:integration`   | 250 passed, 0 failed          | Isolated in-memory PGlite per file, real migrations and seed                                       |
| Coverage thresholds | `pnpm test:coverage`      | 496 passed; thresholds met    | 97.5% lines, 93.0% branches over the measured folders                                              |
| Production build    | `pnpm build`              | Pass                          |                                                                                                    |
| End-to-end          | `pnpm test:e2e`           | 27 passed, 0 failed (1.4 min) | 2 setup + 23 desktop + 2 phone (390×844) journeys                                                  |
| Accessibility (axe) | `pnpm test:accessibility` | 53 passed, 0 failed (58 s)    | No serious or critical axe violations; keyboard tests; 320px storefront and 390px dashboard reflow |

| Coverage (from the run)             | Lines | Branches |
| ----------------------------------- | ----- | -------- |
| `src/lib/money/**`                  | 100%  | 100%     |
| `src/features/deposits/domain/**`   | 100%  | 100%     |
| `src/features/orders/domain/**`     | 100%  | 100%     |
| `src/features/payments/domain/**`   | 100%  | 100%     |
| `src/features/orders/services/**`   | 94.2% | 88.3%    |
| `src/features/payments/services/**` | 95.1% | 88.3%    |
| `src/features/checkout/**`          | 96.5% | 88.9%    |

| Manual check                          | Device / width        | Result           | Notes                                                                                                               |
| ------------------------------------- | --------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------- |
| Visual pass, storefront               | 320, 375, 768, 1440px | Pass             | Screenshots in `screenshots/`; stepper overlap at 320px found and fixed                                             |
| Visual pass, dashboard                | 390, 768, 1440px      | Pass             | All 28 pages checked for overflow at 390px; two overview overflows found and fixed; 15 pages now in the reflow test |
| Keyboard-only journey                 | Desktop               | Automated only   | `tests/accessibility/keyboard.spec.ts`                                                                              |
| Screen-reader journey                 | —                     | Not done         | Needs a manual VoiceOver/TalkBack pass                                                                              |
| 200% zoom and 320px reflow            | 320px                 | Pass (automated) | 200% zoom not checked by hand                                                                                       |
| Performance (Lighthouse / Web Vitals) | —                     | Not measured     | No figures are claimed                                                                                              |
