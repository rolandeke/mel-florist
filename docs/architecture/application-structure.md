# Application structure

How the source tree is organised. For the rules behind it see
[coding standards](../development/coding-standards.md).

## Top level

| Path                  | Contents                                                                 |
| --------------------- | ------------------------------------------------------------------------ |
| `src/app`             | Routes (App Router), grouped by area                                     |
| `src/features`        | Business logic by domain                                                 |
| `src/components`      | React components by area                                                 |
| `src/lib`             | Cross-cutting libraries: money, payments, auth, security, uploads, `cn`  |
| `src/db`              | `schema/index.ts`, `client.ts`, `seeds/`                                 |
| `src/config`          | `env.ts` (validated environment), `site.ts` (static brand defaults)      |
| `src/styles`          | `globals.css` — design tokens and base styles                            |
| `src/data`            | `image-index.json`, written by `pnpm images:prepare`                     |
| `supabase/migrations` | Drizzle-generated SQL migrations, used by both modes                     |
| `scripts`             | `database/{migrate,seed,reset,guard}.ts`, `images/{prepare,manifest}.ts` |
| `tests`               | `unit`, `integration`, `security`, `e2e`, `accessibility`, `fixtures`    |
| `public/images`       | Committed image derivatives                                              |
| `docs`                | This documentation                                                       |

Several folders under `src` contain only a `.gitkeep` (for example `src/db/repositories`,
`src/hooks`, `src/providers`, `src/services`, `src/stores`, `src/types`, `src/lib/email`,
`src/lib/supabase`, `src/lib/monime`). They are placeholders from the initial scaffold and hold no
code.

## Routes

### Storefront — `src/app/(storefront)`

| Route                                                                      | Purpose                                                           |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `/`                                                                        | Homepage                                                          |
| `/shop`, `/shop/[slug]`                                                    | Catalogue and product page                                        |
| `/occasions`, `/occasions/[slug]`                                          | Browse by occasion                                                |
| `/flowers`, `/flowers/[slug]`                                              | Flower guide                                                      |
| `/help-me-choose`                                                          | Flower finder                                                     |
| `/create`                                                                  | Bouquet builder                                                   |
| `/custom-order`, `/custom-order/[token]`                                   | Custom request form; private request and quotation page           |
| `/cart`, `/favourites`                                                     | Bag and favourites (stored in the browser)                        |
| `/checkout`, `/checkout/payment`                                           | Checkout form; payment choice for the order just placed           |
| `/checkout/mock/[sessionId]`                                               | Simulated provider page — demo only (404 in live)                 |
| `/order-confirmation/[reference]`                                          | Confirmation, for the device, owner or staff authorised to see it |
| `/track-order`, `/track-order/[token]`                                     | Tracking lookup and private tracking page                         |
| `/pay-balance/[token]`                                                     | Pay the outstanding balance from a private link                   |
| `/account`, `/account/{orders,orders/[id],addresses,favourites,profile}`   | Signed-in customer area                                           |
| `/journal`, `/journal/[slug]`, `/reviews`                                  | Content                                                           |
| `/about`, `/contact`, `/delivery-information`, `/faq`                      | Information pages                                                 |
| `/privacy`, `/terms`, `/refund-policy`                                     | Draft policy pages                                                |
| `…/photo` under `track-order/[token]` and `order-confirmation/[reference]` | Finished-bouquet photograph (authorised)                          |

### Auth — `src/app/(auth)`

`/login`, `/register`.

### Dashboard — `src/app/(dashboard)/admin`

`/admin/login` is public. Everything else is under the `(protected)` layout.

| Route                                                                                                            | Permission checked in navigation |
| ---------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| `/admin`                                                                                                         | `dashboard.view`                 |
| `/admin/orders`, `/admin/orders/[id]`                                                                            | `orders.view`                    |
| `/admin/custom-orders`, `/admin/custom-orders/[id]`                                                              | `requests.manage`                |
| `/admin/deliveries`                                                                                              | `deliveries.manage`              |
| `/admin/payments`                                                                                                | `payments.view`                  |
| `/admin/refunds`                                                                                                 | `refunds.manage`                 |
| `/admin/reports`, `/admin/reports/export` (CSV)                                                                  | `reports.view`                   |
| `/admin/products`, `…/new`, `…/[id]`, `/admin/categories`, `/admin/occasions`, `/admin/flowers`, `/admin/extras` | `catalogue.manage`               |
| `/admin/inventory`                                                                                               | `inventory.manage`               |
| `/admin/customers`, `/admin/customers/[id]`                                                                      | `customers.view`                 |
| `/admin/reviews`                                                                                                 | `reviews.moderate`               |
| `/admin/promotions`                                                                                              | `promotions.manage`              |
| `/admin/journal`, `…/new`, `…/[id]`                                                                              | `content.manage`                 |
| `/admin/settings`, `…/business`, `…/delivery`, `…/notifications`, `…/appearance`                                 | `settings.manage`                |
| `/admin/settings/payments`                                                                                       | `settings.payments` to save      |
| `/admin/audit-logs`                                                                                              | `audit.view`                     |
| `/admin/demo`                                                                                                    | `demo.control`, demo mode only   |

### API — `src/app/api`

| Route                           | Purpose                                                                    |
| ------------------------------- | -------------------------------------------------------------------------- |
| `GET/POST /api/payments/return` | Where a provider sends the customer back. Reconciles, then redirects       |
| `POST /api/webhooks/monime`     | Monime webhook. 404 unless `PAYMENT_MODE=monime` and live payments enabled |

Also `src/app/robots.ts` and `src/app/sitemap.ts`.

## Features — `src/features/<domain>`

The intended shape is `domain/` (pure), `services/` (database use-cases), `actions.ts` (server
actions). Smaller features use single files (`domain.ts`, `service.ts`, `queries.ts`).

| Feature         | Files                                                                                    | Responsibility                                                                 |
| --------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `pricing`       | `domain/pricing.ts`                                                                      | Line pricing, promotions, discount allocation, order totals                    |
| `deposits`      | `domain/calculate.ts`, `domain/types.ts`                                                 | Minimum initial payment, payment options, amount validation, policy validation |
| `orders`        | `domain/{state-machine,types}.ts`, `services/{core,transitions,access}.ts`, `actions.ts` | State machine, transitions in transactions, authorised access, tracking lookup |
| `payments`      | `domain/process-event.ts`, `services/payments.ts`, `actions.ts`                          | Start payment, provider events, offline payments, refunds, reconciliation      |
| `checkout`      | `quote.ts`, `place-order.ts`, `schema.ts`, `actions.ts`                                  | Authoritative quote, order creation, Zod schemas                               |
| `inventory`     | `service.ts`                                                                             | Reserve, commit, release, fulfil stock                                         |
| `scheduling`    | `domain.ts`, `service.ts`                                                                | Day and slot availability, slot validation                                     |
| `custom-orders` | `service.ts`, `actions.ts`                                                               | Custom requests, quotations, acceptance into an order                          |
| `catalogue`     | `queries.ts`, `filter.ts`, `types.ts`                                                    | Storefront catalogue reads and filtering                                       |
| `flower-finder` | `engine.ts`                                                                              | Rule-based recommendations                                                     |
| `cart`          | `store.ts`, `use-quote.ts`, `card-suggestions.ts`                                        | Zustand stores (bag, card text, favourites), quote hook                        |
| `account`       | `actions.ts`, `queries.ts`                                                               | Profile, saved addresses, own orders                                           |
| `auth`          | `actions.ts`, `login-form.tsx`, `register-form.tsx`                                      | Sign-in, sign-out, registration                                                |
| `reviews`       | `service.ts`                                                                             | Review submission and approved reviews                                         |
| `notifications` | `service.ts`                                                                             | Records simulated notifications                                                |
| `settings`      | `service.ts`                                                                             | Active payment policy, business settings, announcements                        |
| `content`       | `queries.ts`, `markdown.ts`, `format.ts`, `images.ts`, `shop-info.ts`                    | Journal, flower guide, formatting helpers                                      |
| `admin`         | `guard.ts`, `{catalogue,ops,settings}-{actions,queries}.ts`                              | Dashboard server actions (all wrapped in `guarded`) and queries                |

Other folders under `src/features` are empty placeholders.

## Libraries — `src/lib`

| Path                                        | Purpose                                                                                              |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `money/index.ts`                            | `Money` type, `nle`, `addMoney`, `percentOfCeil`, `percentOfFloor`, `formatMoney`, `parseMoneyInput` |
| `payments/{types,index,mock,monime}.ts`     | Provider interface, factory, adapters                                                                |
| `auth/{session,permissions,credentials}.ts` | Session cookie, role permissions, credential verification                                            |
| `security/{tokens,rate-limit}.ts`           | Access tokens, password hashing, masking, rate limiter                                               |
| `uploads/index.ts`                          | Private image storage and serving                                                                    |
| `utils/cn.ts`                               | Class name helper                                                                                    |

## Dependency direction

```text
app (pages, actions, route handlers)
  └─ features/*/actions, queries
       └─ features/*/services        ── db, lib/payments, lib/uploads
            └─ features/*/domain     ── lib/money only (no React, no database)
```

Domain modules must not import from services, the database or React. Server-only modules import
`server-only` so they cannot be bundled for the browser.
