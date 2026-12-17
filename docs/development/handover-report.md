# Handover report — Mels' Florist Enterprise demonstration MVP

Date: 17 December 2026 · Branch: `feature/mels-florist-mvp` (not pushed) · Structure follows spec §43.

## How to read this report

Every status below is one of:

| Label                            | Meaning                                                                                        |
| -------------------------------- | ---------------------------------------------------------------------------------------------- |
| **Implemented and verified**     | Built, exercised end to end in a browser and/or by automated tests on this branch              |
| **Simulated**                    | Works in demo mode against a stand-in (payments, messages); no real external service is called |
| **Needs external configuration** | Code exists but has never run against the real service                                         |
| **Deferred**                     | Not built; listed so nobody assumes it exists                                                  |

Nothing simulated is described as live, and nothing untested is described as verified.

## 1. Executive summary

A complete, connected demonstration of the shop: a mobile-first storefront where a customer can
choose, personalise and pay a deposit for a bouquet, and an owner dashboard where the florist can
see who has paid, confirm, prepare and hand over orders. The mandatory minimum initial payment is
enforced on the server at every step, its percentages are set by the owner, and each order keeps an
immutable copy of the terms it was placed under.

Payments are simulated (no real money moves) and messages are recorded rather than sent. The demo
runs on an embedded database with fictional data and a one-command reset. Automated checks: 246 unit
tests, 250 integration tests, 27 end-to-end browser journeys and 53 accessibility checks, all passing.
Performance has not been measured.

## 2. Implemented features

| Area                                                                                 | Status                   | Notes                                                                      |
| ------------------------------------------------------------------------------------ | ------------------------ | -------------------------------------------------------------------------- |
| Homepage, shop with filters, occasions, product pages                                | Implemented and verified | Real cropped photos for 10 products                                        |
| Personalisation: size, wrap, ribbon, extras, card with live preview                  | Implemented and verified | English and Krio message suggestions                                       |
| Bag and favourites                                                                   | Implemented and verified | Bag and favourites kept on the device                                      |
| Checkout: collection or delivery, zones, dates and times, surprise options           | Implemented and verified | Same-day requires payment in full                                          |
| Minimum initial payment, pay in full or custom amount                                | Implemented and verified | Server recomputes; below-minimum amounts refused                           |
| Payment outcomes: success, decline, cancel, pending, expiry, wrong amount, duplicate | Simulated                | Through the same event pipeline a real provider would use                  |
| Order confirmation, private tracking link, balance payment                           | Implemented and verified | A failed balance payment never erases the deposit                          |
| Flower finder (5 questions, budget-safe suggestions)                                 | Implemented and verified | Rule-based; no paid AI                                                     |
| Design-your-own bouquet builder                                                      | Implemented and verified | Custom-bouquet minimum (70%) applies                                       |
| Florist's Choice requests, quotation, acceptance                                     | Implemented and verified | Nothing charged until the customer accepts                                 |
| Customer accounts (optional)                                                         | Implemented and verified | Customers see only their own orders                                        |
| Owner dashboard: overview, orders, lifecycle actions                                 | Implemented and verified | Phone-friendly; checked at 390px                                           |
| Offline payments with reason and audit entry                                         | Implemented and verified | Never recorded as a provider payment                                       |
| Refund requests and resolution                                                       | Simulated (the transfer) | Opened automatically when a paid order is cancelled or declined            |
| Payment policy settings with versioning                                              | Implemented and verified | Changes apply to new orders only                                           |
| Catalogue, inventory, customers, reviews, promotions, journal, reports, audit log    | Implemented              | Rendered and read paths checked; not every save path was exercised by hand |
| Content pages (about, contact, FAQ, delivery, flower guide, journal, policies)       | Implemented              | Policies are drafts for legal review                                       |
| Demo control panel and reset                                                         | Implemented and verified | Unavailable in live mode                                                   |
| Notifications (WhatsApp, email, SMS)                                                 | Simulated                | Recorded only; WhatsApp is click-to-chat links                             |

## 3. Final technology stack

Next.js 16.5 (App Router) · React 19.3 · TypeScript 6.0 (strict) · Tailwind CSS 4.3 · Radix UI ·
Lucide · Zustand (bag and UI state only) · Zod 4 · Drizzle ORM 0.45 on PostgreSQL (PGlite 0.6
embedded in demo; postgres-js for Supabase in live) · jose (sessions) · Sharp (images) · Vitest 5 ·
Playwright 1.66 with axe-core · pnpm 12 on Node 22.

## 4. Application architecture

A modular monolith. Routes live in `src/app` (storefront, auth, dashboard, API). Each business area
in `src/features/<area>` has pure `domain/` logic, `services/` that use the database, and server
actions. Money, payments, auth, security and uploads are shared libraries in `src/lib`. Pricing,
deposit and status rules never live in React components. See
[system architecture](../architecture/system-architecture.md) and
[data flow](../architecture/data-flow.md).

## 5. Implemented routes

71 pages and 7 route handlers. Storefront: home, shop, product, occasions, help me choose, create,
custom order, cart, favourites, checkout and payment, order confirmation, track order, pay balance,
account, sign in and register, plus content and policy pages. Dashboard: 28 pages under `/admin`.
Route handlers: payment return, Monime webhook (disabled unless live payments are enabled), three
authorised private-photo routes, and the reports CSV export. Full list:
[application structure](../architecture/application-structure.md).

## 6. Database structure

39 tables in one Drizzle schema used by both modes, with one migration in `supabase/migrations`. Key
groups: catalogue and stock, customers and users, orders with line items and an immutable policy
snapshot, payment attempts, events and transactions, refunds, scheduling, content and audit. Diagram
and constraints: [database schema](../architecture/database-schema.md).

## 7. Payment and deposit architecture

- Amounts are whole minor units of SLE; no floating point in financial code.
- The minimum due is calculated per line (highest applicable percentage, rounded up), plus charges
  that must be paid up front (delivery), then a minimum floor, capped at the total, less verified
  payments. Spec §20.3's worked example is asserted exactly in tests.
- Each order stores the policy it was placed under. Changing the policy affects new orders only —
  verified in the browser and by an end-to-end test.
- Order status and payment status are separate state machines. An order cannot await confirmation
  before a verified deposit, cannot be confirmed below the minimum, cannot be prepared before
  confirmation, and cannot be collected or dispatched with a balance where settlement is required.
- Payment events are idempotent and checked for amount, currency and order. Discrepancies are
  flagged, never silently accepted or discarded. A browser redirect is never treated as proof.
- Unpaid orders expire after the payment window. An order that expires holding a part payment is
  flagged for the shop to reinstate or refund.

Details: [payment and deposit policy](../requirements/payment-and-deposit-policy.md) and
[order lifecycle](../requirements/order-lifecycle.md).

## 8. Monime integration readiness

**Needs external configuration.** The adapter implements only what is confirmed in
[monime.md](../integrations/monime.md): checkout session creation, status lookup and webhook
signature verification (unit-tested against crafted signatures). It has never been run against
Monime, not even in test mode. Live payments are disabled (`ENABLE_LIVE_PAYMENTS=false`), and live
mode never falls back to simulated payments — it fails to start without the required secrets.

## 9. Security implementation

Server-side permission checks on every admin page and action (owner, admin, staff, customer roles);
signed httpOnly session cookies; guest access by hashed high-entropy tokens (an order number alone
grants nothing); Zod validation at every boundary; uploads checked by content, size-limited,
re-encoded and served only through authorised routes; webhook signatures verified; no secrets in
client code; security headers including frame blocking; demo routes return 404 in live mode.
Gaps (no Content-Security-Policy, per-process rate limiting, unverified live sign-in) are listed in
[security requirements](../security/security-requirements.md) and §18 below.

## 10. Testing results

Measured on this branch; full table in
[testing strategy → results](../testing/testing-strategy.md#results-latest-run).

| Check                                          | Result                            |
| ---------------------------------------------- | --------------------------------- |
| Lint, type check, formatting, production build | Pass                              |
| Unit tests (`pnpm test`)                       | 246 passed                        |
| Integration tests (`pnpm test:integration`)    | 250 passed                        |
| End-to-end journeys (`pnpm test:e2e`)          | 27 passed (desktop + 390px phone) |
| Accessibility (`pnpm test:accessibility`)      | 53 passed                         |

## 11. Coverage results

Money, deposits, order domain and payment domain: 100% lines and branches. Order services 94.2%
lines, payment services 95.1%, checkout 96.5%. Overall across measured folders: 97.5% lines, 93.0%
branches. Thresholds are enforced in `vitest.config.ts`.

## 12. Performance measurements

**Not measured.** No Lighthouse or Core Web Vitals run has been done, so no performance figures are
claimed. This should be measured on a production build before launch.

## 13. Accessibility results

axe-core (WCAG 2.2 A/AA rules) reports no serious or critical violations on the scanned storefront
and dashboard pages. Keyboard tests cover the skip link, sheets returning focus and checkout.
Pages reflow without sideways scrolling at 320px (storefront) and 390px (dashboard). Not yet done:
a manual screen-reader pass and a manual 200% zoom check.

## 14. Visual verification screenshots

36 storefront and dashboard screenshots at 390, 768 and 1440px, plus three dashboard screenshots
at phone width, in `docs/testing/screenshots/`. They were taken from the development server, so a
small Next.js development badge shows in the corner; it does not appear in production.

## 15. Local startup commands

```bash
pnpm install
pnpm dev
```

Then open http://localhost:3000. Quality gates: `pnpm check`, `pnpm build`, `pnpm test:integration`,
`pnpm test:e2e`, `pnpm test:accessibility`. See [setup](setup.md).

## 16. Demo access instructions

The storefront needs no sign-in. The dashboard is at `/admin/login`; in demo mode the sign-in page
offers one-click demo accounts for the owner and staff (and `/login` for a demo customer). The
walkthrough script is [demo guide](../demo-guide.md); order MF-1024 is the prepared scenario.

## 17. Demo reset instructions

Stop the development server, then:

```bash
pnpm demo:reset
```

It refuses to run outside demo mode or against anything but the embedded local database. The
dashboard's demo panel at `/admin/demo` also offers scenario controls.

## 18. Known limitations

Full list: [known limitations](known-limitations.md). Most relevant to the owner:

- Only the homepage hero has an illustrative image; extras, occasion tiles and three products show a
  placeholder panel (image generation credits ran out). All real photos need owner approval.
- Prices, delivery zones and fees, opening hours, reviews and policies are illustrative drafts.
- Messages are not sent; notification switches are saved but have no effect yet.
- Expiry of unpaid orders runs when the site is used, not on a schedule.
- Extras are priced once per line, not once per bouquet in a multi-quantity line — confirm this is
  the intended rule.

## 19. Outstanding production requirements

From [production readiness](../deployment/production-readiness.md): a Monime test-mode run and
webhook registration; Supabase database, sign-in and private file storage verified; a shared rate
limiter and Content-Security-Policy; a scheduled job for expiry and payment reconciliation; real
email or WhatsApp delivery; owner sign-off on prices, zones, hours, imagery and policies; legal
review of policies; removal of demo data and accounts; backups and monitoring; a performance
measurement. Live payments must stay disabled until explicitly authorised.

## 20. Recommended next development phase

1. Owner walkthrough using the demo guide; collect corrections to prices, zones, hours and copy.
2. Replace placeholder imagery with approved photographs.
3. Monime test-mode integration and Supabase project setup, then a staging deployment.
4. Close the security gaps (rate limiting, CSP) and add the scheduled jobs.
5. Measure performance; run a manual screen-reader pass.
6. Real order notifications to the shop and customer.
