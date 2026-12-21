# Environment variables

The validated list is [`src/config/env.ts`](../../src/config/env.ts). Values are parsed once with
Zod (`parseEnv`); empty strings count as unset. A template with placeholders is in
[`.env.example`](../../.env.example); live set-up is in [going-live.md](going-live.md). **No `.env` file is needed for the demo.**

Rules:

- Never commit a real value. `.env*` files are git-ignored except `.env.example`.
- Never put a secret in a `NEXT_PUBLIC_*` variable — those are sent to the browser.
- Secrets must not appear in logs, responses or documentation.

## Validated by the application

| Variable                               | Default                 |    Required in live     | Secret | Purpose                                                                                                               |
| -------------------------------------- | ----------------------- | :---------------------: | :----: | --------------------------------------------------------------------------------------------------------------------- |
| `APP_MODE`                             | `demo`                  |                         |        | `demo` or `live`                                                                                                      |
| `PAYMENT_MODE`                         | `mock`                  |    must be `monime`     |        | `mock` (simulated) or `monime`                                                                                        |
| `NEXT_PUBLIC_APP_URL`                  | `http://localhost:3000` |         set it          |        | Public base URL. Used for payment return URLs, metadata and the secure-cookie decision                                |
| `DATABASE_URL`                         | —                       |            ✓            |   ✓    | Postgres connection string. Its presence also blocks demo reset tooling                                               |
| `DEMO_DATABASE_URL`                    | —                       |                         |   ✓    | Demo mode only: hosted Postgres for a Vercel preview ([hosted demo](hosted-demo.md)). Must differ from `DATABASE_URL` |
| `PGLITE_DATA_DIR`                      | `.data/pglite`          |                         |        | Folder for the embedded demo database                                                                                 |
| `DEMO_RESET_ON_BOOT`                   | `false`                 |                         |        | `true` wipes and reseeds the demo database whenever the server starts                                                 |
| `SESSION_SECRET`                       | demo fallback           |     ✓ (≥ 32 chars)      |   ✓    | Signs session cookies. A local demo falls back to a fixed, non-secret value; a hosted demo must set it                |
| `NEXT_PUBLIC_SUPABASE_URL`             | —                       |            ✓            |        | Supabase project URL (Auth endpoint)                                                                                  |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | —                       |            ✓            |        | Supabase publishable key                                                                                              |
| `SUPABASE_SECRET_KEY`                  | —                       |                         |   ✓    | Used only by `pnpm live:staff` on a trusted computer (`.env.live`); not needed by the site                            |
| `SUPABASE_STORAGE_BUCKET`              | —                       |                         |        | Not used (private images are stored in the database)                                                                  |
| `MONIME_API_BASE_URL`                  | `https://api.monime.io` |                         |        | Monime API base URL                                                                                                   |
| `MONIME_ACCESS_TOKEN`                  | —                       |            ✓            |   ✓    | Monime bearer token                                                                                                   |
| `MONIME_SPACE_ID`                      | —                       |            ✓            |        | Monime space identifier                                                                                               |
| `MONIME_WEBHOOK_SECRET`                | —                       |            ✓            |   ✓    | Verifies webhook signatures                                                                                           |
| `ENABLE_LIVE_PAYMENTS`                 | `false`                 | `true` to take payments |        | Online payment stays closed (customers are sent to WhatsApp) until `true`. Set only when real payments are authorised |

Booleans are `true` only for the exact string `true`.

## Start-up rules

| Situation                                                        | Result                                                                            |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `APP_MODE=live` with any "required in live" variable missing     | Refuses to start, naming the missing variables                                    |
| `APP_MODE=live` with `PAYMENT_MODE` other than `monime`          | Refuses to start                                                                  |
| `APP_MODE=live` with `SESSION_SECRET` shorter than 32 characters | Refuses to start                                                                  |
| `APP_MODE=demo` with `PAYMENT_MODE=monime` and live payments off | Refuses to start                                                                  |
| `PAYMENT_MODE=monime` with `ENABLE_LIVE_PAYMENTS` not `true`     | Checkout asks customers to finish on WhatsApp; the provider refuses to initialise |

Live mode requires the Monime variables to start, but online payment stays closed until
`ENABLE_LIVE_PAYMENTS=true`: customers can place orders and are asked to finish on WhatsApp.

## Read directly, outside the validated list

| Variable                      | Where                     | Purpose                                                           |
| ----------------------------- | ------------------------- | ----------------------------------------------------------------- |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | `src/config/site.ts`      | Default WhatsApp number (digits). Overridden by business settings |
| `APP_MODE`                    | `src/app/layout.tsx`      | Read at build/render time for the `noindex` metadata              |
| `NODE_ENV`                    | session and order cookies | `secure` cookies in production                                    |
| `VERCEL_ENV`                  | demo guards               | Demo reset is refused when it equals `production`                 |

## Email and Instagram (optional, server-only)

| Variable                 | Purpose                                                                                  |
| ------------------------ | ---------------------------------------------------------------------------------------- |
| `RESEND_API_KEY`         | Resend key. With `EMAIL_FROM`, live mode emails customers (`docs/integrations/email.md`) |
| `EMAIL_FROM`             | Sender on a domain verified in Resend, e.g. `Mels' Florist <orders@example.com>`         |
| `EMAIL_REPLY_TO`         | Optional address for customers' replies                                                  |
| `INSTAGRAM_ACCESS_TOKEN` | Long-lived Instagram token for the homepage feed (`docs/integrations/instagram.md`)      |

## Test tooling only

| Variable           | Purpose                                               |
| ------------------ | ----------------------------------------------------- |
| `E2E_PORT`         | Port for the Playwright-managed server (default 3100) |
| `E2E_REUSE_SERVER` | `true` to reuse a server you started yourself         |
| `PW_CHANNEL`       | Browser channel override for Playwright               |

Playwright starts its own server with demo settings and a separate database folder
(`.data/pglite-e2e`). Integration tests pin demo mode and a temporary database folder in
`tests/integration/helpers/setup-env.ts`.

## Listed in `.env.example` but not read by the application

These came with the initial scaffold. Setting them has no effect today.

`NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_DEFAULT_CURRENCY`, `NEXT_PUBLIC_TIMEZONE`,
`ENABLE_EMAIL_NOTIFICATIONS`, `ENABLE_WHATSAPP_NOTIFICATIONS`,
`ENABLE_AI_ASSISTANT`, `ENABLE_SMS_NOTIFICATIONS`.

The currency (`SLE`) and timezone (`Africa/Freetown`) are fixed in code.

## Minimal configurations

Demo (the default — no file needed):

```bash
APP_MODE="demo"
PAYMENT_MODE="mock"
```

Live (illustrative shape only; **do not use until
[production readiness](production-readiness.md) is complete**):

```bash
APP_MODE="live"
PAYMENT_MODE="monime"
ENABLE_LIVE_PAYMENTS="false"   # payments stay off until authorised
NEXT_PUBLIC_APP_URL="https://<your-domain>"
DATABASE_URL="<postgres connection string>"
SESSION_SECRET="<at least 32 random characters>"
NEXT_PUBLIC_SUPABASE_URL="<project url>"
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="<publishable key>"
SUPABASE_SECRET_KEY="<secret key>"
SUPABASE_STORAGE_BUCKET="<bucket name>"
MONIME_ACCESS_TOKEN="<token>"
MONIME_SPACE_ID="<space id>"
MONIME_WEBHOOK_SECRET="<webhook secret>"
```

Generate a session secret with, for example, `openssl rand -base64 48`.
