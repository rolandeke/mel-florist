# Mels' Florist Enterprise — project guide

**Start of every session:** read this file, then `docs/development/progress.md` (continuation
point), and consult `docs/requirements/master-implementation-prompt.md` (authoritative spec)
for any section you are about to work on.

## Product

Mobile-first florist storefront + owner dashboard for Mels' Florist Enterprise,
Valley View Drive, IMAT Junction, Freetown, Sierra Leone (WhatsApp +232 73 693255).
Tagline: "Say It Beautifully with Flowers". Customers: Freetown locals and the diaspora
sending gifts home. Currently a **private demo MVP** — never show the private commercial
arrangement (free first-year service) on the storefront.

## Stack

Next.js App Router · React · TypeScript strict · pnpm · Tailwind v4 + CSS custom properties ·
Radix primitives · Motion · Lucide · React Hook Form + Zod · Zustand (UI/cart state only) ·
Drizzle ORM on Postgres (PGlite embedded in demo, Supabase Postgres in live) · Vitest ·
Playwright + axe · Sharp (image prep).

## Commands

`pnpm dev` · `pnpm build` · `pnpm start` · `pnpm check` (lint + typecheck + format:check + test) ·
`pnpm test` / `test:coverage` / `test:integration` / `test:e2e` / `test:accessibility` ·
`pnpm db:generate` / `db:migrate` / `db:seed` · `pnpm demo:reset` (demo only) · `pnpm images:prepare`.

## Architecture (modular monolith)

- `src/app/(storefront)` public site · `src/app/(auth)` login/register · `src/app/(dashboard)/admin` owner area · `src/app/api` webhooks/route handlers.
- `src/features/<domain>/` — `domain/` (pure TS, no React/DB), `services/` (use-cases, DB via repositories), `actions.ts` (server actions), `components/`.
- `src/lib/money` integer minor units · `src/lib/payments` provider interface + Mock/Monime adapters (server-only) · `src/lib/auth` · `src/config/env.ts` (Zod-validated env, fail closed in live).
- `src/db/schema` Drizzle pg schema (single dialect for demo + live) · `src/db/repositories` · `src/db/seeds`.
- **Never put pricing, deposit or status-transition logic in React components.** UI shows estimates; the server recomputes and is authoritative.

## Money, deposits, payments — invariants

- Amounts are integers in minor units (cents of SLE); display as `NLe 1,200`. No floats in financial code.
- A **minimum initial payment is mandatory**. Percentages live in the DB payment policy (admin-configurable at `/admin/settings/payments`), never hardcoded in UI. Demo defaults: 50% default, 70% custom bouquets, 100% same-day, delivery fee fully upfront.
- Deposit algorithm: highest applicable % per line → ceil per line → + upfront charges → min floor → cap at total → minus verified payments. Details: `docs/requirements/payment-and-deposit-policy.md`.
- Each order stores an **immutable policy snapshot**; policy changes affect new orders only.
- Order status and payment status are separate state machines (`docs/requirements/order-lifecycle.md`). No AWAITING_CONFIRMATION before verified deposit; no CONFIRMED below minimum; no PREPARING before CONFIRMED; no dispatch/collection with a balance where settlement is required. Enforced server-side in transactions.
- Payment events are idempotent, amount/currency/order verified, never silently discarded; discrepancies are flagged. A browser redirect is never proof of payment. A failed balance payment never erases a deposit.
- Offline payments need permission + reason + audit entry and are never recorded as Monime.

## Monime

Only behaviour confirmed in `docs/integrations/monime.md` may be implemented. Adapter is server-only;
secrets never in `NEXT_PUBLIC_*`, logs, responses or git. Live payments stay disabled
(`ENABLE_LIVE_PAYMENTS=false`) until explicitly authorised.

## Modes

- `APP_MODE=demo` (default): PGlite at `.data/pglite`, MockPaymentProvider, demo logins, demo control panel `/admin/demo`, "Demo" indicator, noindex. No real email/SMS/WhatsApp/charges.
- `APP_MODE=live`: requires DB, auth, Monime, webhook, storage secrets; fails closed; **no** mock fallback; demo routes/controls return 404.

## Auth & security

Roles: owner, admin, staff, customer, guest. Every admin server action checks permission server-side.
Customers only see their own resources. Guest tracking uses hashed high-entropy tokens (order reference
alone grants nothing). Validate all input with Zod; validate uploads by type/size/content; no PII or
payment data in logs. See `docs/security/security-requirements.md`.

## Design

Direction: **modern romantic editorial florist**. Tokens in `src/styles/globals.css`
(burgundy #780F2B, deep wine #4C1020, blush #F4DDE2, ivory #FCF9F5, gold #C69C52 accents only,
green #49634B for success/availability, charcoal #292426). Fonts: Cormorant Garamond (display,
selective italics), DM Sans (UI), Allura (card accent only). Moderate radii, thin borders, few
shadows, no emoji icons, not a SaaS look on the storefront. References: `docs/design/mockups/**`
(art direction only — never embed; mockup 07's "pay at pickup" is superseded by the deposit rule;
mockup 02 is missing — it duplicates 08). Design docs: `docs/design/design-system.md`.

## Images

Originals in `mels reference images/` are read-only and gitignored. Derivatives are produced by
`scripts/images/prepare.ts` (crop manifest → `public/images/**`) and committed. Never retouch out
owner watermarks. AI-generated images are **illustrative**: flagged in data (`isIllustrative`) and
in `docs/design/asset-inventory.md`; never present them as verified stock. No remote/hotlinked images.

## Content honesty

Do not fabricate founding dates, awards, staff, statistics, verified prices, delivery coverage,
map coordinates or genuine reviews. Demo reviews/prices/zones are labelled illustrative.

## Standards

TS strict, no `any` in domain code, named exports, Zod at boundaries, Server Components by default,
client components only for interaction. British English copy. WCAG 2.2 AA, 44px touch targets,
`prefers-reduced-motion` respected. Mobile-first; test 320–1920px.

## Testing

Vitest for domain/services (≥90% lines on money/deposits/orders/payments, ≥90% branches on deposits);
Playwright for journeys in spec §34; axe for accessibility. Never disable a failing test.

## Git & safety

Branch `feature/mels-florist-mvp` (base `develop`). Conventional commits. No push, deploy, paid
infrastructure or destructive git without explicit authorisation. No secrets in the repo.

## Definition of done

Spec §42. A feature is done when it works end-to-end in the browser (mobile + desktop), is covered
by meaningful tests where it holds business logic, `pnpm check` and `pnpm build` pass, and
`docs/development/progress.md` is updated.
