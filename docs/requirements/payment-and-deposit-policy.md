# Payment and deposit policy

**Core rule:** a customer must make a minimum initial payment before an order can be confirmed.
This document describes the rule exactly as implemented. Specification: §20 of the
[master implementation prompt](master-implementation-prompt.md).

| Concern                 | Code                                                                                           |
| ----------------------- | ---------------------------------------------------------------------------------------------- |
| Algorithm               | [`src/features/deposits/domain/calculate.ts`](../../src/features/deposits/domain/calculate.ts) |
| Types and demo defaults | [`src/features/deposits/domain/types.ts`](../../src/features/deposits/domain/types.ts)         |
| Money helpers           | [`src/lib/money/index.ts`](../../src/lib/money/index.ts)                                       |
| Active policy           | `getActivePolicy` in `src/features/settings/service.ts`                                        |
| Admin form              | `/admin/settings/payments` → `savePolicyAction` in `src/features/admin/settings-actions.ts`    |

## Policy settings

Stored as JSON in `payment_policies.config`, one row per version.

| Setting                         | Demo default | Meaning                                                                                  |
| ------------------------------- | ------------ | ---------------------------------------------------------------------------------------- |
| `defaultDepositPercent`         | 50           | Minimum initial payment, whole percent 1–100. 100 means full payment is mandatory        |
| `customBouquetDepositPercent`   | 70           | Applies to custom lines (bouquet builder, accepted quotations)                           |
| `sameDayDepositPercent`         | 100          | Applies to every line when the fulfilment date is today (shop time)                      |
| `deliveryFeeUpfront`            | true         | Collect the whole delivery fee with the initial payment                                  |
| `allowFullPayment`              | true         | Offer "pay in full"                                                                      |
| `allowCustomAmount`             | true         | Allow an amount between the minimum and the total                                        |
| `minimumDepositAmount`          | 0            | Floor for the initial payment, minor units. 0 = none                                     |
| `paymentExpiryMinutes`          | 30           | Payment window for a new order and lifetime of a payment attempt (5 minutes to 24 hours) |
| `balanceDueHoursBefore`         | 2            | Balance due this many hours before the slot (0 hours to 14 days)                         |
| `balanceReminders`              | true         | Stored; no automatic reminders are sent (see limitations)                                |
| `balanceRequiredBeforeDispatch` | true         | A delivery cannot go out with a balance outstanding                                      |
| `allowBalanceAtPickup`          | true         | Stored and shown; collection orders may settle at the shop                               |
| `refundPolicy`                  | text         | Customer-facing refund wording (demo text, not legally reviewed)                         |

Product-specific and category-specific percentages are stored on the product and category rows
(`deposit_percent`, nullable) and edited in the catalogue screens.

The demo values are assumptions for the demonstration, not confirmed business policy.

## The algorithm

`calculateDeposit(input)` takes the lines (amount **after discount**), the delivery fee, whether
the order is same-day, the policy, and optionally the amount already paid.

1. **Validate the policy** (`validatePolicy`). An invalid policy throws `PolicyError`.
2. **Resolve a percentage per line** (`resolveLinePercent`). Collect every percentage that applies:

   | Order | Rule             | Applies when                               |
   | ----- | ---------------- | ------------------------------------------ |
   | 1     | `same_day`       | the order is for today                     |
   | 2     | `custom_bouquet` | the line is a custom bouquet               |
   | 3     | `product`        | the product has its own percentage (1–100) |
   | 4     | `category`       | the product's category has one (1–100)     |
   | 5     | `default`        | always                                     |

   The **highest** percentage wins. On a tie the earlier rule in this order is recorded. A product
   or category percentage lower than the default therefore never reduces the deposit.

3. **Line deposit** = `percentOfCeil(line amount, percent)` — `ceil(amount × percent / 100)`,
   rounded **up** to the minor unit.
4. **Merchandise deposit** = sum of line deposits.
5. **Delivery due now**:
   - `deliveryFeeUpfront` on → the whole delivery fee;
   - off → the fee is treated as deposit-eligible at the default rate (or, same-day, the higher of
     the same-day and default rates), rounded up.
6. **Minimum due** = merchandise deposit + delivery due now.
7. **Floor**: if the order total is above zero and the minimum due is below
   `minimumDepositAmount`, the minimum due becomes the floor (`floorApplied = true`).
8. **Cap**: the minimum due never exceeds the order total.
9. **Previous payments**: `outstanding = max(0, total − previouslyPaid)` and
   `remainingRequired = min(outstanding, max(0, minimumDue − previouslyPaid))`.
10. **Headline percentage** = the highest percentage applied to any line (used for the label
    "Pay a 50% deposit").

Where a line comes from: in `quoteCart` a line's amount is
`(unit price + wrap surcharge) × quantity + extras − allocated discount`. Extras belong to the
line they were added to and take that line's percentage. Promotion discounts are rounded down and
spread across lines by largest remainder, so line amounts always sum to the discounted subtotal.

All arithmetic is on safe integers in minor units. There is no floating-point money.

## Worked example (specification §20.3)

Policy: demo defaults. Not same-day. Delivery order.

| Item                     | Amount      |
| ------------------------ | ----------- |
| Pure Affection, Classic  | NLe 550     |
| Chocolates               | NLe 150     |
| Greeting card            | NLe 0       |
| **Merchandise subtotal** | **NLe 700** |
| Delivery fee             | NLe 50      |
| **Order total**          | **NLe 750** |

| Step                                          | Result      |
| --------------------------------------------- | ----------- |
| Percentage (only `default` applies)           | 50%         |
| Merchandise deposit = ceil(70,000 × 50 / 100) | NLe 350     |
| Delivery due now (fee upfront)                | NLe 50      |
| **Minimum initial payment**                   | **NLe 400** |
| Outstanding after paying the minimum          | NLe 350     |

| Customer chooses | Result                                                                             |
| ---------------- | ---------------------------------------------------------------------------------- |
| Pay in full      | NLe 750 now, NLe 0 outstanding                                                     |
| Pay NLe 500      | Accepted (custom amounts allowed), NLe 250 outstanding                             |
| Pay NLe 399      | Rejected: "A minimum payment of NLe 400 is required to secure this order."         |
| Pay NLe 751      | Rejected: "The most you can pay is NLe 750, the amount outstanding on this order." |

This example is covered by `tests/unit/deposits.test.ts` ("required example (spec §20.3)").

The seeded demonstration order MF-1024 is the same basket as a **collection** order: total
NLe 700, minimum NLe 350, NLe 350 paid, NLe 350 outstanding.

## Payment options shown to the customer

`buildPaymentOptions` derives the choices from the result and the policy — nothing is hardcoded
in the interface.

| Option             | Shown when                                                                                           |
| ------------------ | ---------------------------------------------------------------------------------------------------- |
| Pay in full        | full payment is mandatory (minimum = outstanding), or `allowFullPayment` is on                       |
| Pay an N% deposit  | the minimum is above zero and below the outstanding amount                                           |
| Pay another amount | `allowCustomAmount` is on, full payment is not mandatory, and the range is wider than one minor unit |

## Server-side validation of the amount

`validatePaymentAmount(amount, { minimum, outstanding, policy })` runs in `startPayment` against
the order's **own snapshot**. The amount sent by the browser is only a request.

| Check                                                        | Code            |
| ------------------------------------------------------------ | --------------- |
| Not a positive safe integer                                  | `invalid`       |
| Nothing outstanding, or amount above outstanding             | `above_total`   |
| Below the minimum                                            | `below_minimum` |
| Full amount but `allowFullPayment` off (and not the minimum) | `not_allowed`   |
| In-between amount but `allowCustomAmount` off                | `not_allowed`   |

Once the minimum has been met, the next payment must be the whole remaining balance
(`paymentWindow` in `src/features/payments/services/payments.ts`). Staff can record a smaller
offline payment.

## Versioning and the immutable snapshot

- Saving the form creates a **new** `payment_policies` row with the next version number, marks it
  active and deactivates the previous one, in one transaction, with an audit entry holding the
  before and after values. Saving without a change is refused. Old versions are never edited.
- Saving requires the `settings.payments` permission, which only the **owner** role has.
- When an order is placed, `placeOrder` stores a `PolicySnapshot` in `orders.policy_snapshot`:
  policy version, the full policy config, the per-line percentages and deposits, delivery due
  now, whether the floor applied, minimum due, total, headline percentage, same-day flag and
  capture time. `orders.minimum_due` and each `order_items.deposit_percent` / `deposit_rule` are
  stored too.
- Everything that happens later reads the snapshot, not the current policy: the amount
  validation in `startPayment`, the dispatch guard (`balanceRequiredBeforeDispatch`) and the
  payment expiry of later attempts.
- Changing the policy therefore affects **new orders only**. Nothing in the application rewrites
  a snapshot.

## What an administrator cannot do

- Set a deposit percentage of 0 or above 100 (rejected by `validatePolicy`; the product column
  also has a database check).
- Confirm, prepare or hand over an order below its minimum — the state machine refuses
  (see [order lifecycle](order-lifecycle.md)).
- Record money without a trace: offline payments need a permission, a reason and write an audit
  entry, and are stored with an `offline_*` method, never as a provider payment.

## Limitations

- `balanceReminders` and `balanceDueHoursBefore` are stored and displayed, but nothing sends
  reminders or acts on the deadline automatically. Staff can record a reminder by hand; it is
  simulated.
- Category `deposit_percent` has no database range check (the calculation ignores values outside
  1–100).
- `minimumDepositAmount` is a single floor for the whole order, not per line.
