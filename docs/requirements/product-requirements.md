# Product requirements

A summary of what the product is for and what it must do. The full, authoritative specification
is the [master implementation prompt](master-implementation-prompt.md); this document does not
replace it. For what is actually built, see [MVP scope](mvp-scope.md).

## Purpose

A mobile-first online shop and business dashboard for Mels' Florist Enterprise, Valley View Drive,
IMAT Junction, Freetown, Sierra Leone. It should let someone who knows nothing about flowers
choose a thoughtful, personalised gift, and let the florist run the day's orders from a phone.

## Audiences

| Audience           | Needs                                                                                               |
| ------------------ | --------------------------------------------------------------------------------------------------- |
| Freetown customers | Browse on a phone, order for collection or delivery, pay by locally used methods                    |
| Diaspora customers | Send a gift home from another country and timezone, follow its progress, trust that it arrived      |
| The owner          | See today's orders, know who has paid what, confirm and fulfil, manage catalogue, prices and policy |
| Shop staff         | Prepare and hand over orders, manage stock and custom requests, without access to money settings    |

## Product goals

1. Make choosing easy: occasions, a guided flower finder, clear photographs and prices.
2. Make gifts personal: sizes, wrapping, ribbon, extras, a greeting card, a bouquet builder and
   bespoke requests.
3. Protect the business: no order is confirmed without a verified minimum initial payment.
4. Keep the owner in control: percentages, prices, delivery areas, hours and content are edited in
   the dashboard, not in code.
5. Be honest: illustrative content is labelled; nothing unverified is presented as fact.

## Functional requirements

| Area            | Requirement                                                                                                                           | Spec   |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| Homepage        | Announcement bar, hero, occasions, signature collection, finder and builder features, extras, story, reviews, journal, visit the shop | §12    |
| Catalogue       | Listing with filters, search and sorting; product pages                                                                               | §13–14 |
| Personalisation | Size, wrap, ribbon, extras, greeting card with preview, surprise preferences, live price                                              | §15    |
| Flower finder   | Short guided questions leading to reasoned recommendations                                                                            | §16    |
| Bouquet builder | Design a bouquet stem by stem, or ask for the florist's choice                                                                        | §17    |
| Bag             | Persistent bag with editable lines                                                                                                    | §18    |
| Checkout        | Guest checkout; purchaser and recipient details; collection or delivery; date and time; review                                        | §19    |
| Initial payment | Mandatory, configurable minimum; full payment and custom amount options; immutable per-order snapshot                                 | §20    |
| Payments        | Provider abstraction with a simulated provider and Monime; integrity rules                                                            | §21    |
| Orders          | Explicit state machine; payment status separate                                                                                       | §22    |
| Tracking        | Private tracking without an account; balance payment                                                                                  | §23    |
| Dashboard       | Overview, orders, products, inventory, payments, deliveries, reviews, settings                                                        | §24    |
| Content         | Flower guide and journal                                                                                                              | §25    |
| Communication   | WhatsApp contact; notifications                                                                                                       | §26    |
| Demonstration   | Seed data, MF-1024 scenario, demo control panel, safe reset                                                                           | §36    |

## Non-functional requirements

| Area          | Requirement                                                                                     |
| ------------- | ----------------------------------------------------------------------------------------------- |
| Devices       | Mobile-first; usable from 320px to 1920px                                                       |
| Accessibility | WCAG 2.2 AA; 44px touch targets; reduced-motion respected                                       |
| Money         | Integer minor units of SLE; shown as `NLe 1,200`                                                |
| Security      | Server-side permission checks; private order access; validated input; no secrets in the browser |
| Language      | British English                                                                                 |
| Performance   | Local, optimised images; Server Components by default                                           |
| Operation     | The demonstration runs without paid services                                                    |
| Honesty       | No fabricated business facts; illustrative items flagged                                        |

Whether the accessibility and performance requirements are met has not been measured yet; see
[testing strategy](../testing/testing-strategy.md).

## Constraints

- Payments must use Monime, and only behaviour confirmed in
  [the Monime notes](../integrations/monime.md).
- Live payments stay disabled until explicitly authorised.
- Reference photographs need the owner's approval before any public use; owner watermarks are
  never retouched out.
- Prices, delivery coverage, hours and policies must be confirmed by the owner before launch.

## Out of scope for the MVP

See [MVP scope](mvp-scope.md#not-in-the-mvp) and the [roadmap](future-roadmap.md).
