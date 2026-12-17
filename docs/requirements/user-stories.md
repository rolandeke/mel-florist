# User stories

Stories the demonstration MVP addresses, with the route where each can be seen. "Addressed" means
the feature exists in demo mode; see [acceptance criteria](acceptance-criteria.md) for what each
must do. Stories that are not addressed are listed at the end.

## Customer — choosing

| #   | Story                                                                                            | Where                  |
| --- | ------------------------------------------------------------------------------------------------ | ---------------------- |
| C1  | As a visitor I want to browse bouquets by occasion so that I can find something suitable quickly | `/occasions`, `/shop`  |
| C2  | As a visitor I want to filter and search so that I can narrow by price, colour, flower or style  | `/shop`                |
| C3  | As someone unsure what to send I want to answer a few questions and get suggestions with reasons | `/help-me-choose`      |
| C4  | As a visitor I want to learn what flowers mean so that my gift says the right thing              | `/flowers`, `/journal` |
| C5  | As a visitor I want to save bouquets I like                                                      | `/favourites`          |

## Customer — personalising

| #   | Story                                                                                    | Where           |
| --- | ---------------------------------------------------------------------------------------- | --------------- |
| C6  | As a customer I want to choose a size, wrapping and ribbon and see the price update      | `/shop/[slug]`  |
| C7  | As a customer I want to add chocolates or other extras                                   | `/shop/[slug]`  |
| C8  | As a customer I want to write a card message and see how it will look                    | `/shop/[slug]`  |
| C9  | As a customer I want to design my own bouquet stem by stem                               | `/create`       |
| C10 | As a customer I want to describe what I have in mind, attach a photo and get a quotation | `/custom-order` |
| C11 | As a gift-giver I want to hide prices or keep my name private                            | `/checkout`     |

## Customer — ordering and paying

| #   | Story                                                                                                 | Where                            |
| --- | ----------------------------------------------------------------------------------------------------- | -------------------------------- |
| C12 | As a customer I want to check out without creating an account                                         | `/checkout`                      |
| C13 | As a customer abroad I want to enter an international phone number and a recipient in Freetown        | `/checkout`                      |
| C14 | As a customer I want to choose collection or delivery and a date and time that are actually available | `/checkout`                      |
| C15 | As a customer I want to see clearly what I must pay now and what will remain                          | `/checkout`, `/checkout/payment` |
| C16 | As a customer I want to pay the deposit, the full amount, or another amount above the minimum         | `/checkout/payment`              |
| C17 | As a customer I want to pay the remaining balance later from a link                                   | `/pay-balance/[token]`           |
| C18 | As a customer I want a promotion code applied correctly                                               | `/cart`, `/checkout`             |

## Customer — after ordering

| #   | Story                                                                           | Where                                  |
| --- | ------------------------------------------------------------------------------- | -------------------------------------- |
| C19 | As a customer I want to follow my order with a private link, without signing in | `/track-order/[token]`                 |
| C20 | As a customer I want to see a photograph of the finished bouquet                | tracking and confirmation pages        |
| C21 | As a customer I want to leave a review once my order is complete                | `/track-order/[token]`                 |
| C22 | As a returning customer I want an account with my orders and saved addresses    | `/account/**`                          |
| C23 | As a customer I want to reach the shop on WhatsApp                              | header, footer, contact, product pages |

## Owner

| #   | Story                                                                                       | Where                                                    |
| --- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| O1  | As the owner I want to see today's orders and money at a glance on my phone                 | `/admin`                                                 |
| O2  | As the owner I want only paid orders to reach my queue                                      | `/admin/orders`                                          |
| O3  | As the owner I want to confirm or decline an order, with a reason the customer sees         | `/admin/orders/[id]`                                     |
| O4  | As the owner I want the system to stop me handing over an order that is not fully paid      | `/admin/orders/[id]`                                     |
| O5  | As the owner I want to set the deposit percentage myself, without affecting existing orders | `/admin/settings/payments`                               |
| O6  | As the owner I want to record cash taken at the shop, with a reason                         | `/admin/orders/[id]`                                     |
| O7  | As the owner I want to see every payment, and anything that needs my attention              | `/admin/payments`                                        |
| O8  | As the owner I want to review and resolve refunds                                           | `/admin/refunds`                                         |
| O9  | As the owner I want to add and edit products, prices, sizes and photographs                 | `/admin/products`                                        |
| O10 | As the owner I want to set delivery areas, fees, hours, slots and closed dates              | `/admin/settings/delivery`                               |
| O11 | As the owner I want reports based on real recorded data, and an export                      | `/admin/reports`                                         |
| O12 | As the owner I want to approve reviews before they appear and reply to them                 | `/admin/reviews`                                         |
| O13 | As the owner I want to see who changed what                                                 | `/admin/audit-logs`                                      |
| O14 | As the owner I want to publish journal articles, promotions and announcements               | `/admin/journal`, `/admin/promotions`, `/admin/settings` |

## Staff

| #   | Story                                                                       | Where                  |
| --- | --------------------------------------------------------------------------- | ---------------------- |
| S1  | As a florist I want to move orders through preparing, ready and handed over | `/admin/orders/[id]`   |
| S2  | As a florist I want to see what is due out today and this week              | `/admin/deliveries`    |
| S3  | As a florist I want to update stock and mark items unavailable              | `/admin/inventory`     |
| S4  | As a florist I want to answer custom requests with a quotation              | `/admin/custom-orders` |
| S5  | As a florist I want to attach a photograph of the finished bouquet          | `/admin/orders/[id]`   |
| S6  | As staff I should not be able to change prices, policy, refunds or settings | permission matrix      |

## Presenter

| #   | Story                                                           | Where                                       |
| --- | --------------------------------------------------------------- | ------------------------------------------- |
| D1  | As the presenter I want a ready-made scenario (MF-1024) to show | `/admin/demo`                               |
| D2  | As the presenter I want to choose how a simulated payment ends  | `/checkout/mock/[sessionId]`, `/admin/demo` |
| D3  | As the presenter I want to reset everything safely              | `/admin/demo`, `pnpm demo:reset`            |

## Not yet addressed

| Story                                                                              | Why                                  |
| ---------------------------------------------------------------------------------- | ------------------------------------ |
| As a customer I want to pay with Orange Money, Afrimoney or a card                 | Payments are simulated               |
| As a customer I want confirmation and updates by WhatsApp or email                 | Notifications are recorded, not sent |
| As a customer I want to cancel or change my order myself                           | Not built                            |
| As a customer I want to reset a forgotten password                                 | Not built                            |
| As the owner I want unpaid orders to lapse automatically and reminders sent for me | No scheduled jobs                    |
| As the owner I want to invite or remove staff accounts                             | Not built                            |
| As the owner I want to assign a rider and see proof of delivery                    | Not built                            |
