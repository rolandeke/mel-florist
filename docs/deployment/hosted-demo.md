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
- `demo:hosted:reset` and the reset guard refuse unless the database is empty or carries the marker
  the demo seed writes, refuse when `DATABASE_URL` is set, and refuse on a Vercel production
  deployment.
- A hosted database is never migrated or seeded on page load; you do it once with the command below.

## One-time setup

Steps 1, 2 and 4 use your own accounts and secrets, so you do them yourself.

1. **Create a Supabase project** (the free plan is enough). In the project, open **Connect** and
   copy the **Transaction pooler** connection string (port 6543), with your database password
   filled in. Free projects pause after about a week without use; resume them from the Supabase
   dashboard.
2. **Create `.env.hosted-demo`** in the project root (it is git-ignored) containing:

   ```bash
   APP_MODE="demo"
   DEMO_DATABASE_URL="<the transaction pooler connection string>"
   SESSION_SECRET="<output of: openssl rand -base64 48>"
   ```

3. **Load the tables and demonstration data:**

   ```bash
   pnpm demo:hosted:setup
   ```

   It applies the migrations and seeds the demo data if the database is empty. Running it again is
   safe; it never wipes data.

4. **Add the variables to Vercel** (Project → Settings → Environment Variables), scoped to
   **Preview** only: `DEMO_DATABASE_URL` and `SESSION_SECRET` with the same values. Optionally set
   `NEXT_PUBLIC_APP_URL` to the branch's preview address for correct canonical links. Leave
   `DATABASE_URL`, Monime and `ENABLE_LIVE_PAYMENTS` unset.
5. **Redeploy** the preview (Deployments → the latest preview → Redeploy), or push a commit.

Keep **Vercel Deployment Protection** on, so only your Vercel team can open previews: the sign-in
pages show the demo logins by design, and `noindex` is not access control.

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

## Resetting the hosted demo

Use **Shop manager → Demo controls → Reset demo data** on the preview, or from your machine:

```bash
pnpm demo:hosted:reset
```

## Limits

- Data is shared by everyone using the preview, and persists until reset.
- Rate limits are kept in memory per server instance, so they are weaker on Vercel.
- Photos stored in the database suit the demo's volume; a live shop would move them to private
  object storage (see [production readiness](production-readiness.md)).
- The `main` branch currently holds only the original project structure, so its production
  deployment fails until this work is merged into `main`.
