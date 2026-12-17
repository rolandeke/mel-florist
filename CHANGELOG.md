# Changelog

All notable changes to this project are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project intends to follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased] — 0.1.0 demo MVP

Private demonstration build. Nothing in this entry has been released to customers. Payments
are simulated; the Monime adapter and the live (Supabase) paths exist in code but have not been
exercised against real services.

### Added

- **Project foundation** — Next.js App Router, TypeScript strict, Tailwind v4 with CSS
  custom-property design tokens, ESLint, Prettier, Vitest and Playwright configuration,
  documentation structure and project guide.
- **Domain engines (pure TypeScript)** — integer money helpers, pricing with promotion
  allocation, deposit calculation, order state machine with derived payment status, payment
  event decision function, scheduling rules, rule-based flower finder.
- **Database** — single Drizzle Postgres schema (PGlite in demo, Postgres in live), one initial
  migration, deterministic demo seed with fictional customers, 34 demonstration orders including
  the MF-1024 scenario, and a guarded reset.
- **Storefront** — homepage, shop with filters and search, product pages with size, wrap, ribbon,
  extras and greeting-card preview, occasions, flower guide, journal, reviews, about, contact,
  delivery information, FAQ and draft policy pages, favourites, bag.
- **Interactive experiences** — flower finder, bouquet builder, custom bouquet requests with a
  private reference photograph, quotation acceptance.
- **Checkout** — guest checkout, collection or delivery by zone, date and slot selection with
  lead times and capacity, promotion codes, server-side re-pricing, stock reservation.
- **Mandatory initial payment** — versioned payment policy editable at
  `/admin/settings/payments`, immutable per-order policy snapshot, pay in full / minimum /
  another amount, balance payment by private link.
- **Payments** — provider interface, simulated provider with a hosted-style demo page and
  selectable outcomes, Monime adapter (hosted checkout sessions, session retrieval, webhook
  signature verification), idempotent event handling, append-only ledger, offline payments with
  reason and audit entry, refund request and resolution workflow.
- **Order tracking** — hashed high-entropy guest tokens, tracking page with timeline, finished
  bouquet photograph, moderated reviews for completed orders.
- **Owner dashboard** — overview, orders, custom requests, deliveries, payments, refunds,
  reports with CSV export, products, categories, occasions, flowers, extras, inventory,
  customers, reviews, promotions, journal, settings (business, delivery, payments,
  notifications, appearance), audit log.
- **Demo tooling** — demo control panel at `/admin/demo`, demo indicator, `pnpm demo:reset`.
- **Customer accounts** — optional registration and sign-in (demo mode only), profile, saved
  addresses, own order history at `/account/**`; guest checkout never requires an account.
- **Private photographs** — customer reference photos and finished-bouquet photos are stored
  outside `public/` and served only through authorised routes.
- **Security** — signed session cookies, role and permission checks on every admin
  server action, in-memory rate limiting, upload validation and re-encoding, security headers.
- **Documentation** — architecture, requirements, security, integration, deployment, design and
  testing documents; production-readiness checklist; known limitations; demo guide.

### Known gaps

See [known limitations](docs/development/known-limitations.md) and
[production readiness](docs/deployment/production-readiness.md).

### Commit history

| Commit    | Summary                                                                                      |
| --------- | -------------------------------------------------------------------------------------------- |
| `774c4de` | feat: bouquet builder, customer accounts and private photo routes                            |
| `73b051a` | feat: checkout, payments, order tracking, flower finder, bouquet builder and owner dashboard |
| `113d84e` | feat: application foundation, domain engines, demo data and storefront catalogue             |
| `b954698` | docs: record master specification, project guide and phase 0 audit                           |
| `7b704e8` | chore: initialise Mels Florist project structure and documentation                           |
