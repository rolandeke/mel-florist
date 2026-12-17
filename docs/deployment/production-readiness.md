# Production readiness checklist

**Current status: not ready for real customers or real payments.** This is a private
demonstration. Every item below is unchecked unless someone has done it and recorded the evidence
here. Do not tick an item on the strength of code existing — only on the strength of it having
been exercised and reviewed.

Live payments stay disabled (`ENABLE_LIVE_PAYMENTS=false`) until the owner and the developer have
explicitly authorised them.

## Payments (Monime)

The adapter (`src/lib/payments/monime.ts`) and webhook (`/api/webhooks/monime`) were written from
documentation. **No request has ever been sent to Monime.** See
[the Monime notes](../integrations/monime.md).

- [ ] Monime merchant space created in the business's name; enabled channels confirmed with Monime
- [ ] End-to-end run with a **test** token on a staging domain: create session → pay → webhook →
      order advances
- [ ] Open items from the Monime notes resolved:
  - [ ] body and method of the `successUrl` callback, and how `callbackState` is delivered
  - [ ] HTTP method used for `cancelUrl`
  - [ ] checkout session lifetime, and how it interacts with the application's own payment expiry
  - [ ] minimum and maximum amounts
  - [ ] how to force failures and test cards or numbers in test mode
  - [ ] whether the completed-session record reliably carries the amount actually paid
        (the adapter derives the amount from the session's line item)
- [ ] Webhook registered on a public HTTPS domain; signature verification proven with a real
      delivery; behaviour on retry and duplicate delivery observed
- [ ] Each case reconciled against the Monime dashboard: success, cancellation, expiry, duplicate
      event, out-of-order events, payment after the order expired
- [ ] Refund procedure agreed and rehearsed (Monime has no refund API: refund in the Monime
      dashboard, then record it in the application)
- [ ] Daily reconciliation routine between the Monime dashboard and `/admin/payments`
- [ ] Payment methods shown to customers match the channels actually enabled
- [ ] Explicit written authorisation to set `ENABLE_LIVE_PAYMENTS=true`

## Database and sign-in

See [Supabase](../integrations/supabase.md). **Never connected.**

- [ ] Migrations applied cleanly to the production-grade Postgres
- [ ] Transactions and row locks verified through the chosen connection pooler
- [ ] Database not reachable through any public data API (row-level security or API disabled)
- [ ] Supabase Auth sign-in verified against a real project
- [ ] A way to create, link, deactivate and remove staff accounts
- [ ] Password reset and email verification
- [ ] Decision on customer registration in live mode (currently disabled)
- [ ] Initial data tooling: active payment policy, hours, slots, zones, catalogue
      (a live database starts empty and nothing seeds it)
- [ ] Strong `SESSION_SECRET` generated and stored only in the host's secret store
- [ ] Automated backups with a tested restore
- [ ] A plan for schema changes (migrations are forward-only)

## File storage

- [ ] Private object storage for customer reference photographs and finished-bouquet photographs
      (today they are stored in the database's `private_images` table, which suits the demo only)
- [ ] Access only through authorised server routes or short-lived signed URLs
- [ ] Deletion and retention rules for uploads

## Background work

There is no scheduler.

- [ ] Scheduled expiry of unpaid orders. Today `sweepExpiredOrders` runs opportunistically (at
      most once a minute, triggered by storefront scheduling, order placement, payment start and
      the dashboard); a scheduled job would make it independent of traffic
- [ ] Scheduled reconciliation of pending payment attempts
- [ ] Decision on automatic balance reminders and automatic completion

## Security

See [security requirements](../security/security-requirements.md).

- [ ] Shared rate-limit store (the current limiter is per process and resets on restart)
- [ ] Trusted proxy configuration so client addresses cannot be spoofed
- [ ] Rate limits on checkout, payment start and the webhook
- [ ] Content-Security-Policy
- [ ] Independent security review, including the authorisation rules and the webhook
- [ ] Dependency and secret scanning
- [ ] Confirmation that no demo account, demo token or demo data exists in the live database
- [ ] Confirmation that `/admin/demo` and `/checkout/mock/*` return 404 in the deployed build

## Notifications

- [ ] At least one real channel for order confirmation carrying the private tracking link
      (today nothing is sent; see [email](../integrations/email.md) and
      [WhatsApp](../integrations/whatsapp.md))
- [ ] Wording approved by the owner
- [ ] Consent basis for each channel confirmed

## Owner sign-off (business facts)

Everything in the demo data is illustrative until confirmed in writing.

- [ ] Products, names, descriptions and **prices**
- [ ] Extras, wraps, ribbons and their prices
- [ ] **Delivery areas and fees** (every seeded zone is marked unverified)
- [ ] **Opening hours**, time slots, capacities, same-day cut-off, lead times
- [ ] **Payment policy**: deposit percentages, delivery fee upfront, payment window, balance
      deadline
- [ ] **Cancellation and refund rules** by order stage
- [ ] Stock items and opening quantities, or a decision to use availability-only mode
- [ ] Every **photograph**: approval to publish each reference photograph; decision on each
      AI-generated illustrative image (replace or keep, clearly labelled) — see
      [asset inventory](../design/asset-inventory.md)
- [ ] Shop details: phone, WhatsApp, email, address, directions. No map coordinates are stored;
      add them only once verified
- [ ] About-page and homepage copy checked for accuracy — no invented history, awards, staff or
      statistics

## Content and legal

- [ ] Privacy policy, terms and refund policy reviewed by a legal adviser (they are drafts and
      say so)
- [ ] Data-protection obligations assessed for Sierra Leone and for diaspora customers
      (see [data privacy](../security/data-privacy.md))
- [ ] Retention periods defined and implemented
- [ ] **Only genuine reviews**: all seeded illustrative reviews removed
- [ ] Journal and flower-guide articles reviewed; illustrative labels correct
- [ ] Removal of all demonstration data: fictional customers, the 34 seeded orders, demo
      promotion codes, demo announcements

## Quality

No results are claimed here. Record them in
[testing strategy](../testing/testing-strategy.md#results-to-be-filled-from-the-latest-run).

- [ ] `pnpm check` and `pnpm build` pass on the release commit
- [ ] Integration, end-to-end and accessibility suites pass on the release commit
- [ ] Coverage thresholds met for money, deposits, orders and payments
- [ ] Manual pass on real phones (small Android, iPhone) and on desktop, 320–1920px
- [ ] Accessibility review against WCAG 2.2 AA, including keyboard and screen reader
- [ ] Performance measured on a mid-range phone over a slow connection
- [ ] Staging environment exercised with the owner

## Operations

- [ ] Hosting chosen and compatible with the constraints in the
      [deployment guide](deployment-guide.md)
- [ ] Production domain and HTTPS
- [ ] Error reporting and uptime monitoring with alerts
- [ ] Log handling that keeps personal and payment data out of logs
- [ ] Incident, refund-dispute and data-breach procedures
- [ ] Owner and staff trained; a named person responsible for daily reconciliation
- [ ] Support route for customers who lose their tracking link

## Sign-off

| Item                             | Name | Date | Evidence |
| -------------------------------- | ---- | ---- | -------- |
| Monime test run complete         |      |      |          |
| Security review complete         |      |      |          |
| Business facts approved by owner |      |      |          |
| Legal review complete            |      |      |          |
| Live payments authorised         |      |      |          |
