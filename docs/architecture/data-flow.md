# Data flow

The main request flows, as implemented. File references are the place to read the detail.

Related: [payment and deposit policy](../requirements/payment-and-deposit-policy.md) ·
[order lifecycle](../requirements/order-lifecycle.md).

## 1. Quote (bag and checkout pages)

`quoteAction` → `quoteCart` in `src/features/checkout/quote.ts`.

1. The browser sends line identifiers, quantities, wrap, ribbon, extras, stems, promotion code,
   fulfilment, zone, express flag and date. It may also send `seenUnitPrice` per line.
2. Input is parsed with `quoteInputSchema` (Zod).
3. Products, variants, images, categories, wraps, ribbons, extras, flowers, inventory, zones and
   the active payment policy are read from the database.
4. Each line is rebuilt from database rows. Problems that block checkout (unavailable product,
   out of stock, withdrawn option) become `issues`; a changed price becomes a `notice`.
5. `priceOrder` computes line totals, the promotion discount (rounded down) and allocates it
   across lines.
6. `calculateDeposit` computes the minimum initial payment; `buildPaymentOptions` produces the
   choices to show.
7. The quote is returned. Nothing is written.

The figures the customer sees are estimates until an order is placed; they are recomputed then.

## 2. Place order

`placeOrderAction` → `placeOrder` in `src/features/checkout/place-order.ts`. One transaction.

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as placeOrderAction
  participant P as placeOrder (transaction)
  participant DB as Database
  B->>A: checkout form (CheckoutInput)
  A->>P: input + customer user id (if signed in)
  P->>P: checkoutSchema.safeParse, delivery field checks
  P->>DB: quoteCart(tx) — re-read catalogue, stock, policy
  alt quote invalid or a price changed
    P-->>B: message + fresh quote (nothing written)
  end
  P->>DB: loadSchedulingContext + validateSlot
  P->>DB: nextReference (MF-…), upsertCustomer
  P->>DB: insert order (AWAITING_PAYMENT, UNPAID, policy snapshot, token hash)
  P->>DB: insert order_items (snapshots)
  P->>DB: reserveStock (guarded UPDATE per SKU, expires with payment window)
  P->>DB: promotion used_count + 1, history entry, simulated notification
  P-->>A: order id, reference, raw token
  A->>B: set httpOnly cookie with the token, return reference
```

Notes:

- The raw access token is returned once, stored in an httpOnly cookie on the ordering device, and
  only its SHA-256 hash is kept in the database.
- `payment_expires_at` = now + `paymentExpiryMinutes` from the policy. `balance_due_at` = slot
  start − `balanceDueHoursBefore`.
- If stock cannot be reserved, `OutOfStockError` rolls the whole transaction back.

## 3. Start payment

`startPaymentAction` → `startPayment` in `src/features/payments/services/payments.ts`.

1. The order is resolved either by private token (`findOrderByToken`) or by reference for an
   authorised visitor (`findAuthorisedOrder`: device cookie, owning customer, or staff).
2. Transaction, order row locked:
   - refuse if the order is cancelled, declined, expired or completed, or its payment window has
     closed;
   - `paymentWindow` works out what may be paid: before the minimum is met, between the remaining
     minimum and the outstanding total; afterwards, the whole remaining balance in one payment;
   - `validatePaymentAmount` checks the requested amount against the **order's own policy
     snapshot**;
   - any earlier `CREATED`/`PENDING` attempt for the order is marked `CANCELLED` (superseded);
   - a new `payment_attempts` row is inserted (`PA-<order number>-<n>`, UUID idempotency key).
3. Outside the transaction, `provider.createCheckout` is called. On success the attempt becomes
   `PENDING` with the provider session id and checkout URL; on failure it becomes `FAILED` and a
   generic message is shown.
4. The browser is redirected to the provider page (demo: `/checkout/mock/[sessionId]`).

## 4. Provider event → state change

Every source of payment news goes through `handleProviderEvent`:

| Source                   | Entry point                                                                |
| ------------------------ | -------------------------------------------------------------------------- |
| Simulated outcome (demo) | `mockCheckoutAction` / `demoSimulatePaymentAction` → `simulateMockOutcome` |
| Monime webhook           | `POST /api/webhooks/monime` → `provider.parseWebhook`                      |
| Reconciliation on return | `/api/payments/return` → `reconcileAttempt` (Monime attempts only)         |

```mermaid
sequenceDiagram
  participant S as Event source
  participant H as handleProviderEvent (transaction)
  participant D as decidePaymentEvent (pure)
  participant DB as Database
  S->>H: ProviderEvent (provider, eventId, type, sessionId, amount, currency)
  H->>DB: lock attempt by (provider, session id), lock order
  H->>DB: has (provider, eventId) been stored?
  H->>D: event + attempt + order + alreadyProcessed
  D-->>H: outcome, attempt status, recordPayment?, flag?, allowAutoAdvance
  alt already processed
    H-->>S: duplicate (nothing written)
  end
  H->>DB: insert payment_events (always, including rejected)
  opt attempt status changes
    H->>DB: update payment_attempts
  end
  opt flag
    H->>DB: orders.flagged_for_review + review_note + history
  end
  alt recordPayment
    H->>DB: insert payment_transactions (ledger), orders.amount_paid += amount
    H->>DB: history + simulated notification
    opt order AWAITING_PAYMENT and net paid ≥ minimum and auto-advance allowed
      H->>DB: commitStock, transition → AWAITING_CONFIRMATION
    end
  else no money
    H->>DB: history for failed/cancelled, refreshPaymentStatus
  end
  H-->>S: outcome
```

Decision rules (`src/features/payments/domain/process-event.ts`):

| Situation                                             | Outcome     | Effect                                                         |
| ----------------------------------------------------- | ----------- | -------------------------------------------------------------- |
| Event id already stored                               | `duplicate` | None                                                           |
| No matching attempt                                   | `rejected`  | Event stored only                                              |
| `pending` on a `CREATED` attempt                      | `applied`   | Attempt → `PENDING`                                            |
| `failed` / `cancelled` / `expired` on an open attempt | `applied`   | Attempt closed; money already received is untouched            |
| Any non-success after the attempt succeeded           | `ignored`   | None (out-of-order safe)                                       |
| Second success for a succeeded attempt                | `duplicate` | Not credited again                                             |
| Success without a valid amount, or wrong currency     | `flagged`   | **Not credited**; order flagged for review                     |
| Success, amount matches                               | `applied`   | Credited; order may advance                                    |
| Success, under- or overpayment, or above outstanding  | `flagged`   | Credited **and** flagged                                       |
| Success after the attempt was closed                  | `flagged`   | Credited and flagged                                           |
| Success for an expired, cancelled or declined order   | `flagged`   | Credited and flagged; order does **not** advance automatically |

## 5. Return from the provider

`/api/payments/return?attempt=<reference>` never trusts the URL. It calls `reconcileAttempt`
(which asks Monime for the session state; a no-op for simulated attempts), reads the attempt
status from the database and redirects to `/order-confirmation/<reference>?payment=<status>`. The
`payment` query value only selects which message to show.

## 6. Staff transitions

`transitionOrderAction` (`src/features/admin/ops-actions.ts`) → `guarded(permission)` →
`transitionOrder` → `applyTransition` (`src/features/orders/services/transitions.ts`):

1. Permission check: `orders.cancel` for cancellation, otherwise `orders.update`.
2. Transaction with the order row locked.
3. `assertTransition` runs the state-machine guards against the locked row and the order's policy
   snapshot.
4. Side effects in the same transaction: stock release (cancel, decline, expire) or fulfilment
   (collected, delivered); open attempts closed; a refund request opened automatically when a paid
   order is cancelled or declined; history, audit entry, simulated notification; payment status
   recomputed.

## 7. Offline payments and refunds

- `recordOfflinePayment` — requires `payments.record_offline`, a reason, an amount no greater than
  the outstanding balance; credits the ledger with an `offline_*` method and writes an audit entry.
- `requestRefund` / `resolveRefund` — require `refunds.manage`. Completing a refund appends a
  `refund` ledger row and increases `orders.amount_refunded`. In demo the transfer is simulated;
  with Monime the refund is made in the Monime dashboard and its reference recorded here.

## 8. Custom request → quotation → order

`submitCustomRequestAction` stores the request (and an optional private reference image) and
returns a private link. Staff send a quotation (`sendQuotationAction`). The customer accepts or
declines on `/custom-order/[token]`; accepting creates an order in `AWAITING_PAYMENT` with the
custom-bouquet deposit rate and a 24-hour payment window (`respondToQuotation`), after which
flows 3–6 apply.

## Client-side state

| Store             | Storage          | Contents                                          |
| ----------------- | ---------------- | ------------------------------------------------- |
| `mels-bag`        | `localStorage`   | Bag lines (identifiers and choices, no card text) |
| `mels-cards`      | `sessionStorage` | Greeting-card text per line                       |
| `mels-favourites` | `localStorage`   | Favourite product identifiers                     |

None of this is trusted by the server.
