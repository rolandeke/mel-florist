# Delivery and collection management

Code: [`src/features/scheduling/domain.ts`](../../src/features/scheduling/domain.ts) (pure rules),
`src/features/scheduling/service.ts` (loads context), delivery handling in
`src/features/checkout/quote.ts`. Screens: `/admin/settings/delivery`, `/admin/deliveries`,
storefront `/delivery-information`.

> The seeded delivery areas, fees, time slots and opening hours are **illustrative**. Every seeded
> zone is marked unverified until the owner confirms coverage and price.

## Fulfilment types

| Type       | Notes                                                                                                  |
| ---------- | ------------------------------------------------------------------------------------------------------ |
| Collection | From the shop, in a one-hour collection slot                                                           |
| Delivery   | To a delivery zone, in a delivery window. Stored `delivery_type`: `scheduled`, `same_day` or `express` |

Orders created from an accepted quotation default to collection with the time "to be agreed with
the shop".

## Configuration

| Item              | Table / setting             | Fields                                                                                               |
| ----------------- | --------------------------- | ---------------------------------------------------------------------------------------------------- |
| Delivery areas    | `delivery_zones`            | name, fee, express fee, same-day allowed, express allowed, verified, active                          |
| Time slots        | `delivery_slots`            | label, start and end (minutes after midnight), kind (delivery / collection / both), capacity, active |
| Opening hours     | `business_hours`            | per weekday: open, opens, closes                                                                     |
| Blocked dates     | `blackout_dates`            | date, reason, scope (`all` or `delivery` only)                                                       |
| Ordering times    | `settings.scheduling`       | same-day cut-off (default 14:00), maximum days ahead (default 60)                                    |
| Temporary closure | `settings.business.closure` | started and ended from the settings screen                                                           |

All are edited at `/admin/settings/delivery` and `/admin/settings/business` with the
`settings.manage` permission (owner, admin).

## Availability rules

For a date and fulfilment type, `dayAvailability` returns the slots and whether each can be
booked. A day is closed when:

- it is in the past or beyond the maximum days ahead;
- the shop is closed that weekday;
- it is a blocked date (delivery-only blocks do not affect collection).

For today additionally:

- after the same-day cut-off nothing can be booked;
- same-day delivery is refused for zones that do not offer it;
- a slot needs enough preparation time: `now + lead hours` must be no later than the slot start
  (collection) or one hour before the slot ends (delivery).

A slot is also unavailable when it falls outside opening hours or when the number of open orders
already booked in it has reached its capacity. Open orders are those awaiting payment through to
out for delivery.

Lead hours for an order = the largest of its lines: product lead time + variant extra lead time
(product default 3 hours), or 5 hours for a custom bouquet.

`validateSlot` repeats these checks on the server when the order is placed.

## Fees and deposits

- Delivery fee = the zone's fee, or its express fee when express is chosen and offered.
- Collection has no fee.
- With the demo policy the delivery fee is collected in full with the initial payment, and
  same-day orders (fulfilment date = today) require 100%. See
  [payment and deposit policy](payment-and-deposit-policy.md).

## Dispatch rules

| Step                                  | Requirement                                                                                                          |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Preparing → Ready for dispatch        | Deposit met                                                                                                          |
| Ready for dispatch → Out for delivery | Balance settled, when the order's snapshot requires settlement before dispatch (demo default); otherwise deposit met |
| Out for delivery → Delivered          | Balance settled                                                                                                      |
| Ready for pickup → Collected          | Balance settled                                                                                                      |

## Dashboard

`/admin/deliveries` lists paid orders scheduled for today and the next six days, by time. Orders
still awaiting their initial payment are not shown. Status changes are made on the order page.

## Recipient details

Stored on the order as a snapshot: name, phone, address, area (zone name), landmark,
instructions and an optional location pin (free text). Preferences: hide prices, unsigned card,
keep the sender private, contact the purchaser first.

## Limitations

- No rider or courier assignment, routes, proof of delivery or live tracking.
- No map and no coordinates; the directions link searches by address.
- Zones are a flat list of named areas, not geographic boundaries.
- Shop time is computed as UTC, which is correct for Freetown but would need changing for any
  other timezone.
- No delivery notifications are sent (they are recorded as simulated).
