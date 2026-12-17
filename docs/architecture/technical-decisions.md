# Technical decisions

| # | Decision | Rationale |
|---|---|---|
| 1 | **Manual Next.js setup at repo root** | Root is non-empty; spec forbids nested projects. |
| 2 | **Modular monolith, feature folders** (`src/features/<domain>/{domain,services,components}`) | Small business scale; clear boundaries without microservices. |
| 3 | **Single Postgres dialect via Drizzle.** Demo = PGlite (embedded, file-persisted at `.data/pglite`); live = Supabase Postgres via `postgres`. | One schema and one set of migrations; no SQLite/Postgres drift; no Docker or paid service needed for the demo. |
| 4 | **Money as integer minor units** (`Money = number` of SLE cents, validated as safe integers) | Exact arithmetic; no floating-point in financial logic. |
| 5 | **Pure domain modules** for pricing, deposits, order/payment state machines, scheduling, recommendations | Testable without DB or React; same logic for mock and live providers. |
| 6 | **PaymentProvider interface** with `MockPaymentProvider` and `MonimePaymentProvider` | Mock exercises the same service path (create attempt → provider event → verify → apply). Monime adapter implements only documented behaviour. |
| 7 | **Deposit policy versioning + per-order immutable snapshot** | Policy edits affect only new orders (spec §20.2). |
| 8 | **Auth abstraction**: demo cookie sessions (signed JWT via `jose`, seeded demo users) / Supabase Auth in live | Demo needs no external service; demo logins disabled outside `APP_MODE=demo`. |
| 9 | **Guest order access by hashed random token** (32 bytes, base64url; SHA-256 stored) | Order reference alone grants nothing (spec §23). |
| 10 | **Server Actions for mutations, Route Handlers for webhooks** | Fewer client bundles; webhook needs raw body for signature checks. |
| 11 | **Zustand + localStorage only for cart, favourites, finder answers** | Non-sensitive client state; card messages are kept in session storage, not long-lived storage. |
| 12 | **Tailwind v4 with CSS custom-property tokens** in `src/styles/globals.css` | Central semantic tokens; no hardcoded colours in components. |
| 13 | **Sharp crop manifest** (`scripts/images/manifest.ts`) | Deterministic, repeatable, non-destructive derivatives. |
| 14 | **Demo control panel at `/admin/demo`** + mock checkout page | Required by spec addendum; guarded server-side by `APP_MODE`. |
| 15 | **Africa/Freetown (UTC+0, no DST)** used for all scheduling; dates stored as `date` + slot, timestamps as `timestamptz` | Correct for diaspora purchasers in other zones. |
| 16 | **`robots` noindex in demo** | Private demo must not be indexed (spec §33). |

Future extensions (not in MVP): WhatsApp Business API, SMS, AI-assisted recommendations, gift cards,
multi-branch inventory, courier assignment.
