# Hosting the demo on Vercel with Supabase

Vercel's servers have a read-only disk, so the embedded demo database (`.data/pglite`) cannot run
there: every page fails with `ENOENT … mkdir '/var/task/.data/pglite'`. A hosted demo instead keeps
its demonstration data in a Postgres database, such as a free Supabase project. Uploaded photos are
stored in the database too, so nothing is written to disk.

This is still **demo mode**: simulated payments, demo sign-ins, the demo control panel, no real
messages. It is not the live configuration.

## How the app decides

| Setting                               | Database used                                                |
| ------------------------------------- | ------------------------------------------------------------ |
| `APP_MODE=demo`, nothing else         | Embedded PGlite at `.data/pglite` (local development)        |
| `APP_MODE=demo` + `DEMO_DATABASE_URL` | That Postgres database (hosted demo)                         |
| `APP_MODE=live` + `DATABASE_URL`      | The live database (not configured; see production readiness) |

Safeguards:

- `DEMO_DATABASE_URL` is a separate variable from `DATABASE_URL`, and the app refuses to start if
  both point at the same database.
- A hosted demo (on Vercel, or with `DEMO_DATABASE_URL` set) refuses to start without its own
  `SESSION_SECRET` of at least 32 characters. The built-in demo secret is public in the repository
  and would let anyone forge an owner sign-in.
- The reset and setup commands refuse unless the database is empty or carries the marker
  the demo seed writes, refuse when `DATABASE_URL` is set, and refuse on a Vercel production
  deployment.
- A hosted database is never migrated or seeded on page load; you do it once with the command below.

## Two databases: the client's site and previews

The client's site (`main`, production) and branch previews each get their own Supabase project, so
testing on a preview never changes what the client sees.

| Site                                        | Local settings file   | Vercel environment | Commands                                             |
| ------------------------------------------- | --------------------- | ------------------ | ---------------------------------------------------- |
| Client site, https://mel-florist.vercel.app | `.env.hosted-demo`    | Production         | `pnpm demo:hosted:setup`, `pnpm demo:hosted:reset`   |
| Branch previews                             | `.env.hosted-preview` | Preview            | `pnpm demo:preview:setup`, `pnpm demo:preview:reset` |

Both files are git-ignored. The commands refuse to run if the two files name the same database.

## One-time setup (per database)

Steps 1, 2 and 4 use your own accounts and secrets, so you do them yourself.

1. **Create a Supabase project** (the free plan allows two active projects). Put it in the same
   region as the other one (Ireland, `eu-west-1`). In the project, open **Connect** and copy the
   **Transaction pooler** connection string (port 6543), with your database password filled in.
   Free projects pause after about a week without use; resume them from the Supabase dashboard.
2. **Create the settings file** in the project root: `.env.hosted-demo` for the client site,
   `.env.hosted-preview` for previews. It contains:

   ```bash
   APP_MODE="demo"
   DEMO_DATABASE_URL="<the transaction pooler connection string>"
   SESSION_SECRET="<output of: openssl rand -base64 48>"
   ```

   Use a different `SESSION_SECRET` for each, so a sign-in on a preview is not valid on the
   client's site.

3. **Load the tables and demonstration data:**

   ```bash
   pnpm demo:hosted:setup     # client site
   pnpm demo:preview:setup    # previews
   ```

   It applies the migrations and seeds the demo data if the database is empty. Running it again is
   safe; it never wipes data.

4. **Add the variables to Vercel** (Project → Settings → Environment Variables):
   `DEMO_DATABASE_URL` and `SESSION_SECRET`, scoped to **Production** with the client-site values
   and to **Preview** with the preview values. Leave `DATABASE_URL`, Monime and
   `ENABLE_LIVE_PAYMENTS` unset.
5. **Redeploy** (Deployments → the latest deployment → Redeploy), or push a commit.

Keep **Vercel Deployment Protection** on for previews, so only your Vercel team can open them. The
client's production address is public: the sign-in pages show the demo logins by design, and
`noindex` is not access control.

### Keep hosted settings out of `.env.local`

Next.js reads `.env.local` for every local run. If it contains `DEMO_DATABASE_URL` (for example
after `vercel env pull`), `pnpm dev` and `pnpm start` on your machine write to that hosted
database, which the client's site may share. Keep hosted settings only in `.env.hosted-demo` and
`.env.hosted-preview`. The server prints a warning when a local run uses a hosted database, and the
Playwright test servers always force the embedded database.

### Schema changes

When a change adds a migration, run both setup commands before deploying it, so each database has
the new tables before the code that uses them goes live.

## Region

`vercel.json` runs the app's server functions in Vercel's Dublin region (`dub1`), next to a
Supabase project in Ireland (`eu-west-1`). Every page makes many small database queries in turn,
so the distance between the two decides how fast pages feel. If the Supabase project is elsewhere,
change the region to match.

Measured on 17 December 2026, from Freetown to Supabase in Ireland: 174 ms per query, so pages
took 1–4 seconds when the app ran on a laptop in Freetown. All 17 storefront pages tested loaded
(200) against Supabase, and 24 of the 27 browser journeys passed within their normal time limits.
The admin order lifecycle needs longer limits over that connection and passes with them; the
phone-sized bag journey fails because the test force-clicks a hidden size button while the page
is still loading, but choosing a size by hand works. Speed on Vercel has not been measured yet.

## Stalls after quiet spells

Vercel freezes an idle server between requests. While it is frozen, the connection pooler can drop
the server's idle database connections without it noticing; the next page then waits on a dead
connection (observed on 17 December 2026: pages hanging 30–90 seconds for a few minutes, twice).
Following Supabase's guidance, `src/db/liveness.ts` checks a connection that has been idle for 5
seconds with `select 1` (3-second limit) and reconnects if it does not answer, and connections close
after 5 idle seconds. A reconnection is logged as "Database connection went stale while idle".
Vercel's own `attachDatabasePool` helper is not used: it officially supports `pg`, not the
`postgres` driver this app uses.

## Resetting the hosted demo

Use **Shop manager → Demo controls → Reset demo data** on the site, or from your machine:

```bash
pnpm demo:hosted:reset     # client site
pnpm demo:preview:reset    # previews
```

## Limits

- Data on each site is shared by everyone using it, and persists until reset.
- Rate limits are kept in memory per server instance, so they are weaker on Vercel.
- Photos stored in the database suit the demo's volume; a live shop would move them to private
  object storage (see [production readiness](production-readiness.md)).
