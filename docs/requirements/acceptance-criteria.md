# Acceptance criteria

Criteria for the main journeys, written so they can be checked by hand or automated. They
describe the behaviour the code is intended to have. **This document records no results**: see
[testing strategy](../testing/testing-strategy.md) for where results belong and
[progress](../development/progress.md) for what has been checked so far.

All criteria apply in demo mode with freshly reset data unless stated.

## AC-1 Catalogue and product

- Given the shop page, when a filter or search term is applied, then only matching published,
  available products are listed.
- Given a product page, when a size, wrap or extra is selected, then the displayed price changes
  to match.
- Given a card extra is selected, when a message is typed, then the card preview shows it and the
  message is limited to 220 characters.
- Given a draft, archived or unavailable product, then it cannot be added to the bag and an
  existing bag line for it blocks checkout with a message.

## AC-2 Bag and quote

- Given items in the bag, when the page is reloaded, then the bag is still there.
- Given a valid promotion code that meets its minimum spend, then the discount is shown and the
  total reduced; given an invalid, expired or exhausted code, then a clear message is shown and no
  discount is applied.
- Given a price was changed in the dashboard after an item was added, when the customer tries to
  place the order, then the order is not placed and the new price is shown first.

## AC-3 Checkout

- Given no account, then the customer can complete checkout as a guest.
- Given delivery, then a delivery area, address and recipient phone number are required.
- Given a date and time, then only bookable slots can be chosen; a slot that has become
  unavailable is rejected on submission.
- Given the terms box is not ticked, then the order is not placed.
- Given a successful submission, then an order with status Awaiting payment exists, its stock is
  reserved, and the customer is taken to the payment choice.

## AC-4 Initial payment (specification §20.3)

With the demo policy, a non-same-day delivery order of Pure Affection Classic (NLe 550),
chocolates (NLe 150), a free card and a NLe 50 delivery fee:

- the order total is NLe 750 and the minimum initial payment is NLe 400;
- "Pay in full" offers NLe 750 with nothing remaining;
- the deposit option offers NLe 400 with NLe 350 remaining;
- NLe 500 is accepted, leaving NLe 250;
- NLe 399 is rejected with a message stating the NLe 400 minimum;
- an amount above NLe 750 is rejected.

Also:

- Given a same-day order, then the full amount is required.
- Given a custom bouquet line, then 70% applies to that line.
- Given the amount is altered in the browser, then the server still enforces the minimum.

## AC-5 Payment outcomes

- Given a successful simulated payment of at least the minimum, then the order becomes Awaiting
  confirmation, the payment status is Deposit paid or Paid in full, and reserved stock becomes
  committed.
- Given a failed or cancelled payment, then the order stays Awaiting payment, nothing is credited
  and the customer can try again.
- Given the same success event is delivered twice, then it is credited once.
- Given an underpayment, then the amount received is credited and the order is flagged for
  review; if the minimum is still not met the order does not advance.
- Given the customer returns from the payment page without a verified payment, then no payment is
  shown as received.
- Given a deposit has been paid and a later balance payment fails, then the deposit is unchanged.

## AC-6 Order lifecycle

- Given an order awaiting confirmation, when staff confirm it, then it becomes Confirmed; when
  they decline it without a reason, then the change is refused.
- Given a confirmed order, then it can move to Preparing and then to Ready for pickup (collection)
  or Ready for dispatch (delivery), not the other fulfilment's step.
- Given a collection order with a balance outstanding, when staff try to mark it Collected, then
  it is refused with a message about the balance.
- Given a delivery order with a balance outstanding and the demo policy, when staff try to mark it
  Out for delivery, then it is refused.
- Given a paid order is cancelled or declined, then a refund request for the amount paid is
  created and the stock is released.
- Given any attempt to skip a step (for example Awaiting confirmation to Preparing), then it is
  refused on the server.

## AC-7 The MF-1024 scenario

After a reset, order MF-1024 is: customer K. Sesay, recipient Mariama, Pure Affection Classic with
chocolates and a free card, collection at 3:00 PM today, total NLe 700, NLe 350 paid, NLe 350
outstanding, status Preparing, payment status Deposit paid — and it reads the same on the orders
list, the order page, the payments page and the customer tracking page.

## AC-8 Payment policy

- Given the owner changes the default deposit to another valid percentage, then a new policy
  version is created and new orders use it.
- Given an existing order, then its minimum due and its policy snapshot are unchanged.
- Given 0 or a value above 100, then the change is rejected.
- Given an admin or staff account, then the policy cannot be saved.

## AC-9 Tracking and access

- Given a valid private tracking link, then the order is shown without signing in.
- Given only an order reference (for example MF-1024), then no order is shown and the message
  explains that the private link is needed.
- Given a signed-in customer, then only their own orders are listed and another customer's order
  cannot be opened.
- Given a completed order, then one review can be submitted and it does not appear publicly until
  approved.

## AC-10 Dashboard access

- Given no session, then every `/admin` page other than the sign-in page redirects to sign-in.
- Given a customer session, then `/admin` is not accessible.
- Given the staff role, then catalogue, settings, refunds, reports, promotions, reviews, journal
  and audit pages and their actions are refused.
- Given any role, then a dashboard action without the required permission returns a refusal and
  changes nothing.

## AC-11 Inventory

- Given the last units of an item are reserved by one order, then a second order needing them is
  refused at checkout.
- Given an unpaid order expires or an order is cancelled, then its stock becomes available again.
- Given an order is collected or delivered, then on-hand stock decreases.

## AC-12 Custom requests

- Given a request with a JPEG, PNG or WebP under 5 MB, then it is accepted; other files are
  refused with a message.
- Given staff send a quotation, when the customer accepts on their private page, then an order
  awaiting payment is created at the custom-bouquet rate.
- Given the customer declines, then no order is created.
- Given the reference photograph, then only staff with the requests permission can open it.

## AC-13 Demo safeguards

- Given demo mode, then every storefront page shows the demo indicator and pages are not
  indexable.
- Given live mode, then `/admin/demo` and `/checkout/mock/…` return not found and the simulated
  provider cannot be used.
- Given `pnpm demo:reset` with `APP_MODE=live` or a `DATABASE_URL` set, then it refuses to run.

## AC-14 Quality gates

`pnpm check` and `pnpm build` complete without errors; the Playwright and axe suites complete
without failures; pages are usable from 320px to 1920px. Results are recorded in
[testing strategy](../testing/testing-strategy.md#results-to-be-filled-from-the-latest-run).
