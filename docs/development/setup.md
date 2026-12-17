# Development setup

## Requirements

| Tool    | Version                                                          |
| ------- | ---------------------------------------------------------------- |
| Node.js | 22 or newer (`engines` in `package.json`)                        |
| pnpm    | The version pinned in `packageManager` (Corepack will select it) |
| Git     | Any recent version                                               |

No database server, Docker, cloud account or API key is needed for the demonstration.

## First run

```bash
pnpm install
pnpm dev
```

Open <http://localhost:3000>.

- No `.env` file is required. Defaults: `APP_MODE=demo`, `PAYMENT_MODE=mock`.
- On the first request the embedded database is created at `.data/pglite`, migrated from
  `supabase/migrations` and seeded with demonstration data. The first page load is slower for
  that reason.
- `pnpm install` builds native dependencies for `sharp` and `esbuild` (allowed in
  `pnpm-workspace.yaml`).

To override a default, copy `.env.example` to `.env.local` and edit. See
[environment variables](../deployment/environment-variables.md).

## Signing in

In demo mode the sign-in pages list the demonstration accounts:

| Area       | Page           | Accounts offered |
| ---------- | -------------- | ---------------- |
| Dashboard  | `/admin/login` | Owner, staff     |
| Storefront | `/login`       | Customer         |

The accounts are defined in `src/db/seeds/people.ts`. They exist only in the seeded demo database.

## Everyday commands

| Task                | Command                        |
| ------------------- | ------------------------------ |
| Development server  | `pnpm dev`                     |
| All standard checks | `pnpm check`                   |
| Unit tests          | `pnpm test`                    |
| Integration tests   | `pnpm test:integration`        |
| Coverage            | `pnpm test:coverage`           |
| End-to-end tests    | `pnpm test:e2e`                |
| Accessibility tests | `pnpm test:accessibility`      |
| Format              | `pnpm format`                  |
| Production build    | `pnpm build` then `pnpm start` |

Playwright needs a browser: run `pnpm exec playwright install chromium` once, or let the
configuration fall back to an installed Google Chrome.

## The demo database

| Task                        | How                                                                 |
| --------------------------- | ------------------------------------------------------------------- |
| Reset to the starting data  | `/admin/demo` → reset, or stop the server and run `pnpm demo:reset` |
| Reset on every server start | `DEMO_RESET_ON_BOOT=true`                                           |
| Use a different folder      | `PGLITE_DATA_DIR=<path>`                                            |
| Start completely fresh      | Stop the server and remove the `.data/pglite` folder                |

Important: **PGlite is single-process.** Only one process may open a database folder at a time.
Stop `pnpm dev` before running `pnpm demo:reset`, `pnpm db:seed` or `pnpm db:migrate` against the
same folder. The Playwright suites use their own folder (`.data/pglite-e2e`) and port (3100) so
they can run while the development server is up; integration tests use a temporary location.

Uploaded photographs are stored in `.data/uploads`. The whole `.data` folder is git-ignored.

## Changing the schema

1. Edit `src/db/schema/index.ts`.
2. `pnpm db:generate` — writes a new SQL migration to `supabase/migrations`.
3. Review the SQL and commit it with the schema change.
4. Restart the server; the demo database applies pending migrations when it opens. If the seed
   data must change too, update `src/db/seeds` and reset.
5. Update [database schema](../architecture/database-schema.md).

## Images

Original reference photographs live in `mels reference images/` (git-ignored, read-only) and
AI-generated sources in `assets/illustrative/`. `pnpm images:prepare` reads the crop manifest
(`scripts/images/manifest.ts`), writes WebP derivatives to `public/images/**` and updates
`src/data/image-index.json`. Missing sources are skipped and reported. Derivatives are committed,
so you do not need the originals to run the application. See
[image guidelines](../design/image-guidelines.md).

## Project conventions

Read `CLAUDE.md` (binding project rules), then [coding standards](coding-standards.md) and
[application structure](../architecture/application-structure.md). `AGENTS.md` notes that the
installed Next.js version differs from older releases; consult the documentation bundled in
`node_modules/next/dist/docs/` before using an unfamiliar API.

## Troubleshooting

| Symptom                                                    | Likely cause and fix                                                         |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------- |
| A database script hangs or fails while the dev server runs | Two processes on one PGlite folder. Stop the server first                    |
| "Refusing to run demo:reset"                               | `APP_MODE` is not `demo`, or `DATABASE_URL` is set. This is the safety guard |
| Start-up error naming missing configuration                | `APP_MODE=live` without the required variables. Use demo mode                |
| "PAYMENT_MODE=monime requires ENABLE_LIVE_PAYMENTS=true"   | Remove `PAYMENT_MODE` or set it to `mock`                                    |
| Demo data looks wrong after experiments                    | Reset the demo data                                                          |
| Signed out after changing `SESSION_SECRET`                 | Expected: existing cookies no longer verify                                  |
| Seeded orders show yesterday's dates                       | Seed dates are relative to the day of the last reset; reset again            |
