# Implementation progress

Authoritative spec: `docs/requirements/master-implementation-prompt.md`.
Update this file at the end of every phase and before any long pause.

## Continuation point

**All phases 0–10 are complete for the demonstration MVP** (17 December 2026). The handover report
is `docs/development/handover-report.md`. Next work is the owner review and the production
readiness checklist in `docs/deployment/production-readiness.md` — nothing further is owed on
the demo itself. No real payments have been taken; live payments stay disabled.

**Hosted preview (17 December 2026).** The branch is pushed and PR rolandeke/mel-florist#1 targets
`develop`. Vercel builds a preview from it automatically. Demo mode can now use a hosted Postgres
(`DEMO_DATABASE_URL`, e.g. Supabase), since Vercel's disk is read-only; photos are stored in the
database. The Supabase project is set up and seeded, the Preview variables are set in Vercel, and
the preview serves pages from Vercel's Dublin region against Supabase in Ireland. Results and
setup are in `docs/deployment/hosted-demo.md`. Open: turn on Vercel Deployment Protection (the
preview was publicly reachable when checked), and merge to `main` so production can build.

**Going live (17 December 2026).** Live mode can now be set up without code changes; the steps are
in `docs/deployment/going-live.md`. `pnpm live:setup` (reads `.env.live`) prepares a new, separate
database with the starting catalogue: the 12 bouquets and 5 articles as hidden drafts, no accounts,
customers, orders, reviews or codes, stock uncounted. `pnpm live:staff` links a Supabase sign-in to
an owner, admin or staff account without handling passwords. Live mode no longer requires the unused
`SUPABASE_SECRET_KEY` and `SUPABASE_STORAGE_BUCKET`. While `ENABLE_LIVE_PAYMENTS` is not `true`,
customers can order but are asked to finish on WhatsApp. Verified locally against a throwaway
Postgres in live mode; not yet run against a real Supabase project, Supabase Auth or Monime.
Open: the stall after idle on Vercel (PR rolandeke/mel-florist#2 did not fix it).

**Idle hang fix (21 December 2026).** The first visits after a quiet spell could hang for up to two
minutes on Vercel: while an instance is paused its timers stop, the pooler drops the idle connections,
and on waking queries are written to dead sockets with no answer. A one-connection ping (PR #2) could
not help, because a page's other parallel queries still used dead connections. Now a hosted pool
unused for 30 s is replaced as a whole (`src/db/fresh-pool.ts`, measured by the wall clock), and new
connections time out after 10 s. Reproduced locally with a relay that silently drops existing
connections and a 10-minute clock jump: old code still waiting at 20 s, new code answering in 0.1 s.

**Tributes in the dashboard, customer email (21 December 2026).** Funeral tributes moved to the
database (`tributes`, `tribute_images`, migration 0004) and are managed at Admin → Funeral tributes:
words, show/hide, photo descriptions, removal, and photo upload (validated, re-encoded to WebP,
served from `/tributes/photo/<id>`). Customer emails go out through Resend in live mode
(`docs/integrations/email.md`, migration 0005): queued in the notification's transaction, sent after
the response with an idempotency key, retried on 429/5xx. Gated on `RESEND_API_KEY` + `EMAIL_FROM`
and the Settings → Notifications switches; the live shop starts with email off. A verified sending
domain is needed before real customers can receive mail. Tested with a simulated Resend API.

**December price list (21 December 2026).** Mel's price list "from December" is in: bouquet sizes are
priced by stem count (6 stems NLe 1,200 … 50 stems NLe 9,900; sizes of 14 and 16 stems became 15 and
18 to match a line). In the builder, roses are priced on the total rose count from the same list (a
count between lines takes the next line up), lilies NLe 250, chrysanthemums (new) NLe 200 and baby's
breath NLe 200 a stem. The list is editable at Admin → Flowers ("Price by number of stems"). Seeded
past orders keep their earlier prices; integration tests seed at the specification's example prices
(§20.3) via `seedAtSpecificationPrices`, and `december-prices.test.ts` checks the real list. The
Sympathy page shows a "Funeral tributes" feature (white casket spray, Mel's two photos, price on
request → quotation form prefilled). Needs migration 0003 on each hosted database, and a reseed for
the demo to pick up the new prices.

**Instagram feed (21 December 2026).** The homepage shows the shop's six latest Instagram posts once
`INSTAGRAM_ACCESS_TOKEN` is set (setup: `docs/integrations/instagram.md`). Images are copied and
served by the site; the token renews itself weekly. Tested with a simulated Instagram API; not yet
run against Mel's real account. Needs migration 0002 on each hosted database. Also: the Monime
adapter now accepts `MONIME_API_BASE_URL` with or without a trailing `/v1`.

## Phase checklist

- [x] **Phase 0 — Discovery and planning**
  - [x] Project audit (structure, git, toolchain, images, mockups)
  - [x] Master prompt saved
  - [x] CLAUDE.md
  - [x] Asset inventory + image generation briefs
  - [x] Technical decisions
  - [x] Monime documentation review → `docs/integrations/monime.md`
- [x] **Phase 1 — Foundation**
- [x] **Phase 2 — Homepage**
- [x] **Phase 3 — Catalogue**
- [x] **Phase 4 — Interactive experiences**
- [x] **Phase 5 — Checkout**
- [x] **Phase 6 — Payments and orders**
- [x] **Phase 7 — Administration** (includes demo control panel `/admin/demo`)
- [x] **Phase 8 — Content and engagement**
- [x] **Phase 9 — Quality assurance**
- [x] **Phase 10 — Presentation readiness**

## Decisions made

| Date       | Decision                                                                                                                                                                                                   |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-17 | Repo is at `~/Developer/mel-florist` (spec says `~/Desktop`). Root stays the app root; Next.js configured manually (no nested project).                                                                    |
| 2026-12-17 | Branch `feature/mels-florist-mvp` from `develop`. No pushes.                                                                                                                                               |
| 2026-12-17 | Imagery: real cropped photos for matching products + AI-generated **illustrative** images for hero, occasions, journal, flowers, extras, wraps and the remaining products (owner of the project approved). |
| 2026-12-17 | Demo database: PGlite (embedded Postgres) at `.data/pglite`; live: Supabase Postgres. One Drizzle pg schema.                                                                                               |
| 2026-12-17 | Derived images in `public/images/**` are committed; originals stay gitignored.                                                                                                                             |
| 2026-12-17 | Admin routes live under `src/app/(dashboard)/admin`.                                                                                                                                                       |

## Known issues / notes

- Mockup `02-product-personalisation.png` is byte-identical to `08-flower-finder.png`; the product
  personalisation mockup is **missing**. Product page follows spec §15 and the shared visual language.
- Mockup 07 shows "Pay at pickup" with no deposit — superseded by spec §20.
- Mockup 05 shows MF-1024 as "Payment pending" while "Preparing" — not carried over (spec §36: DEPOSIT_PAID / PREPARING).
- All reference photos need owner approval before public deployment.

## Technical dependencies (external, not required for demo)

Supabase project (DB/Auth/Storage), Monime merchant space + tokens + webhook secret, Resend key,
production domain. See `docs/deployment/environment-variables.md`.

## Verification results

Measured results (commands, counts, coverage, manual checks) are recorded in
`docs/testing/testing-strategy.md` → "Results (latest run)". Summary: lint, types, formatting and
build pass; 246 unit + 250 integration tests, 27 end-to-end journeys and 53 accessibility checks
pass. Performance has not been measured.

## Next implementation steps

1. Owner review of the demo (see `docs/demo-guide.md`): prices, zones, hours, policies, imagery.
2. Production readiness checklist: `docs/deployment/production-readiness.md`.
3. Open limitations: `docs/development/known-limitations.md`.
