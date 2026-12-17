# MVP scope

What is in the demonstration MVP, and how real each part is. "Implemented" means the code exists
and runs in demo mode; it does not mean it has been tested or verified. For what has been checked,
see [progress](../development/progress.md) and [testing strategy](../testing/testing-strategy.md).

Legend: **Implemented** — works in demo mode with the demo database. **Simulated** — behaves
realistically but nothing real happens. **Prepared** — code exists for the live path, never run
against the real service. **Not built**.

## Customer experience

| Capability                                                        | Status      | Notes                                               |
| ----------------------------------------------------------------- | ----------- | --------------------------------------------------- |
| Homepage, about, contact, delivery information, FAQ               | Implemented | Copy and facts need owner review                    |
| Shop with filters, search and sorting                             | Implemented |                                                     |
| Product page: sizes, wrap, ribbon, extras, greeting-card preview  | Implemented |                                                     |
| Occasions, flower guide, journal                                  | Implemented | Journal and most imagery are illustrative           |
| Flower finder                                                     | Implemented | Rule-based; no AI                                   |
| Bouquet builder (`/create`)                                       | Implemented | Custom line with per-stem pricing                   |
| Custom request with reference photograph and quotation            | Implemented | Photograph stored on local disk                     |
| Favourites                                                        | Implemented | Stored in the browser only                          |
| Bag                                                               | Implemented | Stored in the browser; card text in session storage |
| Guest checkout, collection or delivery, date and slot             | Implemented | Zones, fees and slots are illustrative              |
| Promotion codes                                                   | Implemented |                                                     |
| Minimum initial payment, full payment, custom amount              | Implemented |                                                     |
| Paying                                                            | Simulated   | Demo payment page; no money moves                   |
| Order confirmation and private tracking link                      | Implemented |                                                     |
| Pay remaining balance                                             | Simulated   | Same simulated provider                             |
| Reviews for completed orders                                      | Implemented | Moderated; seeded reviews are illustrative          |
| Customer accounts (register, sign in, orders, addresses, profile) | Implemented | Demo mode only; registration is closed in live mode |
| Draft privacy, terms and refund pages                             | Implemented | Drafts, not approved or legally reviewed            |

## Business experience

| Capability                                                                 | Status      | Notes                                      |
| -------------------------------------------------------------------------- | ----------- | ------------------------------------------ |
| Staff sign-in with roles (owner, admin, staff)                             | Implemented | Demo accounts; live sign-in is Prepared    |
| Overview with today's figures                                              | Implemented |                                            |
| Orders list and detail, status changes with server-side guards             | Implemented |                                            |
| Offline payment recording, refund request and resolution                   | Implemented | Refund transfer is Simulated               |
| Balance reminder                                                           | Simulated   | Recorded, not sent                         |
| Custom requests and quotations                                             | Implemented |                                            |
| Deliveries and collections view                                            | Implemented | No rider assignment                        |
| Payments view, items needing attention                                     | Implemented |                                            |
| Reports and CSV export                                                     | Implemented | Calculated from recorded data              |
| Products, categories, occasions, flowers, extras                           | Implemented |                                            |
| Inventory with reservation, tracked and availability-only modes            | Implemented |                                            |
| Customers                                                                  | Implemented | Read-only views                            |
| Review moderation and owner response                                       | Implemented |                                            |
| Promotions, journal articles, announcements                                | Implemented |                                            |
| Settings: business, delivery, payments (policy), notifications, appearance | Implemented | Notification switches do not send anything |
| Audit log                                                                  | Implemented |                                            |
| Demo control panel and reset                                               | Implemented | Demo mode only                             |

## Integrations

| Integration                | Status                   | Notes                                                              |
| -------------------------- | ------------------------ | ------------------------------------------------------------------ |
| Simulated payment provider | Implemented              | Uses the same event pipeline as a real provider                    |
| Monime                     | Prepared                 | Adapter and webhook written from documentation; never called       |
| Supabase Postgres          | Prepared                 | Same schema and migrations; never connected                        |
| Supabase Auth              | Prepared                 | Sign-in path written; unverified. No registration, reset or invite |
| Supabase Storage           | Not built                | Uploads go to local disk                                           |
| Email                      | Not built                | Notifications are recorded as simulated                            |
| WhatsApp                   | Implemented (links only) | Click-to-chat links; no messages are sent by the application       |
| SMS                        | Not built                |                                                                    |

## Not in the MVP

- Real payments, real refunds through a provider.
- Sending any message (email, WhatsApp Business API, SMS).
- Background jobs: automatic expiry of unpaid orders, automatic balance reminders, automatic
  completion.
- Password reset, email verification, staff invitations, two-factor sign-in.
- Customer self-service cancellation or order editing.
- Rider assignment, routing, proof of delivery, maps and coordinates.
- Gift cards, subscriptions, loyalty, multi-branch stock.
- AI-assisted recommendations.
- Analytics, monitoring, error reporting, backups.
- Multiple languages or currencies.

## Before this can be more than a demonstration

See [production readiness](../deployment/production-readiness.md).
