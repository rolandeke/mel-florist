# System architecture

A single Next.js application (a modular monolith) serves the storefront, the owner dashboard and
two HTTP endpoints for payments. There are no separate services, queues or background workers.

Related: [application structure](application-structure.md) · [data flow](data-flow.md) ·
[database schema](database-schema.md) · [technical decisions](technical-decisions.md).

## Overview

```mermaid
flowchart LR
  subgraph Browser
    SF[Storefront pages]
    AD[Dashboard pages]
    LS[(localStorage / sessionStorage<br/>bag, favourites, card text)]
  end
  subgraph Next["Next.js server (one process)"]
    RSC[Server Components]
    SA[Server Actions]
    RH[Route handlers<br/>/api/payments/return<br/>/api/webhooks/monime]
    FE[features: domain + services]
    PP[Payment provider interface]
  end
  DB[(Postgres<br/>demo: PGlite file<br/>live: DATABASE_URL)]
  FS[(.data/uploads<br/>private images)]
  MOCK[Simulated provider<br/>in-process]
  MON[Monime API<br/>prepared, disabled]

  SF --> RSC
  AD --> RSC
  SF --> SA
  AD --> SA
  SF --- LS
  RSC --> FE
  SA --> FE
  RH --> FE
  FE --> DB
  FE --> FS
  FE --> PP
  PP --> MOCK
  PP -.-> MON
  MON -.webhook.-> RH
```

Dashed lines are code paths that exist but have never been exercised against the real service.

## Components

| Component          | Where                                   | Notes                                                                                                            |
| ------------------ | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Storefront         | `src/app/(storefront)`                  | Server Components by default; client components only for interaction (bag, configurator, finder, builder, forms) |
| Sign-in, register  | `src/app/(auth)`                        | Customer accounts are optional; registration works in demo mode only                                             |
| Dashboard          | `src/app/(dashboard)/admin`             | `(protected)` layout requires a staff session; every page and action checks its own permission                   |
| Route handlers     | `src/app/api`                           | Payment return (never proof of payment) and Monime webhook (404 unless Monime is enabled)                        |
| Domain logic       | `src/features/*/domain`, `domain.ts`    | Pure TypeScript: money, pricing, deposits, order state machine, payment event decisions, scheduling, finder      |
| Services           | `src/features/*/services`, `service.ts` | Use-cases that read and write the database inside transactions                                                   |
| Payment providers  | `src/lib/payments`                      | `PaymentProvider` interface, `MockPaymentProvider`, `MonimePaymentProvider`; server-only                         |
| Database           | `src/db`                                | Drizzle schema, one client for both modes, demo seeds                                                            |
| Private file store | `src/lib/uploads`                       | Local disk under `.data/uploads`; demo only                                                                      |
| Configuration      | `src/config/env.ts`                     | Zod-validated environment; live mode fails closed                                                                |

## Modes

| Concern        | Demo (`APP_MODE=demo`, default)                                   | Live (`APP_MODE=live`)                                                               |
| -------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Database       | PGlite on disk (`PGLITE_DATA_DIR`), auto-migrated and auto-seeded | Postgres via `DATABASE_URL` (postgres-js); migrations run explicitly; never seeded   |
| Payments       | Simulated provider; outcomes chosen on a demo page                | Monime only; the mock provider throws if constructed                                 |
| Authentication | Seeded accounts, scrypt hashes in the database                    | Supabase Auth password grant, linked to `users.auth_user_id` (**unverified**)        |
| Registration   | Enabled                                                           | Disabled (returns a "not open yet" message)                                          |
| Demo controls  | `/admin/demo`, `/checkout/mock/[sessionId]`                       | Return 404                                                                           |
| Indexing       | `noindex`, `robots.txt` disallows everything                      | Indexable, private paths disallowed                                                  |
| Startup check  | Monime may not be selected without `ENABLE_LIVE_PAYMENTS=true`    | Refuses to start if any required variable is missing or `PAYMENT_MODE` is not Monime |

Live mode has not been run against real services. See
[production readiness](../deployment/production-readiness.md).

## Design principles in the code

- **Server is authoritative.** The browser sends identifiers, quantities and choices. Prices,
  stock, schedule, the deposit and every status change are recomputed on the server.
- **Pure domain, thin services.** Rules live in pure functions that can be tested without a
  database or React; services wrap them in transactions with row locks.
- **One payment pipeline.** Simulated outcomes, Monime webhooks and reconciliation all go through
  `handleProviderEvent`, so the demo exercises the same logic as a live provider would.
- **Money is an integer.** Minor units of SLE everywhere; percentages use integer arithmetic with
  an explicit rounding direction.
- **History is kept.** Order items are snapshots, the payment ledger is append-only, every provider
  event is stored, and staff actions write audit entries.

## What is not there

No background scheduler (unpaid orders are only expired from the demo control panel), no message
delivery (notifications are recorded, not sent), no shared cache or rate-limit store, no object
storage, no monitoring. See [known limitations](../development/known-limitations.md).
