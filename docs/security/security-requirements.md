# Security requirements and implementation

What the code does today, and what it does not. Nothing here has been independently reviewed or
penetration-tested. Specification: §28 of the
[master implementation prompt](../requirements/master-implementation-prompt.md).

Related: [data privacy](data-privacy.md) ·
[production readiness](../deployment/production-readiness.md).

## Roles and permissions

Source: [`src/lib/auth/permissions.ts`](../../src/lib/auth/permissions.ts). Roles are stored on
`users.role`. A guest has no session.

| Permission                | Owner | Admin | Staff | Customer |
| ------------------------- | :---: | :---: | :---: | :------: |
| `dashboard.view`          |   ✓   |   ✓   |   ✓   |          |
| `orders.view`             |   ✓   |   ✓   |   ✓   |          |
| `orders.update`           |   ✓   |   ✓   |   ✓   |          |
| `orders.cancel`           |   ✓   |   ✓   |       |          |
| `payments.view`           |   ✓   |   ✓   |   ✓   |          |
| `payments.record_offline` |   ✓   |   ✓   |       |          |
| `refunds.manage`          |   ✓   |   ✓   |       |          |
| `catalogue.manage`        |   ✓   |   ✓   |       |          |
| `inventory.manage`        |   ✓   |   ✓   |   ✓   |          |
| `requests.manage`         |   ✓   |   ✓   |   ✓   |          |
| `customers.view`          |   ✓   |   ✓   |   ✓   |          |
| `deliveries.manage`       |   ✓   |   ✓   |   ✓   |          |
| `reviews.moderate`        |   ✓   |   ✓   |       |          |
| `content.manage`          |   ✓   |   ✓   |       |          |
| `promotions.manage`       |   ✓   |   ✓   |       |          |
| `reports.view`            |   ✓   |   ✓   |       |          |
| `settings.manage`         |   ✓   |   ✓   |       |          |
| `settings.payments`       |   ✓   |       |       |          |
| `audit.view`              |   ✓   |   ✓   |       |          |
| `demo.control`            |   ✓   |   ✓   |       |          |

`demo.control` additionally requires demo mode, no `DATABASE_URL`, and not a production
deployment (`assertDemo`).

### Where permissions are enforced

| Layer                 | Mechanism                                                                                                                                                |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dashboard layout      | `requireAdminPage()` — redirects to `/admin/login` without a staff session                                                                               |
| Dashboard pages       | `requireAdminPage(permission)` per page; navigation is filtered by permission                                                                            |
| Dashboard actions     | Every action is wrapped in `guarded(permission, …)` (`src/features/admin/guard.ts`), which calls `requirePermission` on the server before doing anything |
| Dashboard file routes | Report export, order photo and request reference image check the session and permission                                                                  |
| Customer area         | `requireCustomer()` loads only the customer row linked to the session                                                                                    |
| Order pages           | `findAuthorisedOrder` / `findOrderByToken` (below)                                                                                                       |

Hidden or disabled controls are never the only protection.

## Sessions

Source: [`src/lib/auth/session.ts`](../../src/lib/auth/session.ts).

| Aspect       | Implementation                                                                                                                                                                                   |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Token        | JWT signed with HS256 (`jose`) using `SESSION_SECRET`; subject = user id; claims name, email, role                                                                                               |
| Cookie       | `mels_session`, `httpOnly`, `sameSite=lax`, path `/`, 7 days; `secure` in production when the app URL is HTTPS                                                                                   |
| Verification | Signature and expiry checked on every request; the **user row is re-read**, so deactivating a user or changing their role takes effect immediately. The role in the cookie is not trusted        |
| Sign-out     | Deletes the cookie                                                                                                                                                                               |
| Secret       | Live mode refuses to start with a secret shorter than 32 characters. Demo mode falls back to a fixed, public value in the source — demo sessions are not secure and must never protect real data |

Not implemented: server-side session revocation list, session rotation, idle timeout, sign-out of
other devices, two-factor authentication.

## Credentials

Source: [`src/lib/auth/credentials.ts`](../../src/lib/auth/credentials.ts).

| Mode | Behaviour                                                                                                                                                                          |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Demo | Seeded accounts; passwords hashed with scrypt (random 16-byte salt, 64-byte hash), compared in constant time                                                                       |
| Live | Supabase Auth password grant, server to server; the Supabase user must be linked to a `users` row (`auth_user_id`) that holds the role. **Never exercised against a real project** |

Sign-in returns one generic message for every failure. The admin sign-in accepts staff roles only.
Registration (demo only) requires a password of at least 10 characters; it does tell the visitor
when an email address is already registered.

Demo accounts share one password defined in `src/db/seeds/people.ts` and shown on the demo
sign-in pages. They are created only by the demo seed, which live mode never runs.

## Guest order access

Sources: [`src/lib/security/tokens.ts`](../../src/lib/security/tokens.ts),
[`src/features/orders/services/access.ts`](../../src/features/orders/services/access.ts).

- Each order gets a token of 32 random bytes (base64url). Only its SHA-256 hash is stored
  (`orders.access_token_hash`, unique). The token is valid for 90 days and can be revoked
  (`access_token_revoked`).
- The raw token appears in the private tracking link and in an `httpOnly` cookie
  (`mels_o_<reference>`, 30 days) on the device that placed the order.
- `findOrderByToken` accepts only well-formed tokens and checks hash, revocation and expiry.
- `findAuthorisedOrder(reference)` grants access by reference only to: a device holding the
  matching cookie, the signed-in customer who owns the order, or staff.
- **An order reference alone opens nothing.** The tracking lookup says so explicitly.
- Custom requests use the same hashed-token scheme (`custom_requests.access_token_hash`); these
  tokens have no expiry.

Demo caveat: seeded orders use a **predictable** token derived from the order reference
(`demoAccessToken`) so the demo guide can link to them. This exists only in seeded demo data.

## Rate limiting

Source: [`src/lib/security/rate-limit.ts`](../../src/lib/security/rate-limit.ts). In-memory
sliding window.

| Action            | Limit             | Key                    |
| ----------------- | ----------------- | ---------------------- |
| Sign-in           | 6 per 10 minutes  | client address + email |
| Registration      | 5 per hour        | client address         |
| Tracking lookup   | 10 per 10 minutes | client address         |
| Review submission | 5 per hour        | client address         |
| Custom request    | 5 per hour        | client address         |

Limitations:

- **Per process.** Counters are lost on restart and are not shared between instances, so the
  limits do not hold on serverless or multi-instance hosting. A shared store is required before
  go-live.
- The client address is taken from `x-forwarded-for` / `x-real-ip`. Unless a trusted proxy sets
  these, a client can spoof them. Without either header every client shares the key `local`.
- Checkout, quoting, starting a payment and the webhook are **not** rate limited.

## Input validation

- Server actions and route handlers validate input with Zod (`src/features/checkout/schema.ts`,
  schemas beside each admin action). Lengths are capped; phone numbers and emails are checked.
- Prices, stock, schedule and deposit are recomputed on the server; client values are requests.
- Database access uses Drizzle's parameterised queries. The one raw statement is the demo-only
  `TRUNCATE` built from schema table names.
- Journal bodies use a small markdown renderer (`src/features/content/markdown.ts`), not raw HTML.
- CSV export quotes cells and neutralises values that begin with a formula character.

## Uploads

Source: [`src/lib/uploads/index.ts`](../../src/lib/uploads/index.ts). Used for customer reference
photographs and finished-bouquet photographs.

| Control | Implementation                                                                                                                       |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Size    | 5 MB per file (server actions accept bodies up to 6 MB)                                                                              |
| Type    | Checked by file signature — JPEG, PNG or WebP — not by name or declared type                                                         |
| Content | Decoded and re-encoded to WebP with Sharp (max 1600px, 40-megapixel input limit, auto-rotated); metadata such as location is dropped |
| Naming  | Random UUID file name; the original name is discarded                                                                                |
| Storage | `.data/uploads/{requests,completed}` — outside `public/`, never served statically                                                    |
| Serving | Only through routes that check authorisation; the key must match a strict pattern; responses are `private, no-store` with `nosniff`  |

| Route                                   | Who may read                               |
| --------------------------------------- | ------------------------------------------ |
| `/admin/custom-orders/[id]/reference`   | Staff with `requests.manage`               |
| `/admin/orders/[id]/photo`              | Staff with `orders.view`                   |
| `/track-order/[token]/photo`            | Holder of the order's private link         |
| `/order-confirmation/[reference]/photo` | Ordering device, owning customer, or staff |

Local disk storage is for the demonstration only. No malware scanning is performed.

## Payments and webhooks

- Provider adapters are server-only modules. Monime credentials are read from server-side
  environment variables, passed to the adapter by the factory and never logged or returned.
- `getPaymentProvider` refuses the simulated provider in live mode and refuses Monime unless
  `ENABLE_LIVE_PAYMENTS=true`.
- **Webhook** (`POST /api/webhooks/monime`): returns 404 unless Monime is enabled; rejects bodies
  over 100,000 characters; verifies `Monime-Signature` (`t=<seconds>,v1=<base64>`) as
  HMAC-SHA256 of `t + "_" + rawBody` with the webhook secret, compared in constant time, rejecting
  timestamps more than 300 seconds old or 60 seconds ahead; responds 401 on failure. For a
  completed session the adapter re-fetches the session from Monime and takes the amount from that
  record rather than from the webhook body. Payloads are not logged.
- Events are de-duplicated by `(provider, event id)` and processed in a transaction with the
  attempt and order locked.
- The return URL is never treated as proof of payment.
- The signature check has a unit test; the webhook as a whole has **not** been exercised against
  Monime.

## HTTP headers

Set for every path in [`next.config.ts`](../../next.config.ts):

| Header                      | Value                                          |
| --------------------------- | ---------------------------------------------- |
| `X-Content-Type-Options`    | `nosniff`                                      |
| `X-Frame-Options`           | `DENY`                                         |
| `Referrer-Policy`           | `strict-origin-when-cross-origin`              |
| `Permissions-Policy`        | `camera=(), microphone=(), geolocation=(self)` |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains`          |

`X-Powered-By` is disabled. **There is no Content-Security-Policy.**

## Demo isolation

| Safeguard                                               | Where                                                  |
| ------------------------------------------------------- | ------------------------------------------------------ |
| Live mode fails to start without required configuration | `parseEnv`                                             |
| No simulated payments in live mode                      | `parseEnv`, `getPaymentProvider`, `mockCheckoutAction` |
| Demo pages return 404 in live mode                      | `/admin/demo`, `/checkout/mock/[sessionId]`            |
| Reset and seed scripts refuse outside demo              | `scripts/database/guard.ts`, `assertDemo`              |
| Live database is never auto-migrated or seeded          | `src/db/client.ts`                                     |
| Demo is not indexable                                   | root layout metadata, `robots.ts`                      |

## Logging and audit

- Staff actions that change orders, money, catalogue, stock, policy or settings write
  `audit_logs` rows (actor, role, action, entity, summary, optional metadata).
- Notification records store a **masked** phone number and a short preview without card messages
  or addresses.
- The one application log line for payments records only an error message. Payment payloads and
  customer details are not logged by application code.
- The audit log is an ordinary table: it is not tamper-evident and has no retention policy.

## Secrets

No secrets are committed. `.env*` files are ignored except `.env.example`, which contains
placeholders only. No secret is read from a `NEXT_PUBLIC_*` variable.

## Not yet done

- Independent security review or penetration test.
- Verification of the live paths (Supabase Auth, Postgres, Monime webhook).
- Content-Security-Policy.
- Shared rate limiting; trusted-proxy handling for client addresses; limits on checkout and
  payment start.
- Password reset, email verification, two-factor sign-in, account lockout, staff account
  management screens.
- Session revocation.
- Private object storage with access control and malware scanning for uploads.
- Row-level security in the database (all access is through the application's single database
  role).
- Automated dependency and secret scanning.
- Data retention, deletion and export procedures (see [data privacy](data-privacy.md)).
- Automated authorisation tests are being written under `tests/integration` (the
  `tests/security` folder is also included in the integration project). See
  [testing strategy](../testing/testing-strategy.md) for their status; no result is claimed here.
