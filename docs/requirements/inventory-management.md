# Inventory management

Code: [`src/features/inventory/service.ts`](../../src/features/inventory/service.ts), the
stock checks in `src/features/checkout/quote.ts`, and the inventory actions in
`src/features/admin/catalogue-actions.ts`. Screen: `/admin/inventory`.

## Model

Stock is kept per **inventory item** (`inventory_items`, keyed by `sku`): stems, wraps, ribbon,
cards and gift extras. Products do not hold stock directly.

| Link                          | How it consumes stock                             |
| ----------------------------- | ------------------------------------------------- |
| Product variant               | `recipe`: list of `{ sku, quantity }` per bouquet |
| Bouquet-builder flower colour | `inventorySku`, one per stem                      |
| Wrap option                   | `inventory_sku`, one per bouquet                  |
| Extra                         | `inventory_sku`, one per unit                     |

Ribbon options carry an `inventory_sku` but ribbon is not deducted at checkout.

Each item has three counters and two switches:

| Field       | Meaning                                                   |
| ----------- | --------------------------------------------------------- |
| `on_hand`   | Physically in the shop                                    |
| `reserved`  | Held for orders awaiting payment                          |
| `committed` | Allocated to paid orders not yet handed over              |
| `tracked`   | When off, quantities are not enforced (availability-only) |
| `available` | When off, anything that needs the item cannot be ordered  |

Sellable quantity = `on_hand − reserved − committed`. An item is "low" when that figure is at or
below its `low_stock_threshold`; low items are surfaced on the dashboard.

## Stock movements through an order

```mermaid
flowchart LR
  A[on hand] -- "order placed: reserve" --> B[reserved]
  B -- "minimum payment verified: commit" --> C[committed]
  C -- "collected / delivered: fulfil" --> D[left the shop<br/>on hand and committed both drop]
  B -- "expired / cancelled: release" --> A
  C -- "cancelled / declined: release" --> A
```

| Step    | When                                                    | Function       |
| ------- | ------------------------------------------------------- | -------------- |
| Reserve | Order placed (same transaction as the order)            | `reserveStock` |
| Commit  | Minimum payment verified, order moves to the shop queue | `commitStock`  |
| Fulfil  | Order marked collected or delivered                     | `fulfilStock`  |
| Release | Order expired, cancelled or declined                    | `releaseStock` |

Each hold is a row in `inventory_reservations` with a status of `active`, `committed`,
`released` or `fulfilled`. Fulfilment writes an `inventory_movements` row.

## Overselling protection

1. The quote counts what the whole bag needs per SKU and marks lines that cannot be met.
2. Reservation is one `UPDATE` per SKU that only succeeds if enough sellable stock remains, so two
   simultaneous orders cannot take the same stems. A failure aborts the order with a clear
   message.
3. A database check (`inventory_not_oversold`) is the final backstop.

## Modes

Set on `/admin/inventory` (`setInventoryModeAction`):

| Mode           | Effect                                                                                            |
| -------------- | ------------------------------------------------------------------------------------------------- |
| `tracked`      | Quantities enforced. Items whose counts would already be oversold stay untracked and are reported |
| `availability` | Every item becomes untracked; staff simply switch items on or off                                 |

Individual items can also be switched between tracked and availability-only.

## Staff actions

All require `inventory.manage` (owner, admin, staff) and write an audit entry.

| Action            | Notes                                                                                                |
| ----------------- | ---------------------------------------------------------------------------------------------------- |
| Adjust stock      | Reason `restock` (positive only), `spoilage` (negative only) or `adjustment`; recorded as a movement |
| Edit item         | Name, unit, low-stock threshold, tracked, available                                                  |
| Add item          | New SKU                                                                                              |
| Change stock mode | As above                                                                                             |

## Limitations

- **Unpaid orders are not expired automatically.** Their reserved stock stays held until someone
  runs the expiry (demo control panel only today). See
  [known limitations](../development/known-limitations.md).
- An expired order that is reinstated after a late payment does not re-take stock; a note asks
  staff to check by hand.
- Orders created from an accepted quotation reserve no stock (their contents are free text).
- Reservation, commit and release do not write `inventory_movements` rows; only fulfilment and
  manual adjustments do.
- One location only. No suppliers, purchase orders, batches or expiry dates.
- Seeded stock levels are invented for the demonstration.
