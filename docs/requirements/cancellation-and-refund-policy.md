# Cancellation and refund policy

This document describes **what the software does**. The customer-facing wording at
`/refund-policy` and the `refundPolicy` text in the payment policy are **drafts** that have not
been approved by the business or reviewed by a legal adviser.

Code: `applyTransition` in `src/features/orders/services/transitions.ts`; `requestRefund` and
`resolveRefund` in `src/features/payments/services/payments.ts`. Screens: order page,
`/admin/refunds`.

## Who can cancel, and when

| Order status                                               | Staff can         | Customer can (in the application)       |
| ---------------------------------------------------------- | ----------------- | --------------------------------------- |
| Awaiting payment                                           | Cancel            | Nothing — an unpaid order simply lapses |
| Awaiting confirmation                                      | Decline or cancel | Contact the shop                        |
| Confirmed, Preparing, Ready for pickup, Ready for dispatch | Cancel            | Contact the shop                        |
| Out for delivery, Delivered, Collected, Completed          | Not cancellable   | Contact the shop                        |

- Cancelling requires the `orders.cancel` permission (owner and admin; **not** the staff role).
  Declining uses `orders.update`.
- A reason is mandatory and is shown to the customer on the tracking page.
- There is no self-service cancellation for customers.

## What happens on cancellation or decline

In one transaction:

1. The order moves to `CANCELLED` or `DECLINED`; the reason is stored.
2. Held stock is released.
3. Any open payment attempt is closed.
4. **If money has been received**, a refund request for the full net amount paid is opened
   automatically for review, and the payment status becomes `REFUND_PENDING`. The financial
   history is kept.
5. History, audit entry and a (simulated) notification are recorded.

The software does **not** decide how much should be refunded. The automatic request is for the
whole amount paid; staff may reject it and raise a different amount in line with whatever policy
the business adopts.

## Unpaid orders

An order awaiting payment expires when its payment window closes (30 minutes in the demo policy;
24 hours for an accepted quotation). Expiry releases its stock. Expiry is not yet scheduled — see
[known limitations](../development/known-limitations.md). If a verified payment arrives after
expiry it is credited and the order is flagged for staff to reinstate or refund.

## Refund workflow

```mermaid
stateDiagram-v2
  [*] --> requested: staff request / automatic on cancel or decline
  requested --> completed: staff complete
  requested --> rejected: staff reject
  completed --> [*]
  rejected --> [*]
```

The schema also allows an `approved` status; no code path sets it.

| Step     | Rule                                                                                                                                  |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Request  | `refunds.manage` permission (owner, admin). Reason required. Amount between NLe 0.01 and the net amount paid less other open requests |
| Complete | Amount must not exceed the net amount held. A `refund` row is appended to the ledger and `amount_refunded` increases                  |
| Reject   | Request closed; customer history shows it was not approved                                                                            |
| Always   | Audit entry; customer-visible history; payment status recomputed                                                                      |

How the money actually goes back:

| Mode        | Behaviour                                                                                                                                                                    |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Demo        | The simulated provider "completes" the refund and returns a fake reference. No money exists                                                                                  |
| With Monime | Monime has no refund API (see [Monime](../integrations/monime.md)). The owner refunds in the Monime dashboard, then records the method and reference here; both are required |

## Demo policy text

The seeded `refundPolicy` says, in summary: deposits secure the flowers and the florist's time;
orders cancelled before preparation begins are refunded in full; once preparation has started the
deposit is non-refundable; refunds are reviewed by the shop and returned by the original payment
method where possible. **This is placeholder wording for the demonstration.** The software does
not enforce it.

## Open decisions for the owner

- Refund amounts by stage (before confirmation, after confirmation, during preparation).
- Whether delivery fees are refundable.
- Time limits and the handling of failed deliveries and quality complaints.
- Whether customers may cancel unpaid or unconfirmed orders themselves.
- Legal review of the published policy.
