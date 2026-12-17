# WhatsApp integration

**Status: click-to-chat links only.** The application does not send WhatsApp messages and does
not use the WhatsApp Business API.

## What is implemented

`whatsappLink(number, text?)` in `src/components/layout/nav.ts` builds a standard
`https://wa.me/<digits>?text=<prefilled text>` link. Tapping it opens WhatsApp on the visitor's
own device with a message they can edit and choose to send. The application sends nothing and
learns nothing about whether a message was sent.

| Where the link appears                       |
| -------------------------------------------- |
| Site footer and the "visit the shop" section |
| Contact, FAQ and delivery information pages  |
| Product pages                                |
| Order pages (tracking and confirmation)      |
| Custom request page                          |

The number comes from business settings (`/admin/settings/business`), falling back to
`NEXT_PUBLIC_WHATSAPP_NUMBER` and then to the shop's published number, +232 73 693255.

## What is simulated

Order notifications are **recorded** in the `notifications` table with
`channel = "whatsapp"` and `status = "simulated"`. They are a log of what would be sent, shown to
staff. See [email](email.md) for the list of templates; the same records serve every channel.

The `whatsapp` switch in `/admin/settings/notifications` and the
`ENABLE_WHATSAPP_NOTIFICATIONS` entry in `.env.example` have no effect on sending.

## What is not implemented

- WhatsApp Business API or any messaging provider.
- Automatic order confirmations, status updates, balance reminders or delivery messages.
- Inbound messages or chat inside the dashboard.
- Message templates approved by WhatsApp, opt-in records, or delivery receipts.

## Data stored

A customer may give a WhatsApp number at checkout; it is stored on the customer and order
(`whatsapp`) alongside `notify_whatsapp` (default on). Staff can use it to contact the customer
from their own phone. Whether the default-on preference is an adequate basis for automated
messages has not been assessed.

## If automated messaging is added

Route it through `recordNotification` so each message is still recorded with a real status; keep
tracking links to the purchaser only; honour the customer's channel preferences; and make sure
demo mode cannot send. See the [roadmap](../requirements/future-roadmap.md).
