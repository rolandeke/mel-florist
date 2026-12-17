# Data privacy

What personal data the application stores, where, and who can see it. This is a technical
description, not a legal assessment. The published privacy page (`/privacy`) is a **draft** that
has not been approved by the business or reviewed by a legal adviser.

In demo mode all people and contact details are fictional (seeded from
`src/db/seeds/people.ts`).

## Personal data stored

| Data                                                                         | Where                                                                         | Notes                                                                                                     |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Account email, name, role                                                    | `users`                                                                       |                                                                                                           |
| Password                                                                     | `users.password_hash`                                                         | scrypt hash, demo accounts only. In live mode passwords would be held by Supabase Auth, not this database |
| Customer name, phone, WhatsApp number, email                                 | `customers`                                                                   | Guests get a customer row too, matched by phone number                                                    |
| Communication preferences, marketing opt-in                                  | `customers`                                                                   | Marketing opt-in defaults to off                                                                          |
| Staff notes about a customer                                                 | `customers.notes`                                                             |                                                                                                           |
| Saved addresses (recipient name, phone, address, landmark)                   | `customer_addresses`                                                          | Signed-in customers only                                                                                  |
| Purchaser snapshot (name, phone, WhatsApp, email)                            | `orders.purchaser`, `custom_requests.purchaser`                               | Copied at order time                                                                                      |
| Recipient (name, phone, address, area, landmark, instructions, location pin) | `orders.recipient`                                                            | A third party who has not interacted with the site                                                        |
| Gift preferences (hide prices, sender private, …)                            | `orders.preferences`                                                          |                                                                                                           |
| Greeting-card message, recipient and sender names                            | `order_items.card`                                                            | Personal content                                                                                          |
| Custom request details and instructions                                      | `custom_requests`                                                             |                                                                                                           |
| Reference photograph                                                         | file under `.data/uploads/requests`, key in `custom_requests.reference_image` | Re-encoded; metadata removed                                                                              |
| Finished-bouquet photograph                                                  | file under `.data/uploads/completed`, key in `orders.completed_photo`         |                                                                                                           |
| Review text and display name                                                 | `reviews`                                                                     | Public once approved                                                                                      |
| Order history entries (may include names)                                    | `order_status_history`                                                        |                                                                                                           |
| Staff names against actions                                                  | `audit_logs`, `payment_transactions.recorded_by`, `refunds`                   |                                                                                                           |
| Masked phone number and message preview                                      | `notifications`                                                               | Masked, e.g. `+232 •• ••• •89`                                                                            |

## Data not collected

- Card numbers, card security codes, mobile-money PINs or bank credentials. Payment happens on
  the provider's hosted page (simulated in the demo).
- Dates of birth, identity documents or geolocation coordinates.
- Analytics or advertising identifiers. No analytics, tracking pixels or third-party scripts are
  included.

## Data held in the browser

| Item               | Storage                                | Contents                                 |
| ------------------ | -------------------------------------- | ---------------------------------------- |
| Session            | `mels_session` cookie (httpOnly)       | Signed token: user id, name, email, role |
| Order access       | `mels_o_<reference>` cookie (httpOnly) | The order's private token, 30 days       |
| Bag                | `localStorage` (`mels-bag`)            | Product choices; no card text            |
| Greeting-card text | `sessionStorage` (`mels-cards`)        | Cleared when the tab session ends        |
| Favourites         | `localStorage` (`mels-favourites`)     | Product identifiers                      |

All cookies are strictly necessary for sign-in and order access; none are for tracking. There is
no cookie banner.

## Third parties

| Party                         | Data sent                                                                                             | Status                    |
| ----------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------- |
| Google Fonts                  | None at runtime — fonts are fetched at build time and self-hosted by Next.js                          | In use                    |
| WhatsApp                      | Nothing by the application. A click-to-chat link opens WhatsApp on the visitor's device               | In use (links only)       |
| Google Maps                   | Nothing by the application. A directions link opens a search for the shop's address                   | In use (link only)        |
| Monime                        | Order reference, payment-attempt reference, amount, a description. No customer name, phone or address | Prepared, disabled        |
| Supabase                      | Database contents; sign-in email and password to Supabase Auth                                        | Prepared, never connected |
| Email, SMS, WhatsApp Business | —                                                                                                     | Not integrated            |

## Who can see what

| Viewer                         | Access                                                                            |
| ------------------------------ | --------------------------------------------------------------------------------- |
| Anyone                         | Approved reviews (display name and text)                                          |
| Holder of a private order link | That order: items, card message, recipient details, payment history, photograph   |
| Signed-in customer             | Their own profile, addresses and orders only                                      |
| Staff role                     | Orders, customers, payments view, custom requests and their reference photographs |
| Admin and owner                | Everything above plus reports, export, audit log and settings                     |

Treat a private order link like a password: anyone who has it can read the order.

## Minimisation measures in the code

- Guest tokens are stored only as hashes.
- Notification records hold masked recipients and previews without card messages or addresses.
- Payment event records hold amounts and identifiers, not customer details.
- Audit metadata is intended to exclude card messages, addresses and credentials.
- Uploaded photographs are re-encoded, which removes embedded metadata.
- Greeting-card text is kept out of long-lived browser storage.
- The reports CSV export contains order references, statuses, dates and amounts only — no names,
  phone numbers or addresses.
- The demo is excluded from search engines.

## Not yet done

| Gap                                                                                                                                                                         |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No retention periods and no automatic deletion or anonymisation of old orders, requests or uploads                                                                          |
| No way for a customer to export or delete their data, or delete their account, in the application                                                                           |
| No consent record beyond `terms_accepted_at` on the order and the marketing opt-in flag                                                                                     |
| No encryption at the application level; protection at rest depends entirely on the hosting                                                                                  |
| Uploaded files sit on local disk and are not removed when an order or request is deleted                                                                                    |
| No assessment against Sierra Leone data-protection law or, for diaspora customers, the laws of their countries (for example UK or EU rules). This needs professional advice |
| The privacy policy, terms and refund policy are drafts                                                                                                                      |
| No breach-response procedure                                                                                                                                                |
