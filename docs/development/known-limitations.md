# Known limitations

An honest list of what the demonstration does not do, or does only partly. Items that block real
use are also tracked in [production readiness](../deployment/production-readiness.md).

## Simulated or unverified

| Area          | Limitation                                                                                                                                          |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Payments      | All payments are simulated. No money moves                                                                                                          |
| Monime        | Adapter and webhook written from documentation; never called. Several provider behaviours are unconfirmed (see [Monime](../integrations/monime.md)) |
| Refunds       | The transfer is simulated in demo. Monime has no refund API; live refunds would be manual                                                           |
| Notifications | Nothing is sent. Messages are recorded as "simulated", always on the WhatsApp channel, whatever the settings switches say                           |
| Live database | The Postgres path has never been connected                                                                                                          |
| Live sign-in  | The Supabase Auth path has never been exercised; there is no way to create or link live users                                                       |
| Demo data     | Prices, zones, fees, hours, stock, customers, orders and reviews are fictional or illustrative                                                      |

## Missing behaviour

| Area               | Limitation                                                                                                                                                                                                                                               |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Background jobs    | None. Overdue unpaid orders are expired by `sweepExpiredOrders`, which runs at most once a minute when someone views availability, places an order, starts a payment or opens the dashboard. On a quiet site, stock stays held until the next such visit |
| Balance reminders  | Not automatic. Staff can record one; it is simulated. `balanceDueHoursBefore` is stored but nothing acts on the deadline                                                                                                                                 |
| Completion         | Orders are not completed automatically after delivery or collection                                                                                                                                                                                      |
| Queued emails      | Retried only when another notification triggers a delivery run; there is no scheduled job                                                                                                                                                                |
| Customer actions   | No self-service cancellation or editing of an order                                                                                                                                                                                                      |
| Lost tracking link | The link is shown on screen and kept in a cookie; nothing is emailed. A guest who loses it must contact the shop                                                                                                                                         |
| Accounts           | No password reset, email verification, two-factor sign-in or staff management screens. Registration is demo-only                                                                                                                                         |
| Favourites         | Stored in the browser only; not synchronised to an account                                                                                                                                                                                               |
| Balance payments   | Once the minimum is met, an online payment must clear the whole balance; part-payments need staff                                                                                                                                                        |
| Quoted orders      | Orders from accepted quotations reserve no stock, default to collection and have a free-text time                                                                                                                                                        |
| Delivery           | No rider assignment, routing, proof of delivery, map or coordinates                                                                                                                                                                                      |
| Promotions         | A code is counted when the order is placed, not when it is paid; it is given back if the order is cancelled, declined or expires. A reinstated order keeps its discount even if the code has since run out                                               |
| Reinstated orders  | Reinstating an expired order after a late payment does not re-reserve stock; staff must check by hand                                                                                                                                                    |
| Unmatched events   | A provider event that matches no payment attempt is stored as rejected but is attached to no order                                                                                                                                                       |
| Initial live data  | No tooling to set up a live database (policy, hours, zones, catalogue, staff)                                                                                                                                                                            |
| Monitoring         | No error reporting, metrics, alerting or backups                                                                                                                                                                                                         |

## Technical constraints

| Area                | Limitation                                                                                                                                         |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Demo database       | PGlite is single-process and single-connection: one server instance; stop the server before running database scripts                               |
| Rate limiting       | In memory, per process; lost on restart; keyed on forwarded headers that an untrusted client could set. Checkout and payment start are not limited |
| Uploads             | Stored in the database (`private_images`); fine for demo volumes, not for a busy live shop; never cleaned up                                       |
| Headers             | No Content-Security-Policy                                                                                                                         |
| Sessions            | No revocation list or idle timeout; a local demo uses a public fallback signing secret (a hosted demo must set its own)                            |
| Demo tracking links | Seeded orders use predictable tokens so the demo can link to them                                                                                  |
| Database            | Status values and some rules are enforced in code, not by database constraints; no row-level security                                              |
| Reference numbers   | Derived from the current maximum inside the transaction; the unique index is the guard against a clash under concurrency                           |
| Timezone            | Shop time is computed as UTC — correct for Freetown only                                                                                           |
| Currency, language  | SLE and British English only                                                                                                                       |
| Migrations          | Forward-only; no rollback scripts                                                                                                                  |

## Content and legal

- Privacy, terms and refund pages are drafts, not legally reviewed.
- Reference photographs have not been approved for publication by the owner.
- Many images are AI-generated illustrations, flagged in data and in the
  [asset inventory](../design/asset-inventory.md).
- Seeded reviews are illustrative and must be removed before launch.
- No map coordinates are stored; the directions link searches by address.
- Mockup 02 (product personalisation) was missing from the supplied designs; the product page
  follows the specification and the shared visual language. Mockup 07's "pay at pickup" without a
  deposit was not carried over.

## Quality not yet established

No claim is made about test results, coverage, accessibility conformance or performance. The
integration, end-to-end and accessibility suites were still being written when this document was
prepared. Record results in [testing strategy](../testing/testing-strategy.md). Journeys not yet
checked by hand are listed in [progress](progress.md).

## Housekeeping

- Many folders under `src` contain only a `.gitkeep` from the initial scaffold
  (for example `src/db/repositories`, `src/hooks`, `src/stores`, `src/lib/email`).
- `motion` and `react-hook-form` (with `@hookform/resolvers`) are installed but not imported
  anywhere in `src`; animation is CSS-based and forms use native form actions.
- Several variables in `.env.example` are not read by the application
  (see [environment variables](../deployment/environment-variables.md)).
- Live sign-in (Supabase Auth password grant) and `pnpm live:staff` have not yet been run against a real Supabase project.
- Services query the database directly through Drizzle; there is no separate repository layer.

## Recorded during final QA

| Area                | Limitation                                                                                                                                                    |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Registration        | Demo only. It says when an email is already registered, which would allow account discovery; the live sign-up flow must not.                                  |
| Rate limiting       | Per process, keyed on `x-forwarded-for`; checkout, payment start and the webhook are not limited. Needs a shared store and a trusted client IP before launch. |
| Headers             | No Content-Security-Policy yet.                                                                                                                               |
| Notifications       | The settings switches are saved but every notification is recorded as a simulated WhatsApp message.                                                           |
| Unused dependencies | `motion`, `react-hook-form` and `@hookform/resolvers` are installed but not used; animation is CSS and forms use server actions.                              |
| Repository layer    | Services use Drizzle directly; `src/db/repositories` is an empty placeholder.                                                                                 |
| Imagery             | Only the hero is an AI illustrative image; extras, occasion tiles and three products show a placeholder panel because the Canva generation credits ran out.   |
