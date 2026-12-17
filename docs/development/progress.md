# Implementation progress

Authoritative spec: `docs/requirements/master-implementation-prompt.md`.
Update this file at the end of every phase and before any long pause.

## Continuation point

**Phase 1 — Foundation** is next: create `package.json`, install dependencies, configure
Next.js/TypeScript/Tailwind/ESLint/Prettier/Vitest/Playwright at the repo root.

## Phase checklist

- [x] **Phase 0 — Discovery and planning**
  - [x] Project audit (structure, git, toolchain, images, mockups)
  - [x] Master prompt saved
  - [x] CLAUDE.md
  - [x] Asset inventory + image generation briefs
  - [x] Technical decisions
  - [x] Monime documentation review → `docs/integrations/monime.md`
- [ ] **Phase 1 — Foundation**
- [ ] **Phase 2 — Homepage**
- [ ] **Phase 3 — Catalogue**
- [ ] **Phase 4 — Interactive experiences**
- [ ] **Phase 5 — Checkout**
- [ ] **Phase 6 — Payments and orders**
- [ ] **Phase 7 — Administration** (includes demo control panel `/admin/demo`)
- [ ] **Phase 8 — Content and engagement**
- [ ] **Phase 9 — Quality assurance**
- [ ] **Phase 10 — Presentation readiness**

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

_None yet._

## Next implementation steps

See "Continuation point".

## Continuation point — 17 December 2026 (session stopped at usage limit)

Supersedes the "Phase 1 next" note above.

**Built and committed (73b051a + follow-up):** Phases 1–8 — storefront, catalogue, bag, checkout, deposits,
simulated payments, tracking, balance payment, flower finder, bouquet builder, Florist's Choice requests and
quotations, customer accounts, full owner dashboard, content pages. `pnpm typecheck`, `pnpm lint`,
`pnpm test` (81 unit tests) and `pnpm build` passed at 73b051a.

**Verified by hand in the browser (375px):** guest checkout with deposit; admin confirm → prepare → ready →
offline balance; builder → bag (70% rule); finder; custom request → quotation → accept → payment page;
customer account (own orders only; another customer's order returns 404).

**Not verified:** pay-balance online, failed/cancelled payment outcomes, delivery checkout, review form,
photo upload, most admin saves (settings, catalogue, inventory, refunds), staff-role denial, desktop/tablet
visual pass, accessibility, performance.

**In flight when the session stopped (uncommitted, incomplete, unreviewed):** integration/unit tests under
`tests/`, Playwright + axe suites under `tests/e2e` and `tests/accessibility`, and the documentation set under
`docs/`, `README.md`, `CHANGELOG.md`, `.env.example`. Review each before committing; run the suites first.

**Next:** finish and run those three; fix what they find; screenshots at 390/768/1440; `pnpm check` and
`pnpm build`; `pnpm demo:reset` with the dev server stopped (the demo database holds test orders MF-1035,
MF-1036 and request CR-206); final handover report (spec §43).
