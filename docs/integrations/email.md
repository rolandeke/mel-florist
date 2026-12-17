# Email integration

**Status: not implemented.** The application sends no email. No email library is installed and
`src/lib/email` is an empty placeholder.

## What exists

- **Notification records.** `recordNotification` (`src/features/notifications/service.ts`) writes
  a row to the `notifications` table at each point where a customer message would be due. Every
  row has `status = "simulated"` and `channel = "whatsapp"`; the recipient is stored masked and
  the preview is at most 240 characters without card messages or addresses. Staff can see these on
  the order page and in notification settings.
- **Templates that are recorded:**

  | Template           | Recorded when                 |
  | ------------------ | ----------------------------- |
  | `order_placed`     | An order is placed            |
  | `payment_received` | A payment is credited         |
  | `order_confirmed`  | Staff confirm an order        |
  | `order_ready`      | Ready for pickup              |
  | `out_for_delivery` | Out for delivery              |
  | `order_completed`  | Completed                     |
  | `order_cancelled`  | Cancelled or declined         |
  | `balance_reminder` | Staff press "request balance" |
  | `refund_update`    | A refund is completed         |
  | `quotation_sent`   | Staff send a quotation        |

- **Settings switches.** `/admin/settings/notifications` stores `whatsapp`, `email`, `sms` and
  `simulate` flags. They are saved and audited but **do not cause anything to be sent**; in demo
  mode `simulate` is forced on.
- **Email addresses** are optional at checkout and stored on the customer and order.
- **Unused configuration.** `.env.example` lists `RESEND_API_KEY`, `EMAIL_FROM` and
  `ENABLE_EMAIL_NOTIFICATIONS`. None of them is read by the application.

## Consequences today

- A customer receives nothing after ordering. The private tracking link is shown on screen and
  kept in a cookie on their device; if they lose it, only the shop can help.
- No password reset or email verification is possible.
- Messages shown to staff such as "reminder recorded" mean exactly that: recorded.

## What an implementation would need

1. A provider account, a verified sending domain and an API key held in a server-only variable.
2. A sender module behind `recordNotification`, so that every message is still recorded, with a
   real status (`queued`, `sent`, `failed`, `skipped`) — the column already allows these values.
3. Templates in British English for each event above; the tracking link must go only to the
   purchaser.
4. Respect for `customers.notify_email` and `marketing_opt_in`; transactional and marketing mail
   kept separate.
5. Failure handling that never blocks or rolls back an order or payment.
6. Tests that prove demo mode cannot send.

Until then, treat every notification in the product as simulated.
