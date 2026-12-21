# Customer emails (Resend)

In live mode, customers who gave an email address receive an email for each order update the shop
already logs: order received, payment received, confirmed, ready, on its way, completed, cancelled,
balance reminder, quotation ready and refund update. The demo never sends email; it logs a
"simulated" copy instead.

## How it works

- `recordNotification` (`src/features/notifications/service.ts`) records the WhatsApp entry as before
  and, when the purchaser gave an email, an email entry. Its status is decided inside the same
  transaction: `simulated` (demo, or "Simulate instead of sending" on), `skipped` (Resend not set up,
  or "Email updates" off in Settings → Notifications), otherwise `queued`.
- After the response is sent (`after()`), `deliverQueuedEmails` (`src/features/notifications/email.ts`)
  claims each queued email, looks up the address again (skipping customers who opted out of email),
  and sends it with `POST https://api.resend.com/emails`. The notification id is the
  `Idempotency-Key`, so a retry never sends twice within Resend's 24-hour window.
- 429, 5xx and network errors stay queued and are retried on the next delivery run (up to 5 tries);
  other errors fail at once. Errors are shown in Settings → Notifications with any email address
  removed. The address itself is never stored on the notification, only a masked form.
- Emails carry the reference, the one-line update and a link to `/track-order` (no secret in the
  link). Card messages and delivery addresses are never included.

Resend facts used (read 21 December 2026, resend.com/docs): bearer key; a `User-Agent` header is
required; fields `from`, `to`, `subject`, `html`, `text`, `reply_to`; success returns `{ id }`;
`Idempotency-Key` up to 256 characters, kept 24 hours; 10 requests a second per team; the free plan
sends 100 emails a day and 3,000 a month; sending requires a verified domain.

## Setting it up

1. **A domain.** Resend only delivers to real customers from a domain you have verified. Until the
   shop has its own domain (e.g. melsflorist.com), email can only be tested to the Resend account's
   own address.
2. In Resend → Domains, add the domain (a subdomain such as `send.` is fine) and add the DNS records
   it shows at the domain's registrar. Wait until it shows Verified.
3. Set `RESEND_API_KEY`, `EMAIL_FROM` (e.g. `Mels' Florist <orders@melsflorist.com>`) and, if wanted,
   `EMAIL_REPLY_TO` in Vercel → Production, and redeploy.
4. Dashboard → Settings → Notifications: tick **Email updates**, untick **Simulate instead of
   sending**, save. The live shop starts with email off.
5. Test one email first: `pnpm email:test --to you@example.com` (reads `.env.local`).

## Not covered

- No retry runs on a quiet site: a queued email waits for the next notification to trigger a
  delivery run. Each run also picks up anything still queued.
- No unsubscribe link: these are transactional order updates, and customers can turn email off in
  their account.
