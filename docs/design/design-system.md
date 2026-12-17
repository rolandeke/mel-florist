# Design system

Direction: **modern romantic editorial florist** — generous photography, a refined serif for
display, quiet interface text, burgundy on ivory, thin borders and few shadows. The storefront
should not look like a software dashboard. Specification: §6–7 of the
[master implementation prompt](../requirements/master-implementation-prompt.md).

| Topic       | Document                                                                                                                          |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Colour      | [Colour palette](colour-palette.md)                                                                                               |
| Type        | [Typography](typography.md)                                                                                                       |
| Components  | [Component library](component-library.md)                                                                                         |
| Layout      | [Responsive design](responsive-design.md)                                                                                         |
| Motion      | [Animation guidelines](animation-guidelines.md)                                                                                   |
| Photography | [Image guidelines](image-guidelines.md) · [Asset inventory](asset-inventory.md) · [Generation briefs](image-generation-briefs.md) |

## Source of truth

| What                | Where                                                                        |
| ------------------- | ---------------------------------------------------------------------------- |
| Tokens, base styles | [`src/styles/globals.css`](../../src/styles/globals.css)                     |
| Fonts               | [`src/app/layout.tsx`](../../src/app/layout.tsx)                             |
| Primitives          | `src/components/ui/*`                                                        |
| Brand marks         | `src/components/brand/{logo,rose-mark}.tsx`                                  |
| Mockups             | `docs/design/mockups/**` — art direction only, never embedded in the product |

Styling is Tailwind v4. Tokens are CSS custom properties on `:root`, exposed to Tailwind through
`@theme inline`, so utilities such as `bg-primary`, `text-muted` and `border-border` resolve to
the tokens. **Components use semantic tokens, not hex values.**

## Tokens at a glance

### Shape and elevation

| Token             | Value                                                                   | Tailwind               | Use                                    |
| ----------------- | ----------------------------------------------------------------------- | ---------------------- | -------------------------------------- |
| `--radius-sm`     | 2px                                                                     | `rounded-sm`           | Focus outline, small marks             |
| `--radius`        | 4px                                                                     | `rounded-md`           | Buttons, inputs                        |
| `--radius-lg`     | 8px                                                                     | `rounded-lg`           | Panels, sheets, cards                  |
| `--shadow-soft`   | `0 1px 2px rgb(76 16 32 / 0.05), 0 8px 24px -12px rgb(76 16 32 / 0.18)` | `shadow-soft`          | The only general shadow; use sparingly |
| `--border`        | `#e6dbd3`                                                               | `border-border`        | Default 1px hairline                   |
| `--border-strong` | `#cdbdb4`                                                               | `border-border-strong` | Inputs                                 |

Radii are deliberately small. Separation comes from borders and tone, not from shadow.

### Layout

| Token         | Value                      | Use                                       |
| ------------- | -------------------------- | ----------------------------------------- |
| `--container` | 1440px                     | Maximum content width (`.container-page`) |
| `--header-h`  | 72px                       | Header height                             |
| Page gutter   | `clamp(1rem, 4vw, 3.5rem)` | Inline padding of `.container-page`       |

### Utility classes defined in `globals.css`

| Class             | Purpose                                                                 |
| ----------------- | ----------------------------------------------------------------------- |
| `.container-page` | Centred page container with fluid gutters                               |
| `.eyebrow`        | Small uppercase, widely tracked label in burgundy                       |
| `.display-italic` | Display serif italic for selective emphasis                             |
| `.link-underline` | Text link with an animated hairline underline and a 44px minimum height |
| `.field-input`    | Form control: 48px minimum height, strong border, burgundy focus ring   |
| `.paper`          | Cream paper surface for the greeting-card preview                       |
| `.no-scrollbar`   | Hides the scrollbar on horizontal carousels                             |
| `pb-safe`         | Bottom padding for the device safe area                                 |
| `.no-print`       | Hidden when printing (order pages can be printed)                       |

## Principles

1. **Photography leads.** Product imagery is large and uncluttered; the interface recedes.
2. **Burgundy is the action colour.** Gold is an accent only — never a background for text or a
   button colour.
3. **Green means success or availability**, nothing else.
4. **Serif for voice, sans for function.** Headings in Cormorant Garamond; everything
   interactive in DM Sans; the script face only on the greeting card and brand accents.
5. **Honest placeholders.** Where there is no photograph, the `Photo` component shows the
   line-art rose on blush rather than a stock picture. Illustrative images carry a tag.
6. **No emoji as icons.** Icons are Lucide line icons.
7. **Dashboard is calmer still.** Same tokens, denser layout, no decorative imagery.

## Accessibility baseline

| Requirement   | Implementation                                                                       |
| ------------- | ------------------------------------------------------------------------------------ |
| Focus         | `:focus-visible` shows a 2px burgundy outline with 3px offset everywhere             |
| Touch targets | Buttons are at least 44px tall (`sm`), 48px (`md`), 56px (`lg`); inputs 48px         |
| Motion        | `prefers-reduced-motion` reduces all animation and transition durations to near zero |
| Language      | `<html lang="en-GB">`                                                                |
| Dialogs       | Built on Radix Dialog: focus trap, Escape, scroll lock, labelled title               |
| Status        | Status badges pair colour with a text label                                          |
| Forms         | `Field` associates label, hint and error with the control                            |

Colour contrast ratios for the main pairings are listed in the
[colour palette](colour-palette.md). Conformance to WCAG 2.2 AA has **not** been audited; see
[testing strategy](../testing/testing-strategy.md).

## Mockups

| File                                                      | Notes                                                                               |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `desktop/01-homepage-concept.png`, `03-full-homepage.png` | Homepage direction                                                                  |
| `desktop/04-shop-catalogue.png`                           | Catalogue                                                                           |
| `admin/05-admin-dashboard.png`                            | Dashboard. Its "payment pending while preparing" state was not carried over         |
| `mobile/06-bouquet-builder.png`                           | Builder                                                                             |
| `mobile/07-checkout-tracking.png`                         | Checkout and tracking. Its "pay at pickup" option is superseded by the deposit rule |
| `mobile/08-flower-finder.png`                             | Finder                                                                              |
| `mobile/02-product-personalisation.png`                   | A duplicate of 08 — the intended mockup is missing                                  |
