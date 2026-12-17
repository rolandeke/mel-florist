# Monime integration — verified findings

Reviewed **2026-12-17** against the official documentation at `https://docs.monime.io`
(API release `caph.2025-08-23`). Only behaviour listed as **Confirmed** may be implemented in
`src/lib/payments/monime/`. Anything marked **Not confirmed** must be re-checked with Monime
(or tested with a test token) before it is relied on.

Status in this project: **adapter prepared, live payments disabled** (`ENABLE_LIVE_PAYMENTS=false`).
No request has been sent to Monime from this codebase.

## 1. Authentication (confirmed)

| Item             | Value                                                                                                          |
| ---------------- | -------------------------------------------------------------------------------------------------------------- |
| Base URL         | `https://api.monime.io`, paths under `/v1/` (same for test and live)                                           |
| Auth             | `Authorization: Bearer <access token>`                                                                         |
| Space            | `Monime-Space-Id: spc-…` (required)                                                                            |
| Version          | `Monime-Version: caph.2025-08-23` (optional)                                                                   |
| Body             | `Content-Type: application/json`                                                                               |
| Success envelope | `{ "success": true, "messages": [], "result": … }`                                                             |
| Error envelope   | `{ "success": false, "messages": [], "error": { code, reason, message, details } }` — branch on `error.reason` |

Tokens are server-side only. Test tokens are prefixed `mon_test_` (expire after 2 months, simulated
transactions only); live tokens are `mon_…`. Environments are fully isolated.
`GET https://api.monime.io` reports `status.environment` and `status.isAuthenticated`.

## 2. Checkout flow used: hosted Checkout Session (confirmed)

`POST /v1/checkout-sessions` with headers `Authorization`, `Monime-Space-Id`, `Idempotency-Key`.

Body: `name` (≤150, required), `lineItems` (1–16, required; each `{ type: "custom", name ≤100,
price: { currency, value }, quantity, reference?, description? }`), optional `description`,
`successUrl`, `cancelUrl` (≤255), `reference` (≤255, "external reference identifier (e.g., order ID)"),
`callbackState` (≤255), `metadata` (flat string map), `paymentOptions`, `brandingOptions.primaryColor`.

- There is **no top-level amount**; Monime derives the total from line items. For a deposit or
  balance payment we therefore send **one line item** ("Deposit for order MF-1024") priced at the
  amount due.
- Response `result`: `id`, `status` (`pending` | `completed` | `cancelled` | `expired`),
  `orderNumber`, `redirectUrl` (send the customer here), `expireTime`, `createTime`.
- `successUrl` is called by Monime with **POST**; that endpoint must verify the session
  server-side before showing success. A redirect is never proof of payment.
- `GET /v1/checkout-sessions/{id}` returns the authoritative `status`.
- `DELETE /v1/checkout-sessions/{id}` only before the customer has initiated it.

Not confirmed: body of the `successUrl` POST and how `callbackState` is delivered; HTTP method for
`cancelUrl`; session lifetime (no request field — examples show 30–60 minutes). Our own payment
attempt expiry (default 30 min) is enforced independently; a `completed` event arriving after our
expiry is recorded and flagged for review, never discarded.

Alternative (not used in MVP): `POST /v1/payment-codes` (USSD code with `amount`, `duration`,
`authorizedProviders`).

## 3. Payment channels (confirmed)

Channel types: `momo`, `card`, `bank`, `wallet`. Named: Orange Money (`m17`), Afrimoney (`m18`),
Visa/Mastercard, local banks (`slb001`, `slb004`, `slb007`), wallet `dw001`. The hosted checkout
collects all credentials; the application never asks for a mobile-money PIN or card number.
`GET /v1/momos` and `GET /v1/banks` list providers. The storefront shows only channels configured
in admin settings.

## 4. Amounts (confirmed)

`{ "currency": "SLE", "value": <integer minor units> }` — "For 1 Leone (SLE 1), the value should be
100". This matches the application's internal integer minor units (NLe 550 = `55000`).
Min/max amounts: not confirmed.

## 5. Correlating orders (confirmed / partly)

We send `reference` = internal payment-attempt reference and `metadata` `{ order_ref, attempt_ref }`
(keys `[a-zA-Z0-9_-]`, not starting with `_`, `-` or `monime`; values ≤100 chars), and we store the
returned session `id` on the attempt. The documented `checkout_session.completed` sample does not
include `reference`/`metadata`, so correlation is by **stored session id** (`object.id`), followed by
a re-fetch of the session.

## 6. Webhooks (confirmed)

- Register in the dashboard (Developer → Webhooks) or `POST /v1/webhooks`; URL must be public HTTPS
  with a domain (no localhost/IP). Webhooks are per environment.
- Events handled: `checkout_session.completed`, `checkout_session.cancelled`,
  `checkout_session.expired`. There is **no** `payment.failed` and **no** refund event.
- Payload: `{ apiVersion, event: { id: "wke-…", name, timestamp }, object: { id, type }, data: {…} }`.
- Signature header `Monime-Signature: t=<unix seconds>,v1=<base64>` where
  `v1 = base64(HMAC-SHA256(webhookSecret, t + "_" + rawBody))`. Use the raw body bytes,
  constant-time comparison, reject when `now − t > 300s` or `t − now > 60s`, respond `401` on failure.
- Delivery: any 2xx = success; non-2xx (including 3xx/4xx) is retried with exponential backoff.
  Duplicates and out-of-order delivery are possible → dedupe on `event.id` (we persist every event id
  permanently in `payment_events`).

## 7. Status retrieval / reconciliation (confirmed)

`GET /v1/checkout-sessions/{id}`; `GET /v1/payments?orderNumber=…`; `GET /v1/payments/{id}`
(`pending` | `processing` | `completed`). Used by the reconcile action for attempts stuck in PENDING.

## 8. Idempotency (confirmed)

`Idempotency-Key` (≤64 chars; recommended 25–64) required on POST creates, scoped per space, cached
24h; same key with a different body → `409` `idempotency_key_in_use`. Errors are not cached. We use
a UUID stored on the payment attempt.

## 9. Refunds — **no API**

There is no refund endpoint or event. Refunds are processed manually in the Monime dashboard.
In this application a refund is an internal workflow (request → review → marked completed with a
reference by an authorised user); the Monime adapter's `requestRefund` returns `unsupported`.

## 10. Testing

Test mode is selected by the token. Test card/phone numbers and forcing failures on hosted checkout:
not confirmed — verify with a test token before go-live.

## 11. SDK

No official server-side Node SDK (community packages `monime-package`, `monimejs` are unofficial).
The adapter uses `fetch`.

## Go-live checklist

1. Monime space + live token + webhook (HS256 secret) → set `MONIME_ACCESS_TOKEN`, `MONIME_SPACE_ID`,
   `MONIME_WEBHOOK_SECRET`; `PAYMENT_MODE=monime`; `ENABLE_LIVE_PAYMENTS=true`.
2. Run the full flow with a **test** token first; confirm the not-confirmed items above.
3. Confirm enabled channels with the merchant and mirror them in admin settings.

## Sources (read 2026-12-17)

- https://docs.monime.io/llms.txt · /agents.md · /apis/openapi.json · /apis/changelog
- https://docs.monime.io/docs/get-started/quickstart · /docs/get-started/how-it-works
- https://docs.monime.io/docs/developer-resources/api-basics/{api-headers,authentication,environment,errors-and-error-handling,idempotency,object-metadata}
- https://docs.monime.io/docs/developer-resources/guides/checkout-session/{overview,create-checkout-session-nextjs}
- https://docs.monime.io/docs/developer-resources/guides/webhook/{getting-started,creating-webhooks,structure-and-events,hmac-verification,delivery-and-retries}
- https://docs.monime.io/docs/developer-resources/integrations/wordpress/woocommerce/{configuration,usage-and-order-management}
- https://docs.monime.io/apis/versions/caph-2025-08-23/checkout-session/create-checkout-session
