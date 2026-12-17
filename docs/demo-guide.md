# Demonstration guide

A 10–15 minute script for showing the product to the owner: first as a customer on a phone-sized
screen, then as the owner in the dashboard.

Everything shown is a demonstration. Payments are simulated, no messages are sent, and the
prices, delivery areas, customers and reviews are illustrative. Say so at the start — the site
says so too, in the "Demo" marker at the top and the note in the footer.

## Before you start (5 minutes, in private)

1. Start the application: `pnpm dev`, then open <http://localhost:3000>.
2. Reset the data so the scenario is fresh: sign in at `/admin/login` as the owner, open
   **Demo controls** (`/admin/demo`) and reset. (Or, with the server stopped, run
   `pnpm demo:reset`.) Seeded dates are relative to the day of the reset, so reset **on the day**.
3. Use two windows:
   - **Customer window** — a private/incognito window sized like a phone (about 390px wide; in
     browser developer tools choose a phone preset). If you can, use a real phone on the same
     network instead.
   - **Owner window** — a normal window, signed in as the owner. Showing the dashboard at phone
     width for a moment is worthwhile too: it is meant to be used on a phone.
4. Do one silent run-through, then reset again.

**Demo sign-in details** are displayed on the sign-in pages themselves (`/admin/login` for owner
and staff, `/login` for the customer) and only in demo mode. They are defined in
`src/db/seeds/people.ts`. They are not real accounts and do not exist outside the demonstration.

## Part 1 — The customer (about 6 minutes)

Customer window, phone width.

| Step | Do                                                                                                                                                                                   | Say                                                                                                                                                                              |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | Open `/`. Scroll the homepage slowly                                                                                                                                                 | "This is what a customer sees on their phone — here or abroad. The photographs marked illustrative are stand-ins until we use your own."                                         |
| 2    | Tap an occasion, then open **Shop** and try a filter                                                                                                                                 | "People can browse by occasion, colour, flower or budget."                                                                                                                       |
| 3    | Open **Pure Affection**. Choose **Classic**, change the wrap, add **Chocolates** and the free **message card**; type a short message                                                 | "They choose the size and wrapping, add a gift, and see the card as it will look. The price updates as they go."                                                                 |
| 4    | Add to bag; open the bag                                                                                                                                                             | "The bag is remembered if they come back later."                                                                                                                                 |
| 5    | Optional, 30 seconds: open `/help-me-choose` and answer the questions                                                                                                                | "If they don't know what to send, a few questions lead to suggestions with a reason for each."                                                                                   |
| 6    | Go to checkout. Enter a made-up name and phone number, a recipient, choose **Collection**, pick a date a day or two ahead and a time                                                 | "No account needed. Someone in London can order for their mother in Freetown."                                                                                                   |
| 7    | Pause on the payment summary                                                                                                                                                         | "This is the important part. **A minimum payment is required before you ever see the order.** With these demo settings it is 50%. You decide that figure — I'll show you where." |
| 8    | Place the order. On the payment choice, point at the three options: in full, deposit, another amount. Try an amount below the minimum to show it is refused, then choose the deposit | "They can pay it all, the deposit, or something in between — never less than the minimum."                                                                                       |
| 9    | On the demo payment page, read the banner aloud, then choose the successful outcome                                                                                                  | "This page stands in for the payment provider. No real money is involved. In real use this would be the provider's own secure page — the site never sees a PIN or card number."  |
| 10   | Show the confirmation and open the tracking page                                                                                                                                     | "They get a private link to follow the order. An order number alone opens nothing — that protects the recipient's details."                                                      |

Leave this window open on the tracking page.

Variations if asked:

- **Delivery**: at step 6 choose Delivery and an area; the delivery fee is added and, with the
  demo settings, collected in full upfront.
- **Same day**: choose today's date (before the cut-off); full payment is required.
- **Design your own**: `/create` builds a bouquet stem by stem and uses the higher custom-bouquet
  rate (70% in the demo).
- **Something bespoke**: `/custom-order` sends a request with an optional photograph; the shop
  replies with a quotation.

## Part 2 — The owner (about 7 minutes)

Owner window.

| Step | Do                                                                                          | Say                                                                                                                                                    |
| ---- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1    | Open `/admin`                                                                               | "This is your side. Today's orders, what has been paid, what is still owed."                                                                           |
| 2    | Open **Orders**. Find the order just placed, **Awaiting confirmation**                      | "It only reached you because the deposit was paid. Unpaid orders never land in your queue."                                                            |
| 3    | Open it and confirm it. Refresh the customer window                                         | "You confirm, and the customer's page updates."                                                                                                        |
| 4    | Open order **MF-1024** (from Orders, or from **Demo controls → Open in shop manager**)      | "Here is one further along: K. Sesay's birthday bouquet for Mariama. NLe 700, NLe 350 paid, NLe 350 still to pay, being prepared, collection at 3 pm." |
| 5    | Mark it ready for pickup. Then try to mark it **collected**                                 | "Watch what happens if I try to hand it over." It is refused: the balance must be settled first. "The system won't let flowers leave unpaid."          |
| 6    | Record an **offline payment** of the balance: choose cash and type a reason                 | "She pays the rest in cash at the counter. I record it with a reason, and it is logged under my name."                                                 |
| 7    | Mark it collected, then complete it                                                         | "Now it goes through."                                                                                                                                 |
| 8    | Open **Payments**                                                                           | "Every payment, online or at the counter, and anything that needs your attention."                                                                     |
| 9    | Open **Settings → Payments**. Change the default deposit from 50 to 60 and save             | "This is where you set the deposit. Change it whenever you like."                                                                                      |
| 10   | Go back to an existing order and show its amounts are unchanged; mention new orders use 60% | "Orders already placed keep the terms they were placed under. Only new orders use the new figure."                                                     |
| 11   | Open **Demo controls** (`/admin/demo`)                                                      | "This page exists only for demonstrations."                                                                                                            |

### The demo control panel (`/admin/demo`)

| Panel                                   | Use                                                                                                                                                                    |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The MF-1024 scenario                    | Shows its current state, with links to the order in the dashboard and to the customer's tracking page                                                                  |
| Pending simulated payments              | Lists payments a customer has started but not finished, with a button for each outcome: success, underpaid, duplicate event, still pending, failed, cancelled, expired |
| Unpaid orders past their payment window | Lapses unpaid orders whose payment window has closed and releases their stock                                                                                          |
| Demo script                             | A short version of this guide                                                                                                                                          |
| Demo sign-in details                    | The demonstration accounts                                                                                                                                             |
| Reset demo data                         | Wipes everything and restores the starting data                                                                                                                        |

Good extras if there is time (start a payment in the customer window and leave it on the demo
payment page, then use the buttons here):

- **Underpaid** — the money received is recorded and the order appears under items needing
  attention on the Payments page.
- **Duplicate event** — the same confirmation arrives twice and is credited once.
- **Failed** — nothing is charged and the customer can try again.

Other things worth a minute each, depending on interest:

| Topic            | Where                                                                              |
| ---------------- | ---------------------------------------------------------------------------------- |
| Changing a price | **Products** → edit a size price → refresh the product page in the customer window |
| Stock            | **Inventory** — reserved (awaiting payment) versus committed (paid)                |
| Delivery areas   | **Settings → Delivery and collection** — note every area is marked unverified      |
| Refunds          | Cancel a paid order with a reason; a refund request appears under **Refunds**      |
| Reports          | **Reports** — calculated from the recorded orders and payments; CSV export         |
| Staff access     | Sign in as the staff account: no prices, settings, refunds or reports              |
| Who did what     | **Audit log**                                                                      |

## Closing (1 minute)

Be clear about what is real and what is not:

- **Working in the demonstration:** the shop, personalisation, checkout, the deposit rule, order
  handling, stock, reports, your settings.
- **Simulated:** payments and customer messages.
- **Needed from the owner before going further:** confirmed prices, delivery areas and fees,
  opening hours, deposit and refund rules, approval of each photograph.
- **Needed technically before real customers:** a tested connection to the payment provider, real
  notifications, hosting and the items in
  [production readiness](deployment/production-readiness.md).

## Questions that often come up

| Question                                  | Honest answer                                                                                                                                                       |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "Can customers pay with Orange Money?"    | The site is built to hand payment to Monime, which supports mobile money. That connection has been written but not yet tested with Monime, so today it is simulated |
| "Will customers get a WhatsApp message?"  | Not yet. The site has WhatsApp buttons that open a chat with you; automatic messages are not connected. The dashboard shows what would be sent                      |
| "Can I change the deposit to 100%?"       | Yes — that makes full payment mandatory. It cannot be set to zero                                                                                                   |
| "What if someone pays and I can't do it?" | Decline with a reason; a refund request is opened for you to review                                                                                                 |
| "Are these my real prices?"               | No. They are placeholders for you to replace                                                                                                                        |
| "Is it live?"                             | No. It runs on this computer only                                                                                                                                   |

## Resetting

| Method                 | How                                             |
| ---------------------- | ----------------------------------------------- |
| In the browser         | `/admin/demo` → reset demo data                 |
| Command line           | Stop the server, then `pnpm demo:reset`         |
| Automatically on start | Start the server with `DEMO_RESET_ON_BOOT=true` |

The reset command refuses to run unless the application is in demo mode with no real database
configured. Reset after every run-through and again on the day of the presentation. Remember to
set the deposit back if you changed it — a reset does that for you.

## If something goes wrong

| Problem                                         | Fix                                                                         |
| ----------------------------------------------- | --------------------------------------------------------------------------- |
| MF-1024 is no longer "Preparing · Deposit paid" | Reset the demo data                                                         |
| No times available today                        | Choose a later date; same-day orders close at the cut-off                   |
| A reset command hangs                           | The server is still running; stop it first, or use the reset button instead |
| The customer window shows someone else's bag    | Use a fresh private window                                                  |
| A page looks stale                              | Refresh it — the customer page does not update live                         |
