# Deployment guide

**The application has not been deployed anywhere, and it is not ready for real customers or real
payments.** This guide covers what can be done today (running or hosting the private
demonstration) and outlines the shape of a live deployment, which must not be attempted until the
[production readiness checklist](production-readiness.md) is complete.

No deployment, paid infrastructure or push may be carried out without explicit authorisation
(see `CLAUDE.md`).

## 1. Run the demonstration locally (supported today)

```bash
pnpm install
pnpm dev            # development server on http://localhost:3000
```

or as a production build:

```bash
pnpm build
pnpm start
```

Requirements: Node.js 22+, pnpm, a writable project folder. Nothing else: the database is an
embedded Postgres (PGlite) stored at `.data/pglite`, created, migrated and seeded on first use.
Uploaded photographs are stored in the database.

For showing the product on a phone, run it on a laptop and open the laptop's address from the
phone on the same network, or use a phone-sized browser window. See the
[demo guide](../demo-guide.md).

## 2. Hosting the private demonstration (possible, with constraints)

**On Vercel (serverless, read-only disk):** use a hosted demo database. Follow
[hosting the demo on Vercel with Supabase](hosted-demo.md).

**On a single long-running server**, the embedded database works as below.

The demo can run on any host that provides a **single, long-running Node.js process with a
persistent writable disk**. Constraints that follow from the code:

| Constraint                                                 | Reason                                                         |
| ---------------------------------------------------------- | -------------------------------------------------------------- |
| One instance only                                          | PGlite is single-process; rate limits are in memory            |
| Persistent disk for `.data/`                               | The embedded database (and its photos) live there              |
| Not a serverless or read-only filesystem platform          | Each invocation would get its own empty or unwritable database |
| Keep it private (access control at the host, unlisted URL) | Demo sign-in details are shown on the sign-in pages by design  |
| Set `SESSION_SECRET` to a random value                     | Otherwise the public demo fallback secret signs sessions       |
| Set `NEXT_PUBLIC_APP_URL` to the public URL                | Payment return redirects and secure cookies depend on it       |
| Do not set `DATABASE_URL`                                  | Its presence disables the demo reset tooling                   |

The demo is `noindex` and its `robots.txt` disallows everything, but that is not access control.

Demo reset: use `/admin/demo`, or stop the server and run `pnpm demo:reset` (the embedded database
cannot be opened by two processes at once).

## 3. Live deployment (outline only — not verified)

Nothing in this section has been performed. It records what the code expects so the work can be
planned.

### Prerequisites

Everything in [production readiness](production-readiness.md), in particular: Monime test-token
run, Supabase verification, private object storage, a shared rate-limit store, scheduled jobs,
owner sign-off and legal review.

### Expected shape

| Piece         | Expectation from the code                                                                              |
| ------------- | ------------------------------------------------------------------------------------------------------ |
| Application   | Next.js 16 Node.js server (`pnpm build`, `pnpm start`). The webhook route requires the Node.js runtime |
| Database      | Postgres reachable at `DATABASE_URL` (postgres-js, `prepare: false`)                                   |
| Migrations    | Run `pnpm db:migrate` with live configuration as an explicit release step                              |
| Seeding       | None. Live mode never seeds; `db:seed` and `demo:reset` refuse to run                                  |
| Configuration | See [environment variables](environment-variables.md); start-up fails if incomplete                    |
| HTTPS         | Required: secure cookies, HSTS header, and Monime webhooks need a public HTTPS domain                  |
| Webhook       | Register `https://<domain>/api/webhooks/monime` with Monime                                            |
| Return URL    | `https://<domain>/api/payments/return` (built from `NEXT_PUBLIC_APP_URL`)                              |
| Reverse proxy | Must set a trustworthy `x-forwarded-for`; rate limiting keys on it                                     |

### First-run data

A live database starts empty. The application needs at least: an **active payment policy** row
(otherwise quoting fails with "No active payment policy is configured"), staff `users` rows linked
to Supabase Auth users, business hours, delivery slots and zones, and the catalogue. **There is no
tooling for this initial setup yet.**

### Suggested release sequence (to be validated)

1. Create a staging environment that mirrors production, with a Monime **test** token.
2. Apply migrations to the staging database; load real, owner-approved catalogue data.
3. Run the automated suites and the manual journeys against staging.
4. Complete the Monime test run and reconcile every case in
   [the Monime notes](../integrations/monime.md).
5. Obtain written owner sign-off and explicit authorisation for live payments.
6. Only then set `ENABLE_LIVE_PAYMENTS=true` in production.

### Rollback

Not designed. Migrations are forward-only SQL files; there are no down migrations. Take a
database backup before every migration.

## Build notes

- `@electric-sql/pglite` is listed in `serverExternalPackages` in `next.config.ts`.
- `sharp` is needed at runtime for upload processing and at build time for `pnpm images:prepare`.
- Image derivatives in `public/images/**` are committed; the build does not need the original
  reference photographs.
- Fonts are fetched from Google Fonts at build time by `next/font` and self-hosted, so the build
  machine needs network access.
