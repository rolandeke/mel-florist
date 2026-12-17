# Test scenarios

The scenarios the product should be tested against, grouped as in specification §34, with the
layer where each belongs. This is a catalogue of **what to test**; it does not say what currently
passes. For how to run the suites and where to record results, see
[testing strategy](testing-strategy.md). Expected behaviour is specified in
[acceptance criteria](../requirements/acceptance-criteria.md).

Layers: **U** unit · **I** integration · **E** end-to-end · **A** accessibility · **M** manual.

## Product and pricing

| #   | Scenario                                                                           | Layer |
| --- | ---------------------------------------------------------------------------------- | ----- |
| P1  | Line total = (price + wrap surcharge) × quantity + extras                          | U     |
| P2  | Extras are not multiplied by bouquet quantity                                      | U     |
| P3  | Percentage promotion rounds down; fixed promotion capped at the subtotal           | U     |
| P4  | Promotion below minimum spend, expired, inactive or fully used is not applied      | U, I  |
| P5  | Discount allocation across lines sums exactly to the discount                      | U     |
| P6  | Invalid quantities and negative amounts are rejected                               | U     |
| P7  | Money formatting and parsing (`NLe 1,200`, `399.50`)                               | U     |
| P8  | Quote ignores browser prices and reports a changed price                           | I     |
| P9  | Unavailable product, variant, wrap, extra or flower blocks checkout with a message | I     |
| P10 | Custom bouquet: fewer than 3 or more than 40 stems is refused                      | I     |
| P11 | Catalogue filters and search return the right products                             | U, E  |

## Deposit calculations

| #   | Scenario                                                                            | Layer   |
| --- | ----------------------------------------------------------------------------------- | ------- |
| D1  | The §20.3 example: total NLe 750, minimum NLe 400, balance NLe 350                  | U       |
| D2  | Paying in full, paying NLe 500, and rejecting NLe 399                               | U, I    |
| D3  | Highest applicable percentage wins (default, category, product, custom, same-day)   | U       |
| D4  | A product percentage below the default does not lower the deposit                   | U       |
| D5  | Line deposits round up to the minor unit                                            | U       |
| D6  | Delivery fee upfront on and off                                                     | U       |
| D7  | Minimum floor applied; never above the order total                                  | U       |
| D8  | 100% makes full payment mandatory and removes the other options                     | U       |
| D9  | Previously received payments reduce what is still required                          | U       |
| D10 | Options offered follow `allowFullPayment` and `allowCustomAmount`                   | U       |
| D11 | Invalid policies are rejected (0%, above 100%, negative floor, expiry out of range) | U       |
| D12 | Changing the policy creates a new version and leaves existing orders unchanged      | U, I, E |
| D13 | Only the owner can save the policy                                                  | I       |

## Payment processing

| #   | Scenario                                                                                         | Layer   |
| --- | ------------------------------------------------------------------------------------------------ | ------- |
| Y1  | Starting a payment validates the amount against the order's snapshot                             | I       |
| Y2  | A new attempt supersedes an earlier open attempt                                                 | I       |
| Y3  | Payment refused on a closed order or after the payment window                                    | I       |
| Y4  | Verified success ≥ minimum: credited, order advances, stock committed                            | I, E    |
| Y5  | Same event delivered twice is credited once                                                      | U, I, E |
| Y6  | Second success for a succeeded attempt is not credited                                           | U, I    |
| Y7  | Failure, cancellation and expiry never undo a success (out-of-order delivery)                    | U, I    |
| Y8  | Underpayment: credited and flagged; order advances only if the minimum is met                    | U, I, E |
| Y9  | Overpayment and payment above the outstanding balance: credited and flagged                      | U, I    |
| Y10 | Wrong currency or missing amount: not credited, flagged                                          | U, I    |
| Y11 | Success for an expired, cancelled or declined order: credited, flagged, no auto-advance          | U, I    |
| Y12 | Event with no matching attempt is stored as rejected                                             | U, I    |
| Y13 | Failed balance payment leaves the deposit untouched                                              | I, E    |
| Y14 | Provider unreachable when creating a checkout: attempt marked failed, safe message               | I       |
| Y15 | Return URL alone never marks anything paid                                                       | I, E    |
| Y16 | Offline payment: permission, reason, amount limit, audit entry, offline method                   | I, E    |
| Y17 | Refund request limits; completion updates ledger and totals; rejection restores status           | I       |
| Y18 | Monime signature: valid, wrong secret, altered body, stale or future timestamp, malformed header | U       |
| Y19 | Monime adapter request and response mapping against stubbed responses                            | U       |
| Y20 | Simulated provider cannot be used outside demo mode                                              | U, I, E |

## Orders

| #   | Scenario                                                                                                     | Layer   |
| --- | ------------------------------------------------------------------------------------------------------------ | ------- |
| O1  | Every allowed transition succeeds for the right actor and fulfilment type                                    | U       |
| O2  | Every other transition is refused                                                                            | U       |
| O3  | No confirmation below the minimum                                                                            | U, I    |
| O4  | No preparing before confirmation                                                                             | U, I    |
| O5  | Delivery not dispatched with a balance when settlement is required; allowed when the snapshot says otherwise | U, I    |
| O6  | Collection or delivery not completed with a balance outstanding                                              | U, I, E |
| O7  | Decline and cancel need a reason; paid orders open a refund request; stock released                          | I, E    |
| O8  | Expiry of overdue unpaid orders releases stock and is idempotent                                             | I       |
| O9  | Reinstating an expired order after a late payment                                                            | I       |
| O10 | Aggregate payment status derived correctly for each combination                                              | U       |
| O11 | Tracking stages for collection and delivery                                                                  | U       |
| O12 | Order placement: reference, snapshot, items, reservation, token hash                                         | I       |
| O13 | Slot validation: closed day, blocked date, cut-off, lead time, capacity, zone rules                          | U, I    |
| O14 | Two orders competing for the last stock: only one succeeds                                                   | I       |

## Authorisation

| #   | Scenario                                                                     | Layer |
| --- | ---------------------------------------------------------------------------- | ----- |
| A1  | Permission matrix for owner, admin, staff, customer                          | I     |
| A2  | Each dashboard action refuses a role without its permission                  | I     |
| A3  | Dashboard pages redirect without a staff session                             | E     |
| A4  | Session with a bad signature, expired, or for a deactivated user is rejected | I     |
| A5  | Role change takes effect without signing in again                            | I     |
| A6  | Tracking token: valid, malformed, wrong, revoked, expired                    | U, I  |
| A7  | Order reference alone opens nothing                                          | I, E  |
| A8  | A customer cannot open another customer's order                              | I, E  |
| A9  | Private photographs are served only to authorised viewers                    | I     |
| A10 | Demo routes and actions are unavailable in live mode                         | U, I  |
| A11 | Live mode refuses to start without required configuration                    | U     |
| A12 | Sign-in rate limit                                                           | I     |

## End-to-end journeys

| #   | Journey                                                                                       |
| --- | --------------------------------------------------------------------------------------------- |
| J1  | Browse, filter, open a product, personalise, add to bag, bag persists                         |
| J2  | Guest checkout for collection, pay the deposit, see confirmation and tracking                 |
| J3  | Guest checkout for delivery with fee upfront; pay in full                                     |
| J4  | Pay another amount; an amount below the minimum is refused                                    |
| J5  | Failed, then cancelled, then successful payment on one order                                  |
| J6  | Pay the remaining balance from the tracking page                                              |
| J7  | Flower finder to a recommended product                                                        |
| J8  | Bouquet builder to bag and checkout at the custom rate                                        |
| J9  | Custom request, quotation sent by staff, accepted by the customer, payment page               |
| J10 | Owner: confirm → prepare → ready → blocked hand-over → record balance → collected → completed |
| J11 | Owner: MF-1024 reads the same on list, detail, payments and tracking                          |
| J12 | Owner: change the deposit percentage; existing order unchanged, new order uses it             |
| J13 | Owner: edit a product price and see it on the storefront                                      |
| J14 | Owner: decline a paid order and resolve the refund                                            |
| J15 | Staff role: restricted navigation and refused pages                                           |
| J16 | Customer account: register, sign in, see only own orders                                      |
| J17 | Review submitted for a completed order, approved, then visible                                |
| J18 | Demo safeguards: demo marker present; demo control panel outcomes; reset                      |
| J19 | Phone-sized run of J1 and J2                                                                  |

## Accessibility (automated)

Pages to scan with axe: homepage, shop, a product page, bag, checkout, payment choice, demo
payment page, tracking page, flower finder, bouquet builder, custom request, sign-in, dashboard
overview, an order page, payment settings. Open states too: navigation sheet, bag drawer, filter
sheet.

## Manual checks

Automated tools do not cover these.

| #   | Check                                                                                                                                             |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| M1  | Complete a purchase using the keyboard only; focus is always visible and in a sensible order                                                      |
| M2  | Complete a purchase with a screen reader (VoiceOver on iOS, TalkBack on Android)                                                                  |
| M3  | Sheets and dialogs trap focus, close with Escape and return focus to the trigger                                                                  |
| M4  | Form errors are announced and tied to their fields                                                                                                |
| M5  | 200% zoom and 320px width: no clipped text, no horizontal scrolling                                                                               |
| M6  | Reduced-motion setting: no movement, nothing hidden                                                                                               |
| M7  | Touch targets on a real phone, including the bottom tab bar and safe areas                                                                        |
| M8  | Visual pass at 320, 375–390, 768, 1024, 1440 and 1920px for storefront and dashboard                                                              |
| M9  | Real devices: a small Android phone and an iPhone                                                                                                 |
| M10 | No errors in the browser console on the main journeys                                                                                             |
| M11 | No broken links in primary navigation and footer                                                                                                  |
| M12 | Printing an order page                                                                                                                            |
| M13 | Performance: measure the homepage, shop and product page on a mid-range phone profile over a slow connection; record tool, conditions and figures |
| M14 | Copy read-through: British English, no placeholder text, no unverified claims                                                                     |
| M15 | Every illustrative image carries its tag; no reference photograph shows screenshot interface                                                      |

## Not testable yet

| Area                       | Why                                               |
| -------------------------- | ------------------------------------------------- |
| Real Monime payments       | Requires a test token and a public HTTPS webhook  |
| Supabase Postgres and Auth | Never connected                                   |
| Message delivery           | No channel integrated                             |
| Multi-instance behaviour   | Demo database and rate limiter are single-process |
