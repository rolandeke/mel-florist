# Future roadmap

Suggested order of work after the demonstration. Nothing here is committed, scheduled or built.
Items in phase A are prerequisites for trading and are detailed in
[production readiness](../deployment/production-readiness.md).

## A. Make it safe to trade

| Item                                                                                                    | Why                                       |
| ------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Monime test-token run and resolution of the open items in [the Monime notes](../integrations/monime.md) | The adapter has never been called         |
| Verify Supabase Postgres and Supabase Auth; add password reset and staff account management             | Live sign-in is unverified and incomplete |
| Private object storage for uploads                                                                      | Uploads are on local disk                 |
| Scheduled jobs: expire unpaid orders, reconcile pending payments                                        | Stock stays reserved otherwise            |
| Shared rate-limit store                                                                                 | The limiter is per process                |
| Owner sign-off on prices, zones, fees, hours, policies and photographs                                  | Demo values are illustrative              |
| Legal review of privacy, terms and refund pages                                                         | They are drafts                           |
| Monitoring, error reporting, backups                                                                    | None exist                                |

## B. Close the loop with customers

| Item                                                                                      | Notes                                                                 |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Real notifications (email first, then WhatsApp Business API or SMS)                       | Templates and a record of what would be sent already exist            |
| Automatic balance reminders                                                               | The policy already stores the switch and the deadline                 |
| Customer self-service: cancel an unpaid order, change the card message before preparation | The state machine already allows a customer to cancel an unpaid order |
| Email verification                                                                        |                                                                       |

## C. Operations

| Item                                           | Notes                                                  |
| ---------------------------------------------- | ------------------------------------------------------ |
| Rider or courier assignment, proof of delivery |                                                        |
| Verified map location and delivery boundaries  | Only after the owner confirms coordinates and coverage |
| Stock for quoted bespoke orders                | Accepted quotations reserve nothing today              |
| Supplier and restock records                   |                                                        |
| Staff invitations, per-user activity           |                                                        |

## D. Growth

| Item                                                     | Notes                                                   |
| -------------------------------------------------------- | ------------------------------------------------------- |
| Gift cards, subscriptions, reminders for important dates |                                                         |
| AI-assisted recommendations                              | `Recommender` in the flower finder is the intended seam |
| Corporate and event orders                               |                                                         |
| Additional languages                                     |                                                         |
| Multi-branch inventory                                   |                                                         |
| Analytics                                                | With consent handling                                   |

## Technical housekeeping

- Remove unused scaffold folders and unused dependencies (see
  [known limitations](../development/known-limitations.md)).
- Add a Content-Security-Policy.
- Move status columns to database enums or check constraints.
- Reconciliation check that `orders.amount_paid` matches the ledger.
