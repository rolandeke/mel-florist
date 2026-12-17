# Component library

Shared primitives live in `src/components/ui`. Feature components are grouped by area under
`src/components`. Use a primitive before writing new markup; extend a primitive rather than
restyling it locally.

## Primitives — `src/components/ui`

### `button.tsx`

`Button` and `buttonClasses()` (for links styled as buttons).

| Prop      | Values                                                        | Default   |
| --------- | ------------------------------------------------------------- | --------- |
| `variant` | `primary`, `secondary`, `outline`, `ghost`, `danger`, `light` | `primary` |
| `size`    | `sm` (44px), `md` (48px), `lg` (56px) minimum height          | `md`      |
| `block`   | Full width                                                    | `false`   |
| `asChild` | Render the child element (Radix `Slot`), e.g. a link          | `false`   |
| `loading` | Busy state                                                    | `false`   |

| Variant     | Appearance                | Use                                  |
| ----------- | ------------------------- | ------------------------------------ |
| `primary`   | Burgundy fill, ivory text | The main action — one per view       |
| `secondary` | Blush fill, wine text     | Supporting action                    |
| `outline`   | Burgundy hairline         | Alternative action                   |
| `ghost`     | Text only, blush hover    | Low-emphasis, toolbars               |
| `danger`    | Error red fill            | Destructive: cancel, decline, remove |
| `light`     | Ivory fill, wine text     | On dark or photographic backgrounds  |

Disabled and `aria-disabled` buttons drop to 55% opacity with a not-allowed cursor.

### `field.tsx`

| Component  | Purpose                                                                  |
| ---------- | ------------------------------------------------------------------------ |
| `Field`    | Wrapper: label, optional marker, hint and error text tied to the control |
| `Input`    | Text input using `.field-input`                                          |
| `Textarea` | Multi-line input                                                         |
| `Select`   | Native select                                                            |
| `Checkbox` | Checkbox with label and optional description                             |

Controls are 48px tall, show a burgundy focus ring, and an error border when
`aria-invalid="true"`.

### `badge.tsx`

| Component            | Purpose                                                                                |
| -------------------- | -------------------------------------------------------------------------------------- |
| `Badge`              | Small bordered label. Tones: `neutral`, `success`, `warning`, `error`, `info`, `brand` |
| `OrderStatusBadge`   | Maps an order status to a tone and the label from `ORDER_STATUS_LABELS`                |
| `PaymentStatusBadge` | Maps a payment status to a tone and the label from `PAYMENT_STATUS_LABELS`             |
| `IllustrativeTag`    | "Illustrative" marker placed over AI-generated imagery                                 |

Always use the status badges for statuses so labels stay consistent everywhere.

### `sheet.tsx`

`Sheet` — an accessible drawer or dialog on Radix Dialog (focus trap, Escape to close, scroll
lock, overlay). `side`: `right` (default; bag, quick view), `left` (mobile navigation), `bottom`
(mobile pickers), `center` (modal). Requires a `title`; accepts `description` and a `footer`.

### `accordion.tsx`

`Disclosure` — a single expandable section (FAQ, product details, filter groups).

### `photo.tsx`

`Photo` — wraps `next/image` for **local** images. Props: `src`, `alt`, `ratio` (default
`aspect-[4/5]`), `sizes`, `priority`, `placeholderLabel`. When `src` is empty it renders the
designed placeholder: the line-art rose on a tinted panel. Never substitute a stock photograph.

### `misc.tsx`

| Component        | Purpose                                                           |
| ---------------- | ----------------------------------------------------------------- |
| `Price`          | Formats a money amount                                            |
| `ArrowLink`      | Underlined text link with an arrow                                |
| `SectionHeading` | Eyebrow, heading and optional supporting text for a section       |
| `Notice`         | Inline message with a tone (information, success, warning, error) |
| `Steps`          | Step indicator for multi-step flows (checkout, finder, builder)   |
| `EmptyState`     | Friendly empty placeholder with an optional action                |

## Brand — `src/components/brand`

| Component  | Purpose                                                   |
| ---------- | --------------------------------------------------------- |
| `Logo`     | Wordmark with variants (including `mobile` and `admin`)   |
| `RoseMark` | The line-art rose used in the logo and image placeholders |

## Storefront components

| Folder       | Components                                                                                                                                                        |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `layout`     | `AnnouncementBar` (with the Demo marker), `SiteHeader`, `MobileTabBar`, `SiteFooter`                                                                              |
| `products`   | `ProductCard`, `ProductListing`, `ShopFilters`, `QuickView`, `Gallery`, `ProductConfigurator`, `ExtrasPicker`, `CardPreview`, `FavouriteButton`, `FavouritesList` |
| `storefront` | `BagDrawer`, `BagLine`, `BagPage`, `QuoteTotals`, `Reveal`, `VisitShop`                                                                                           |
| `checkout`   | `CheckoutForm`, `PaymentChooser`, `OrderMoney`, `MockCheckout` (demo payment page)                                                                                |
| `orders`     | `OrderView` (tracking and confirmation), `TrackLookupForm`, `ReviewForm`                                                                                          |
| `finder`     | `FlowerFinder`                                                                                                                                                    |
| `builder`    | `BouquetBuilder`, `CustomRequestForm`, `QuotationResponse`                                                                                                        |
| `content`    | `PageIntro`, `PolicyPage` (with the draft notice), `ArticleBody`, `OpeningHours`, `Stars`, `JsonLd`                                                               |
| `account`    | `ProfileForm`, `AddressForm`, `OrderList`                                                                                                                         |

## Dashboard components — `src/components/admin`

| File              | Purpose                                                                       |
| ----------------- | ----------------------------------------------------------------------------- |
| `shell.tsx`       | Sidebar on large screens, top bar and drawer on small ones, demo marker       |
| `nav.ts`          | Navigation groups with the permission each item needs                         |
| `ui.tsx`          | `PageHeader`, `Panel`, `Stat`, `DataTable` and related dashboard primitives   |
| `action-form.tsx` | `ActionForm`: a form bound to a server action that shows the returned message |
| `catalogue/*`     | Product form and taxonomy editors                                             |
| `ops/*`           | Collections chart, pagination, print button, refund resolution                |
| `settings/*`      | Policy form, article form, bar charts                                         |

## Rules for new components

1. Server Component unless it needs state, effects or browser APIs.
2. Style with semantic token utilities only; merge classes with `cn`.
3. Interactive targets at least 44px; visible focus; keyboard operable.
4. Use Radix primitives for dialogs, menus and other complex widgets rather than hand-rolling
   focus management.
5. Icons from Lucide; decorative icons get `aria-hidden`.
6. No pricing, deposit or status logic in components — show what the server returns.
7. Any image that is AI-generated carries `IllustrativeTag`.
