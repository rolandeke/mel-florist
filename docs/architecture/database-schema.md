# Database schema

Source of truth: [`src/db/schema/index.ts`](../../src/db/schema/index.ts) (Drizzle, PostgreSQL).
The same schema and the same migrations (`supabase/migrations`) are used by the embedded demo
database (PGlite) and by a live Postgres database. There is currently one migration,
`0000_giant_random.sql`.

Conventions:

- Primary keys are text UUIDs generated in the application (`crypto.randomUUID()`), except
  `business_hours.day_of_week`, `settings.key` and the composite keys of join tables.
- Money columns are `integer` minor units of SLE.
- Timestamps are `timestamptz`; calendar dates are `date` in shop time (Africa/Freetown, UTC+0).
- Status columns are `text` typed in TypeScript; they are not database enums.
- Snapshots (purchaser, recipient, preferences, customisation, extras, card, policy) are `jsonb`.

## Entity-relationship diagram

Only relationships enforced by a foreign key are drawn.

```mermaid
erDiagram
  users ||--o{ customers : "user_id"
  customers ||--o{ customer_addresses : "customer_id (cascade)"
  customers ||--o{ orders : "customer_id"
  customers ||--o{ custom_requests : "customer_id"
  custom_requests ||--o{ quotations : "request_id (cascade)"

  categories ||--o{ products : "category_id"
  products ||--o{ product_images : "product_id (cascade)"
  products ||--o{ product_variants : "product_id (cascade)"
  products ||--o{ product_occasions : "product_id (cascade)"
  occasions ||--o{ product_occasions : "occasion_id (cascade)"
  products ||--o{ product_flowers : "product_id (cascade)"
  flowers ||--o{ product_flowers : "flower_id (cascade)"
  products ||--o{ product_extras : "product_id (cascade)"
  extras ||--o{ product_extras : "extra_id (cascade)"

  inventory_items ||--o{ inventory_movements : "item_id (cascade)"
  inventory_items ||--o{ inventory_reservations : "item_id (cascade)"

  orders ||--o{ order_items : "order_id (cascade)"
  products ||--o{ order_items : "product_id (set null)"
  orders ||--o{ order_status_history : "order_id (cascade)"
  orders ||--o{ payment_attempts : "order_id (cascade)"
  orders ||--o{ payment_transactions : "order_id"
  payment_attempts ||--o{ payment_transactions : "attempt_id"
  orders ||--o{ refunds : "order_id"
  orders ||--o| reviews : "order_id (cascade, unique)"
  products ||--o{ reviews : "product_id (set null)"

  users {
    text id PK
    text email UK
    text role "owner | admin | staff | customer"
    text password_hash "scrypt, demo accounts only"
    text auth_user_id UK "Supabase user (live)"
    boolean active
  }
  customers {
    text id PK
    text user_id FK
    text name
    text phone
    text email
    boolean marketing_opt_in
  }
  products {
    text id PK
    text slug UK
    text sku UK
    text category_id FK
    integer base_price
    integer deposit_percent "nullable, 1-100"
    text status "draft | published | archived"
    boolean is_illustrative
  }
  product_variants {
    text id PK
    text product_id FK
    integer price
    jsonb recipe "sku + quantity per unit"
  }
  inventory_items {
    text id PK
    text sku UK
    integer on_hand
    integer reserved
    integer committed
    boolean tracked
    boolean available
  }
  inventory_reservations {
    text id PK
    text order_id "no FK"
    text item_id FK
    integer quantity
    text status "active | committed | released | fulfilled"
  }
  orders {
    text id PK
    text reference UK "MF-…"
    text customer_id FK
    text status
    text payment_status
    text fulfilment "collection | delivery"
    date fulfilment_date
    integer total
    integer minimum_due
    integer amount_paid
    integer amount_refunded
    jsonb policy_snapshot
    text access_token_hash UK
    timestamptz payment_expires_at
    boolean flagged_for_review
  }
  order_items {
    text id PK
    text order_id FK
    text product_id FK "nullable"
    integer unit_price
    integer quantity
    integer line_total
    integer deposit_percent
    text deposit_rule
  }
  payment_attempts {
    text id PK
    text reference UK "PA-…"
    text order_id FK
    text purpose "initial | balance | additional"
    integer amount
    text status
    text provider "mock | monime"
    text provider_session_id
    text idempotency_key UK
  }
  payment_transactions {
    text id PK
    text order_id FK
    text attempt_id FK
    text type "payment | refund"
    text method
    integer amount
    text provider_ref
  }
  refunds {
    text id PK
    text order_id FK
    integer amount
    text status "requested | approved | completed | rejected"
  }
  custom_requests {
    text id PK
    text reference UK "CR-…"
    text customer_id FK
    text status
    text reference_image "private upload key"
    text access_token_hash UK
  }
  quotations {
    text id PK
    text request_id FK
    integer total
    text status "sent | accepted | declined | expired"
  }
  reviews {
    text id PK
    text order_id FK
    integer rating "1-5"
    text status "pending | approved | rejected"
    boolean is_illustrative
  }
```

## Tables without foreign keys

| Table              | Purpose                                                                              |
| ------------------ | ------------------------------------------------------------------------------------ |
| `wrap_options`     | Wrapping choices with price delta and optional inventory SKU                         |
| `ribbon_options`   | Ribbon choices                                                                       |
| `delivery_zones`   | Delivery areas, fee, express fee, same-day and express flags, `verified` flag        |
| `delivery_slots`   | Time slots (minutes after midnight), kind, capacity                                  |
| `business_hours`   | One row per weekday (PK `day_of_week`, 0 = Sunday)                                   |
| `blackout_dates`   | Closed dates, scope `all` or `delivery`                                              |
| `payment_policies` | Versioned payment policy; `version` unique; one row `is_active`                      |
| `payment_events`   | Every provider event received, with outcome and note                                 |
| `articles`         | Journal articles                                                                     |
| `promotions`       | Promotion codes                                                                      |
| `announcements`    | Announcement bar messages                                                            |
| `settings`         | Key/value JSON settings (business, scheduling, inventory, notifications, appearance) |
| `audit_logs`       | Staff action log                                                                     |
| `notifications`    | Record of (simulated) notifications with masked recipient                            |

## References held without a foreign key

These columns point at other rows by value but are not constrained, so history survives changes
to the referenced row:

`orders.slot_id`, `orders.zone_id`, `orders.quotation_id`, `order_items.variant_id`,
`inventory_reservations.order_id`, `inventory_movements.order_id`, `quotations.order_id`,
`payment_events.attempt_id`, `payment_events.order_id`, `notifications.order_id`,
`customer_addresses.zone_id`, `audit_logs.actor_id`, and every `inventory_sku` column
(`wrap_options`, `ribbon_options`, `extras`, `flowers.builder_variants[]`,
`product_variants.recipe[]`) → `inventory_items.sku`.

## Constraints

| Table                    | Constraint                            | Rule                                               |
| ------------------------ | ------------------------------------- | -------------------------------------------------- |
| `inventory_items`        | `inventory_non_negative`              | `on_hand`, `reserved`, `committed` ≥ 0             |
| `inventory_items`        | `inventory_not_oversold`              | not tracked, or `on_hand ≥ reserved + committed`   |
| `extras`                 | `extras_price_non_negative`           | `price ≥ 0` and `max_quantity ≥ 1`                 |
| `products`               | `products_deposit_percent_range`      | `deposit_percent` null or 1–100                    |
| `product_variants`       | `variant_price_non_negative`          | `price ≥ 0`                                        |
| `inventory_reservations` | `reservation_quantity_positive`       | `quantity > 0`                                     |
| `orders`                 | `orders_amounts_valid`                | all amounts ≥ 0 and `minimum_due ≤ total`          |
| `order_items`            | `order_items_valid`                   | `quantity > 0`, `unit_price ≥ 0`, `line_total ≥ 0` |
| `payment_attempts`       | `payment_attempt_amount_positive`     | `amount > 0`                                       |
| `payment_transactions`   | `payment_transaction_amount_positive` | `amount > 0`                                       |
| `refunds`                | `refund_amount_positive`              | `amount > 0`                                       |
| `reviews`                | `review_rating_range`                 | `rating` between 1 and 5                           |
| `promotions`             | `promotion_value_positive`            | `value > 0`                                        |

Not enforced by the database (enforced in application code only): the allowed values of status
columns, category `deposit_percent` range, "only one active payment policy", and
`amount_paid`/`amount_refunded` agreeing with the ledger.

## Unique keys and indexes

| Table                                                                                                          | Unique                           | Other indexes                                            |
| -------------------------------------------------------------------------------------------------------------- | -------------------------------- | -------------------------------------------------------- |
| `users`                                                                                                        | `email`, `auth_user_id`          |                                                          |
| `customers`                                                                                                    |                                  | `phone`; `user_id`                                       |
| `categories`, `occasions`, `flowers`, `wrap_options`, `ribbon_options`, `extras`, `delivery_zones`, `articles` | `slug`                           |                                                          |
| `inventory_items`                                                                                              | `sku`                            |                                                          |
| `products`                                                                                                     | `slug`, `sku`                    | `(status, sort_order)`                                   |
| `product_images`, `product_variants`                                                                           |                                  | `product_id`                                             |
| `inventory_movements`                                                                                          |                                  | `(item_id, created_at)`                                  |
| `inventory_reservations`                                                                                       |                                  | `order_id`; `(status, expires_at)`                       |
| `blackout_dates`                                                                                               | `date`                           |                                                          |
| `orders`                                                                                                       | `reference`, `access_token_hash` | `status`; `customer_id`; `fulfilment_date`; `created_at` |
| `order_items`                                                                                                  |                                  | `order_id`                                               |
| `order_status_history`                                                                                         |                                  | `(order_id, created_at)`                                 |
| `custom_requests`                                                                                              | `reference`, `access_token_hash` | `status`                                                 |
| `payment_policies`                                                                                             | `version`                        |                                                          |
| `payment_attempts`                                                                                             | `reference`, `idempotency_key`   | `order_id`; `(provider, provider_session_id)`            |
| `payment_transactions`                                                                                         | `(method, provider_ref)`         | `order_id`                                               |
| `payment_events`                                                                                               | `(provider, event_id)`           | `attempt_id`                                             |
| `refunds`                                                                                                      |                                  | `order_id`                                               |
| `reviews`                                                                                                      | `order_id`                       |                                                          |
| `promotions`                                                                                                   | `code`                           |                                                          |
| `audit_logs`                                                                                                   |                                  | `created_at`                                             |
| `notifications`                                                                                                |                                  | `order_id`                                               |

The two unique indexes that matter most for payment integrity are
`payment_events (provider, event_id)` — an event can be stored once — and
`payment_transactions (method, provider_ref)` — a provider reference can be credited once.

## Concurrency

- Orders and payment attempts are locked with `SELECT … FOR UPDATE` inside transactions
  (`lockOrder`, `handleProviderEvent`, `resolveRefund`, `savePolicyAction`).
- Stock reservation is a single guarded `UPDATE … WHERE on_hand − reserved − committed ≥ n`; the
  `inventory_not_oversold` check is the backstop.
- The demo database is a single connection. Code inside a transaction must use its `tx` handle for
  every query (see the note on `loadSettings`).

## Migrations and seeds

| Task               | Command            | Notes                                                                       |
| ------------------ | ------------------ | --------------------------------------------------------------------------- |
| Generate migration | `pnpm db:generate` | Writes SQL to `supabase/migrations` from the schema                         |
| Apply              | `pnpm db:migrate`  | Demo: PGlite migrates itself when opened. Live: runs against `DATABASE_URL` |
| Seed               | `pnpm db:seed`     | Demo only; seeds when empty                                                 |
| Reset              | `pnpm demo:reset`  | Demo only; truncates every table and reseeds                                |

Seed data (`src/db/seeds`) is fictional and illustrative. Live mode never seeds.
