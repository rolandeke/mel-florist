# Coding standards

The binding rules are in `CLAUDE.md`. This document explains how they are applied in the code.
Tooling: TypeScript strict, ESLint (`eslint-config-next`), Prettier with the Tailwind plugin.
`pnpm check` runs lint, type check, format check and unit tests.

## Language and types

- TypeScript strict. No `any` in domain code.
- Named exports. Default exports only where Next.js requires them (pages, layouts, route files,
  config).
- Validate at boundaries with Zod: server actions, route handlers, environment. Inside the
  boundary, trust the types.
- Model closed sets as `as const` arrays plus a derived union type (see `ORDER_STATUSES`).
- Results that can fail for expected reasons are returned as discriminated unions
  (`{ ok: true, … } | { ok: false, message }`); typed error classes (`PaymentError`,
  `OrderError`, `TransitionError`, `PolicyError`, `OutOfStockError`, `UserError`) are thrown inside
  transactions and converted at the action boundary.
- British English in all customer and staff copy.

## Layering

| Layer                               | May                                            | Must not                                                                                                              |
| ----------------------------------- | ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `features/*/domain`, `domain.ts`    | Use `lib/money`, plain types                   | Import React, the database, `server-only` services, or read the clock implicitly where a `now` parameter is available |
| `features/*/services`, `service.ts` | Use the database, domain, `lib/*`              | Import React components                                                                                               |
| `actions.ts`                        | Validate, authorise, call services, revalidate | Contain business rules                                                                                                |
| Components                          | Render, collect input, show estimates          | **Compute prices, deposits or status transitions**                                                                    |

Server-only modules begin with `import "server-only"`.

## Money

- `Money` is an integer number of minor units of SLE. Use `nle(550)` to write amounts.
- Use `addMoney`, `multiplyMoney`, `percentOfCeil` (deposits), `percentOfFloor` (discounts).
  Never use floating-point arithmetic, `toFixed` or `parseFloat` on money.
- Display with `formatMoney`; parse customer input with `parseMoneyInput`.
- Percentages are whole numbers.

## Database

- Drizzle only; no string-built SQL with user input.
- Anything that changes an order, payment, refund or stock runs in a transaction and locks the
  order with `lockOrder` first.
- Inside a transaction, use the `tx` handle for **every** query, including reads through helper
  functions. The demo database has a single connection; a query on the shared handle from inside a
  transaction will wait forever.
- Order items, purchaser, recipient and policy are snapshots. Never re-read the catalogue or the
  current policy to interpret an existing order.
- The payment ledger (`payment_transactions`) is append-only.
- Schema changes go through `pnpm db:generate` and a committed migration.

## Authorisation

- Every dashboard server action is wrapped in `guarded("<permission>", …)`.
- Every dashboard page calls `requireAdminPage("<permission>")`.
- Customer-facing access to an order goes through `findOrderByToken` or `findAuthorisedOrder`.
  Never look an order up by reference alone for a visitor.
- Demo-only code checks `getEnv().isDemo` on the server and returns 404 or refuses otherwise.

## Payments

- All payment news goes through `handleProviderEvent`. Do not credit money anywhere else except
  `recordOfflinePayment`.
- Decisions about an event belong in the pure `decidePaymentEvent`.
- Only behaviour confirmed in [the Monime notes](../integrations/monime.md) may be added to the
  Monime adapter.
- Never log payloads, tokens or customer details.

## React and Next.js

- Server Components by default; add `"use client"` only for interaction.
- Mutations are server actions; webhooks and file responses are route handlers.
- Client state (Zustand) is for the bag, favourites and card text only.
- Read environment through `getEnv()` on the server.

## Styling

- Tailwind v4 utilities bound to semantic tokens from `src/styles/globals.css`
  (`bg-primary`, `text-muted`, `border-border`). No hard-coded hex colours in components.
- Use the primitives in `src/components/ui` before writing new ones.
- 44px minimum touch targets; visible focus; respect `prefers-reduced-motion`.
- Mobile-first: base styles for small screens, then `sm:`, `md:`, `lg:`, `xl:`.
- No emoji as icons; use Lucide.

See the [design system](../design/design-system.md).

## Content honesty

- Do not invent founding dates, awards, staff, statistics, verified prices, delivery coverage,
  coordinates or genuine reviews.
- Flag AI-generated imagery and seeded reviews with `isIllustrative`.
- Simulated behaviour must say so in the interface.

## Testing

- Business logic in domain and service modules needs tests. Thresholds are set in
  `vitest.config.ts`.
- Never disable or skip a failing test to make a check pass.
- See [testing strategy](../testing/testing-strategy.md).

## Git

- Branch `feature/mels-florist-mvp`. Conventional commit messages (`feat:`, `fix:`, `docs:`,
  `chore:`, `test:`).
- No pushes, deployments or destructive git commands without explicit authorisation.
- No secrets in the repository.

## Definition of done

A feature is done when it works end to end in the browser on mobile and desktop, has meaningful
tests where it holds business logic, `pnpm check` and `pnpm build` pass, and
[progress](progress.md) is updated.
