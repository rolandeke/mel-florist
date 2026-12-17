# Mels' Florist Enterprise

Mobile-first florist storefront and owner dashboard for Mels' Florist Enterprise, Valley View
Drive, IMAT Junction, Freetown, Sierra Leone. Tagline: _Say It Beautifully with Flowers_.

**Status: private demonstration MVP.** The application runs entirely on your machine with an
embedded database and simulated payments. It is **not** ready for real customers or real
payments — see [production readiness](docs/deployment/production-readiness.md) and
[known limitations](docs/development/known-limitations.md).

Prices, delivery areas, fees, opening hours, customers and reviews in the demo data are
**illustrative**, not verified business facts.

## What it does

| Area       | Summary                                                                                                                                                               |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Storefront | Catalogue with filters and search, product personalisation (size, wrap, ribbon, extras, greeting card), flower finder, bouquet builder, custom requests, bag          |
| Checkout   | Guest checkout, collection or delivery, date and time slots, promotion codes, **mandatory minimum initial payment** driven by an admin-configurable payment policy    |
| Payments   | Provider interface with a simulated provider (demo) and a Monime adapter (prepared, never exercised, disabled). Idempotent event processing, ledger, refunds workflow |
| Orders     | Explicit order state machine, separate derived payment status, private tracking links, balance payment, post-completion reviews (moderated)                           |
| Dashboard  | Orders, custom requests, deliveries, payments, refunds, reports (CSV export), catalogue, inventory, customers, reviews, promotions, journal, settings, audit log      |
| Demo tools | Demo control panel at `/admin/demo`, demo indicator on every page, `pnpm demo:reset`                                                                                  |

## Quick start

Requirements: Node.js 22 or newer and pnpm (the version is pinned in `package.json`).

```bash
pnpm install
pnpm dev
```

Open <http://localhost:3000>. No `.env` file is needed for the demo: the defaults are
`APP_MODE=demo` and `PAYMENT_MODE=mock`. On first request the embedded database is created at
`.data/pglite`, migrated and seeded automatically.

**Demo sign-in.** The demo accounts (owner, staff, customer) are listed on the sign-in pages
(`/admin/login` and `/login`) while the app is in demo mode. They are defined in
[`src/db/seeds/people.ts`](src/db/seeds/people.ts) and do not exist in live mode.

To return the demo data to its starting point, stop the dev server and run `pnpm demo:reset`,
or use the reset button on `/admin/demo`.

A walkthrough script for presenting the product is in [docs/demo-guide.md](docs/demo-guide.md).

## Scripts

| Command                   | What it runs                                                                       |
| ------------------------- | ---------------------------------------------------------------------------------- |
| `pnpm dev`                | Next.js development server                                                         |
| `pnpm build`              | Production build                                                                   |
| `pnpm start`              | Serve the production build                                                         |
| `pnpm lint`               | ESLint                                                                             |
| `pnpm typecheck`          | `tsc --noEmit`                                                                     |
| `pnpm format`             | Prettier, write                                                                    |
| `pnpm format:check`       | Prettier, check only                                                               |
| `pnpm test`               | Vitest, `unit` project (`tests/unit`)                                              |
| `pnpm test:integration`   | Vitest, `integration` project (`tests/integration`, `tests/security`)              |
| `pnpm test:coverage`      | Unit + integration with V8 coverage and thresholds                                 |
| `pnpm test:e2e`           | Playwright, `e2e` project (builds and starts the app on port 3100)                 |
| `pnpm test:accessibility` | Playwright + axe, `accessibility` project                                          |
| `pnpm db:generate`        | Generate a Drizzle migration into `supabase/migrations` from the schema            |
| `pnpm db:migrate`         | Apply migrations (demo: opens PGlite, which migrates itself; live: `DATABASE_URL`) |
| `pnpm db:seed`            | Seed the demo database if empty. Refuses outside demo mode                         |
| `pnpm demo:reset`         | Wipe and reseed the demo database. Refuses outside demo mode                       |
| `pnpm images:prepare`     | Produce WebP derivatives in `public/images/**` from the crop manifest              |
| `pnpm check`              | `lint` + `typecheck` + `format:check` + `test`                                     |

## Modes

| Mode                      | Database                            | Payments                            | Notes                                                                                                                       |
| ------------------------- | ----------------------------------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `APP_MODE=demo` (default) | PGlite, embedded, at `.data/pglite` | Simulated provider                  | Demo accounts, demo control panel, "Demo" indicator, `noindex`. No real email, SMS, WhatsApp or charges                     |
| `APP_MODE=live`           | Postgres via `DATABASE_URL`         | Monime only (`PAYMENT_MODE=monime`) | Refuses to start if required configuration is missing; no simulated fallback; demo routes return 404. **Not yet verified.** |

Details: [environment variables](docs/deployment/environment-variables.md).

## Project layout

```text
src/app/(storefront)        public site
src/app/(auth)              customer sign-in and registration
src/app/(dashboard)/admin   owner and staff area
src/app/api                 payment return and Monime webhook route handlers
src/features/<domain>       domain logic (pure), services (database), server actions
src/components              UI, by area (ui, layout, products, checkout, orders, admin ...)
src/lib                     money, payments (provider interface + adapters), auth, security, uploads
src/db                      Drizzle schema, database client, demo seeds
src/config                  validated environment and static site defaults
supabase/migrations         SQL migrations generated by Drizzle (used by demo and live)
scripts                     database and image preparation scripts
tests                       unit, integration, security, e2e, accessibility
docs                        documentation (see below)
```

## Documentation

| Topic        | Documents                                                                                                                                                                                                                                                                                                                       |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Start here   | [Setup](docs/development/setup.md) · [Demo guide](docs/demo-guide.md) · [Known limitations](docs/development/known-limitations.md) · [Progress](docs/development/progress.md)                                                                                                                                                   |
| Architecture | [System](docs/architecture/system-architecture.md) · [Application structure](docs/architecture/application-structure.md) · [Data flow](docs/architecture/data-flow.md) · [Database schema](docs/architecture/database-schema.md) · [Technical decisions](docs/architecture/technical-decisions.md)                              |
| Rules        | [Payment and deposit policy](docs/requirements/payment-and-deposit-policy.md) · [Order lifecycle](docs/requirements/order-lifecycle.md) · [Business rules](docs/requirements/business-rules.md) · [Cancellation and refunds](docs/requirements/cancellation-and-refund-policy.md)                                               |
| Requirements | [Product requirements](docs/requirements/product-requirements.md) · [MVP scope](docs/requirements/mvp-scope.md) · [User stories](docs/requirements/user-stories.md) · [Acceptance criteria](docs/requirements/acceptance-criteria.md) · [Roadmap](docs/requirements/future-roadmap.md)                                          |
| Operations   | [Inventory](docs/requirements/inventory-management.md) · [Delivery](docs/requirements/delivery-management.md)                                                                                                                                                                                                                   |
| Security     | [Security requirements](docs/security/security-requirements.md) · [Data privacy](docs/security/data-privacy.md)                                                                                                                                                                                                                 |
| Integrations | [Monime](docs/integrations/monime.md) · [Supabase](docs/integrations/supabase.md) · [Email](docs/integrations/email.md) · [WhatsApp](docs/integrations/whatsapp.md)                                                                                                                                                             |
| Deployment   | [Deployment guide](docs/deployment/deployment-guide.md) · [Environment variables](docs/deployment/environment-variables.md) · [Production readiness](docs/deployment/production-readiness.md)                                                                                                                                   |
| Design       | [Design system](docs/design/design-system.md) · [Colour](docs/design/colour-palette.md) · [Typography](docs/design/typography.md) · [Components](docs/design/component-library.md) · [Responsive](docs/design/responsive-design.md) · [Motion](docs/design/animation-guidelines.md) · [Images](docs/design/image-guidelines.md) |
| Testing      | [Strategy](docs/testing/testing-strategy.md) · [Scenarios](docs/testing/test-scenarios.md)                                                                                                                                                                                                                                      |

The authoritative specification is
[docs/requirements/master-implementation-prompt.md](docs/requirements/master-implementation-prompt.md).
Contributor rules are in [CLAUDE.md](CLAUDE.md) and
[coding standards](docs/development/coding-standards.md).
