# Order lifecycle

Order status and payment status are two separate things. Order status moves through an explicit
state machine; payment status is **derived** from the ledger and is never set by hand.

| Concern               | Code                                                                                               |
| --------------------- | -------------------------------------------------------------------------------------------------- |
| State machine (pure)  | [`src/features/orders/domain/state-machine.ts`](../../src/features/orders/domain/state-machine.ts) |
| Applying a transition | `applyTransition`, `transitionOrder` in `src/features/orders/services/transitions.ts`              |
| Payment attempts      | `src/features/payments/domain/process-event.ts`, `src/features/payments/services/payments.ts`      |

## Order status

```mermaid
stateDiagram-v2
  [*] --> AWAITING_PAYMENT: order placed
  DRAFT --> AWAITING_PAYMENT: system / customer
  AWAITING_PAYMENT --> AWAITING_CONFIRMATION: system [deposit met]
  AWAITING_PAYMENT --> EXPIRED: system
  AWAITING_PAYMENT --> CANCELLED: customer / staff / system
  AWAITING_CONFIRMATION --> CONFIRMED: staff [deposit met]
  AWAITING_CONFIRMATION --> DECLINED: staff
  AWAITING_CONFIRMATION --> CANCELLED: staff
  CONFIRMED --> PREPARING: staff [deposit met]
  CONFIRMED --> CANCELLED: staff
  PREPARING --> READY_FOR_PICKUP: staff, collection [deposit met]
  PREPARING --> READY_FOR_DISPATCH: staff, delivery [deposit met]
  PREPARING --> CANCELLED: staff
  READY_FOR_PICKUP --> COLLECTED: staff, collection [balance settled]
  READY_FOR_PICKUP --> CANCELLED: staff
  READY_FOR_DISPATCH --> OUT_FOR_DELIVERY: staff, delivery [dispatch allowed]
  READY_FOR_DISPATCH --> CANCELLED: staff
  OUT_FOR_DELIVERY --> DELIVERED: staff, delivery [balance settled]
  DELIVERED --> COMPLETED: staff / system
  COLLECTED --> COMPLETED: staff / system
  EXPIRED --> AWAITING_CONFIRMATION: staff [deposit met]
  COMPLETED --> [*]
  DECLINED --> [*]
  CANCELLED --> [*]
```

`DRAFT` exists in the state machine but no code creates a draft order: orders are inserted
directly as `AWAITING_PAYMENT`.

### Guards

`netPaid` = `amount_paid − amount_refunded`.

| Guard            | Condition                                                                        | Message when blocked                                                 |
| ---------------- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| deposit met      | `netPaid ≥ minimumDue`                                                           | "The required initial payment has not been received for this order." |
| balance settled  | `netPaid ≥ total`                                                                | "The outstanding balance must be settled first."                     |
| dispatch allowed | snapshot `balanceRequiredBeforeDispatch` on → balance settled; off → deposit met | as above                                                             |

A transition is also refused when the target is not reachable from the current status, when the
actor type is not allowed, or when the step belongs to the other fulfilment type.

### Actors

| Actor      | Who                                                                                                       |
| ---------- | --------------------------------------------------------------------------------------------------------- |
| `system`   | Payment processing (`AWAITING_PAYMENT → AWAITING_CONFIRMATION`) and expiry                                |
| `staff`    | A signed-in owner, admin or staff member through a dashboard action                                       |
| `customer` | Allowed by the state machine to cancel an unpaid order; **no customer-facing action currently does this** |

Likewise the `system` actor is allowed to complete delivered or collected orders, but nothing
does so automatically — staff complete orders.

### Invariants

| Invariant                                                        | Enforced by                                              |
| ---------------------------------------------------------------- | -------------------------------------------------------- |
| No `AWAITING_CONFIRMATION` before a verified deposit             | Only `system` may make the move, guarded by deposit met  |
| No `CONFIRMED` below the minimum                                 | Guard                                                    |
| No `PREPARING` before `CONFIRMED`                                | No such transition exists                                |
| No dispatch with a balance where settlement is required          | `dispatch allowed` guard reading the order's snapshot    |
| No hand-over (collected or delivered) with a balance outstanding | `balance settled` guard                                  |
| Customers cannot change statuses                                 | Staff transitions require a staff session and permission |
| Cancelling or declining needs a reason from staff                | `transitionOrder`                                        |

Guards run inside a transaction on the locked order row. Disabled buttons in the dashboard are a
convenience (`availableTransitions`), not the enforcement.

### Side effects of a transition

| Transition to                                                                             | Effect                                                                                                  |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `AWAITING_CONFIRMATION` (from payment)                                                    | Reserved stock becomes committed                                                                        |
| `AWAITING_CONFIRMATION` (from `EXPIRED`)                                                  | Review flag cleared; if the stock hold was released, a note asks staff to check stock by hand           |
| `CANCELLED`, `DECLINED`, `EXPIRED`                                                        | Stock released; open payment attempts closed                                                            |
| `CANCELLED`, `DECLINED` with money received                                               | A refund request for the net amount paid is opened for review (payment status becomes `REFUND_PENDING`) |
| `COLLECTED`, `DELIVERED`                                                                  | Committed stock leaves on-hand; inventory movement recorded                                             |
| Any                                                                                       | History entry (customer-visible), payment status recomputed; staff changes also write an audit entry    |
| `CONFIRMED`, `READY_FOR_PICKUP`, `OUT_FOR_DELIVERY`, `COMPLETED`, `CANCELLED`, `DECLINED` | A notification is **recorded** (simulated, not sent)                                                    |

### Expiry

A new order has `payment_expires_at` = creation time + the policy's payment expiry (24 hours for
an accepted quotation). After that time `startPayment` refuses new payments.
`expireOverdueOrders` moves overdue unpaid orders to `EXPIRED` and releases their stock. There is
no scheduler: `sweepExpiredOrders` calls it at most once a minute whenever someone views
availability, places an order, starts a payment or opens the dashboard (and the demo control panel
can run it on demand). An order that expires holding a part payment below the minimum is flagged
for the shop to reinstate or refund, and the customer is told the money is safe. A verified
payment that arrives for an expired order is credited and flagged; staff may reinstate the order.

## Payment status (aggregate, derived)

`derivePaymentStatus` is evaluated top to bottom; the first match wins.

```mermaid
flowchart TD
  A{Open refund request?} -- yes --> RP[REFUND_PENDING]
  A -- no --> B{Refunded > 0?}
  B -- yes --> C{Refunded ≥ gross paid?}
  C -- yes --> R[REFUNDED]
  C -- no --> PR[PARTIALLY_REFUNDED]
  B -- no --> D{Gross paid ≥ total?}
  D -- yes --> FP[FULLY_PAID]
  D -- no --> E{Gross paid > 0 and ≥ minimum due?}
  E -- yes --> DP[DEPOSIT_PAID]
  E -- no --> F{Gross paid > 0?}
  F -- yes --> PP[PARTIALLY_PAID]
  F -- no --> G{Open payment attempt?}
  G -- yes --> P[PENDING]
  G -- no --> U[UNPAID]
```

Because the status is recomputed from totals, it has no transition table of its own. The paths it
takes in practice:

```mermaid
stateDiagram-v2
  [*] --> UNPAID: order placed
  UNPAID --> PENDING: payment attempt created
  PENDING --> UNPAID: attempt failed, cancelled, expired or superseded
  PENDING --> PARTIALLY_PAID: verified payment below the minimum
  PENDING --> DEPOSIT_PAID: verified payment ≥ minimum, below total
  PENDING --> FULLY_PAID: verified payment ≥ total
  UNPAID --> DEPOSIT_PAID: offline payment ≥ minimum
  UNPAID --> FULLY_PAID: offline payment of the total
  PARTIALLY_PAID --> DEPOSIT_PAID: further verified payment
  PARTIALLY_PAID --> FULLY_PAID: further verified payment
  DEPOSIT_PAID --> FULLY_PAID: balance paid
  PARTIALLY_PAID --> REFUND_PENDING: refund requested
  DEPOSIT_PAID --> REFUND_PENDING: refund requested
  FULLY_PAID --> REFUND_PENDING: refund requested
  REFUND_PENDING --> PARTIALLY_REFUNDED: refund completed (part)
  REFUND_PENDING --> REFUNDED: refund completed (all)
  REFUND_PENDING --> DEPOSIT_PAID: refund rejected
  REFUND_PENDING --> FULLY_PAID: refund rejected
  REFUND_PENDING --> PARTIALLY_PAID: refund rejected
```

Consequences worth knowing:

- While a balance payment is in progress on an order with a deposit, the status stays
  `DEPOSIT_PAID` (money received is checked before pending attempts).
- A failed balance payment changes nothing about the deposit: the ledger is untouched.
- After any completed refund the status is `PARTIALLY_REFUNDED` or `REFUNDED`, whatever was paid.

## Payment attempts

One row in `payment_attempts` per try. Statuses and the moves the code makes:

```mermaid
stateDiagram-v2
  [*] --> CREATED: startPayment
  CREATED --> PENDING: provider session created / pending event
  CREATED --> FAILED: provider could not be reached / failed event
  CREATED --> CANCELLED: cancelled event / superseded / order cancelled or declined
  CREATED --> EXPIRED: expired event / order expired
  CREATED --> SUCCEEDED: verified success
  PENDING --> SUCCEEDED: verified success
  PENDING --> FAILED: failed event
  PENDING --> CANCELLED: cancelled event / superseded / order cancelled or declined
  PENDING --> EXPIRED: expired event / order expired
  FAILED --> SUCCEEDED: late verified success (flagged)
  CANCELLED --> SUCCEEDED: late verified success (flagged)
  EXPIRED --> SUCCEEDED: late verified success (flagged)
  SUCCEEDED --> [*]
```

`SUCCEEDED` is final: later failure, cancellation or expiry events are ignored and a second
success is not credited again. Only one attempt per order is open at a time.

## Customer tracking stages

`trackingStages` maps the status to a short timeline:

| Collection                                                                             | Delivery                                                                                                |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Payment received → Order confirmed → Being arranged → Ready for collection → Collected | Payment received → Order confirmed → Being arranged → Ready for dispatch → Out for delivery → Delivered |

Orders that are awaiting payment, expired, cancelled or declined show no current stage; the
tracking page explains the situation from the history entries.
