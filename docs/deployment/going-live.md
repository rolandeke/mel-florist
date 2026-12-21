# Going live

How to move the shop from the demonstration to real customers. Nothing here needs code changes;
every step is configuration you control. Real payments stay off until you switch them on (step 6).

## What changes

|                         | Demo (now)                           | Live                                                                 |
| ----------------------- | ------------------------------------ | -------------------------------------------------------------------- |
| Data                    | Sample orders, customers and reviews | Your real orders only, in a new database                             |
| Bouquets                | 12 samples, all visible              | The same 12 start **hidden as drafts**; you correct and publish each |
| Payments                | Simulated                            | Monime; off until `ENABLE_LIVE_PAYMENTS=true`                        |
| Sign-in                 | Shared demo accounts                 | Your own Supabase sign-ins, linked by `pnpm live:staff`              |
| Demo panel, demo banner | Shown                                | Gone (the routes return "not found")                                 |
| Search engines          | Hidden                               | Visible                                                              |

## 1. Create the live database

1. In Supabase, create a **new project** for the shop (not the demo's), in the region **West EU
   (Ireland)** next to the Vercel functions (`dub1`). Note its database password.
2. Project → Connect → **Transaction pooler**: copy the connection string (port 6543).
3. Project → Settings → API: copy the project URL, the publishable key and the secret key.

## 2. Fill in `.env.live` on your computer

Create `.env.live` in the project folder (git-ignored) with:

```
APP_MODE="live"
DATABASE_URL="<transaction pooler URL with the password>"
NEXT_PUBLIC_SUPABASE_URL="<project URL>"
SUPABASE_SECRET_KEY="<secret key>"
```

## 3. Set up the shop

```bash
pnpm live:setup
```

This applies the database structure and loads the starting catalogue: categories, occasions, wraps,
ribbons, extras, flowers, delivery zones, slots, opening hours, payment policy v1, and the 12 bouquets
and 5 journal articles as hidden drafts. There are no accounts, customers, orders, reviews or codes.
Stock is not counted ("availability" mode) until you record real quantities in the dashboard.
It refuses to run against a demo database and changes nothing in a database that already has data.

## 4. Give yourself and your team access

For each person, first create their sign-in in Supabase → Authentication → Users → **Add user**
(their email and a password they choose; tick **Auto confirm**). Then:

```bash
pnpm live:staff --email owner@example.com --name "Owner's name" --role owner
```

Roles are `owner`, `admin` and `staff`. The command never sees a password.

## 5. Switch the site to live in Vercel

Project → Settings → Environment Variables, **Production** only:

| Variable                               | Value                                                         |
| -------------------------------------- | ------------------------------------------------------------- |
| `APP_MODE`                             | `live`                                                        |
| `PAYMENT_MODE`                         | `monime`                                                      |
| `NEXT_PUBLIC_APP_URL`                  | the shop's address, e.g. `https://mel-florist.vercel.app`     |
| `DATABASE_URL`                         | the live transaction pooler URL                               |
| `SESSION_SECRET`                       | a **new** value of 32+ characters (`openssl rand -base64 48`) |
| `NEXT_PUBLIC_SUPABASE_URL`             | live project URL                                              |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | live publishable key                                          |
| `MONIME_ACCESS_TOKEN`                  | Monime token                                                  |
| `MONIME_SPACE_ID`                      | Monime space ID                                               |
| `MONIME_WEBHOOK_SECRET`                | the webhook's signing secret                                  |
| `ENABLE_LIVE_PAYMENTS`                 | `false` for now                                               |
| `RESEND_API_KEY`, `EMAIL_FROM`         | optional: customer emails (`docs/integrations/email.md`)      |
| `INSTAGRAM_ACCESS_TOKEN`               | optional: the homepage Instagram feed                         |

Remove `DEMO_DATABASE_URL` from **Production** (keep it for Preview, so previews stay on demo data).
Do not add `SUPABASE_SECRET_KEY` to Vercel. Then redeploy production.

The site refuses to start if a required value is missing, rather than falling back to the demo.

## 6. Monime webhook and turning payments on

1. In the Monime dashboard, create a webhook to `<NEXT_PUBLIC_APP_URL>/api/webhooks/monime` and
   copy its signing secret into `MONIME_WEBHOOK_SECRET`.
2. With `ENABLE_LIVE_PAYMENTS=false`, customers can browse and place orders, and are asked to finish
   on WhatsApp instead of paying online.
3. When you are ready for real payments, set `ENABLE_LIVE_PAYMENTS=true` and redeploy. Make one small
   real payment yourself and check it reaches the order in the dashboard before inviting customers.

## 7. Before inviting customers

- Correct and publish each bouquet (Dashboard → Products); photographs must first be prepared with
  `pnpm images:prepare` and deployed.
- Confirm the payment policy, delivery zones and fees, slots and opening hours in the dashboard.
- Check the Terms, Privacy and Refund pages.
