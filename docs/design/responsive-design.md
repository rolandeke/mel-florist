# Responsive design

The product is designed for a phone first. Most customers, and the owner, will use it on one.
Target range: **320px to 1920px**. Specification: §29 of the
[master implementation prompt](../requirements/master-implementation-prompt.md).

## Breakpoints

Tailwind v4 defaults; no custom breakpoints are defined. Base styles are the phone layout and
each prefix adds to it.

| Prefix | Min width | Typical device              | What generally changes                                                                                  |
| ------ | --------- | --------------------------- | ------------------------------------------------------------------------------------------------------- |
| (base) | 0         | Phones from 320px           | Single column, bottom tab bar, drawers and bottom sheets                                                |
| `sm`   | 640px     | Large phones, small tablets | Two-column grids, larger type steps                                                                     |
| `md`   | 768px     | Tablets                     | Side-by-side form sections                                                                              |
| `lg`   | 1024px    | Laptops                     | **Main switch**: desktop header navigation, no bottom tab bar, sticky side summaries, dashboard sidebar |
| `xl`   | 1280px    | Desktops                    | Wider grids, two-column dashboard panels                                                                |

Content is capped at 1440px (`--container`) and centred; beyond that only the margins grow.

## Layout rules

| Rule                    | Implementation                                                                   |
| ----------------------- | -------------------------------------------------------------------------------- |
| Fluid gutters           | `.container-page`: `padding-inline: clamp(1rem, 4vw, 3.5rem)`                    |
| Fluid headings          | `text-hero`, `text-section`, `text-title` use `clamp()`                          |
| No horizontal scrolling | `body { overflow-x: clip }`; carousels scroll inside their own container         |
| Safe areas              | `viewport-fit=cover`; `pb-safe` pads fixed bottom bars                           |
| Full-height sheets      | `dvh` units so mobile browser chrome does not clip them                          |
| Images                  | `next/image` with `sizes`; AVIF/WebP; device widths 360–1920 in `next.config.ts` |

## Navigation

| Width      | Storefront                                                                                 | Dashboard                              |
| ---------- | ------------------------------------------------------------------------------------------ | -------------------------------------- |
| Below `lg` | Compact header with menu button and logo; fixed bottom tab bar; navigation in a left sheet | Sticky top bar; navigation in a drawer |
| `lg` up    | Full header navigation; no tab bar                                                         | Persistent sidebar                     |

## Patterns by screen

| Screen           | Phone                                               | Desktop                                     |
| ---------------- | --------------------------------------------------- | ------------------------------------------- |
| Shop             | Two-up or one-up product grid; filters in a sheet   | Multi-column grid; filters alongside        |
| Product          | Gallery, then configurator stacked                  | Gallery and configurator side by side       |
| Bag              | Drawer or full page                                 | Right-hand drawer; page with a side summary |
| Checkout         | One column, summary collapsible                     | Form with sticky order summary              |
| Tracking         | Vertical timeline                                   | Same, with details alongside                |
| Dashboard tables | Stacked or horizontally scrollable within the panel | Full tables                                 |

## Touch and input

- Targets at least 44px (`min-h-11`); inputs 48px.
- Inputs are 16px text so iOS does not zoom on focus.
- Hover effects are enhancements only; nothing depends on hover.
- Phone numbers accept international formats for customers abroad.

## Printing

Order pages can be printed. `.no-print` hides navigation and action panels, and the background is
set to white.

## How to check

| Width     | Represents               |
| --------- | ------------------------ |
| 320px     | Smallest supported phone |
| 375–390px | Common phones            |
| 768px     | Tablet portrait          |
| 1024px    | Breakpoint edge (`lg`)   |
| 1440px    | Laptop / design width    |
| 1920px    | Large desktop            |

At each width check: no horizontal scroll, no clipped or overlapping text, reachable primary
action, working navigation, legible tables. Also check 200% zoom and landscape on a phone.

The Playwright configuration defines a phone-sized project (390 × 844) alongside desktop for the
end-to-end suite. **A full visual pass across these widths has not been recorded** — see
[progress](../development/progress.md).
