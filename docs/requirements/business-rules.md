# Business rules

The rules the application enforces today, with where each is enforced. Demo values (prices,
percentages, zones, hours) are illustrative and await the owner's confirmation.

Detailed documents: [payment and deposit policy](payment-and-deposit-policy.md) ·
[order lifecycle](order-lifecycle.md) · [inventory](inventory-management.md) ·
[delivery](delivery-management.md) · [cancellation and refunds](cancellation-and-refund-policy.md).

## Money

| Rule                                                            | Enforced in                         |
| --------------------------------------------------------------- | ----------------------------------- |
| Amounts are integers in minor units of SLE; NLe 550 is `55000`  | `src/lib/money`                     |
| Displayed as `NLe 1,200` (minor units shown only when non-zero) | `formatMoney`                       |
| Deposits round **up**; discounts round **down**                 | `percentOfCeil`, `percentOfFloor`   |
| No floating-point arithmetic in financial code                  | Convention; safe-integer assertions |

## Pricing

| Rule                                                                                                     | Enforced in                       |
| -------------------------------------------------------------------------------------------------------- | --------------------------------- |
| Line total = (variant price + wrap surcharge) × quantity + extras                                        | `priceLine`                       |
| Extras are per line, not multiplied by bouquet quantity                                                  | `priceLine`                       |
| Bouquet quantity 1–10 per line at checkout; up to 20 lines                                               | `src/features/checkout/schema.ts` |
| Custom bouquet price = sum of per-stem prices; 3–40 stems; larger designs go to a custom request         | `quoteCart`                       |
| One promotion code per order; percentage or fixed; minimum spend; date window; usage limit               | `quoteCart`, `evaluatePromotion`  |
| A discount never exceeds the subtotal and is spread across lines so the parts sum exactly                | `allocateDiscount`                |
| Total = subtotal − discount + delivery fee                                                               | `priceOrder`                      |
| The server prices every order from the database; browser prices are ignored                              | `quoteCart`                       |
| If a price changed since the customer saw it, the order is not placed until they have seen the new total | `placeOrder`                      |

## Initial payment

| Rule                                                                                    | Enforced in                       |
| --------------------------------------------------------------------------------------- | --------------------------------- |
| A minimum initial payment is mandatory for every order                                  | `calculateDeposit`, state machine |
| Percentages come from the payment policy in the database, never from the interface      | `getActivePolicy`                 |
| Highest applicable percentage per line; delivery fee upfront when configured            | `calculateDeposit`                |
| The customer may pay the minimum, the full amount, or (if enabled) an amount in between | `validatePaymentAmount`           |
| Each order keeps an immutable snapshot of the policy applied to it                      | `placeOrder`                      |
| Only the owner role can change the payment policy                                       | `settings.payments` permission    |

## Orders

| Rule                                                                                    | Enforced in                  |
| --------------------------------------------------------------------------------------- | ---------------------------- |
| A new order is `AWAITING_PAYMENT` and holds its stock until the payment window closes   | `placeOrder`, `reserveStock` |
| An order reaches the shop's queue only after a verified minimum payment                 | `creditPayment`              |
| The shop must confirm before preparing                                                  | State machine                |
| Nothing is handed over or delivered with a balance outstanding                          | `balanceSettled` guard       |
| Delivery orders are not dispatched with a balance when the snapshot requires settlement | `dispatchAllowed` guard      |
| Declining or cancelling requires a reason, which the customer sees                      | `transitionOrder`            |
| Order references are `MF-<number>`, starting above 1000; custom requests `CR-<number>`  | `nextReference`              |
| Guests can order without an account; customers are matched by phone number              | `upsertCustomer`             |

## Payments

| Rule                                                                                                  | Enforced in                                         |
| ----------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| A browser redirect is never proof of payment                                                          | `/api/payments/return`                              |
| Each provider event is applied at most once                                                           | `payment_events` unique index, `decidePaymentEvent` |
| Amount and currency are verified; wrong currency is not credited                                      | `decidePaymentEvent`                                |
| A verified payment is never discarded; discrepancies are credited and flagged for review              | `decidePaymentEvent`, `handleProviderEvent`         |
| A failed balance payment never changes money already received                                         | Ledger is append-only                               |
| One open payment attempt per order                                                                    | `startPayment`                                      |
| Offline payments need a permission, a reason and an audit entry; never recorded as a provider payment | `recordOfflinePayment`                              |
| Card numbers and mobile-money PINs are never collected by the application                             | Hosted provider page only                           |

## Fulfilment

| Rule                                                                                           | Enforced in                         |
| ---------------------------------------------------------------------------------------------- | ----------------------------------- |
| All dates and times are shop time (Africa/Freetown, UTC+0)                                     | `src/features/scheduling/domain.ts` |
| Orders respect opening hours, blocked dates, lead time, slot capacity and the same-day cut-off | `dayAvailability`, `validateSlot`   |
| Delivery needs an active zone, an address and a recipient phone number                         | `placeOrder`                        |
| Express delivery only where the zone offers it                                                 | `quoteCart`                         |

## Reviews and content

| Rule                                                                                 | Enforced in                  |
| ------------------------------------------------------------------------------------ | ---------------------------- |
| One review per order, only once the order is completed, by someone with access to it | `submitReview`, unique index |
| Reviews are moderated before they appear                                             | `status = pending`           |
| Seeded reviews are flagged illustrative; they are not genuine endorsements           | `reviews.is_illustrative`    |
| AI-generated images are flagged illustrative in data                                 | `is_illustrative` columns    |

## Access

| Rule                                                     | Enforced in                                |
| -------------------------------------------------------- | ------------------------------------------ |
| Every dashboard action checks a permission on the server | `guarded` in `src/features/admin/guard.ts` |
| Customers see only their own orders                      | `findAuthorisedOrder`, `requireCustomer`   |
| An order reference alone opens nothing                   | `trackLookupAction`, `findOrderByToken`    |

See [security requirements](../security/security-requirements.md).
