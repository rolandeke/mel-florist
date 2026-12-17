# Colour palette

Defined in [`src/styles/globals.css`](../../src/styles/globals.css). Use the **semantic** tokens
in components; the brand tokens exist to define them.

## Brand colours

| Token              | Hex       | Name          | Role                                          |
| ------------------ | --------- | ------------- | --------------------------------------------- |
| `--burgundy`       | `#780F2B` | Burgundy      | Primary: buttons, links, eyebrows, focus ring |
| `--burgundy-hover` | `#651026` | Burgundy dark | Hover state of primary                        |
| `--wine`           | `#4C1020` | Deep wine     | Headings, overlays, text on blush             |
| `--blush`          | `#F4DDE2` | Blush         | Secondary surfaces, selection, info           |
| `--blush-soft`     | `#FAEEF0` | Soft blush    | Hover washes, quiet panels                    |
| `--ivory`          | `#FCF9F5` | Ivory         | Page background                               |
| `--ivory-deep`     | `#F6EFE6` | Deep ivory    | Muted surfaces, image placeholders            |
| `--gold`           | `#C69C52` | Gold          | **Accent only**: fine rules, small ornaments  |
| `--gold-deep`      | `#8A6A2C` | Deep gold     | Gold when it must carry small text            |
| `--green`          | `#49634B` | Green         | Success and availability                      |
| `--green-soft`     | `#E6EDE5` | Soft green    | Success surface                               |
| `--charcoal`       | `#292426` | Charcoal      | Body text                                     |
| `--white`          | `#FFFFFF` | White         | Cards, inputs                                 |

## Semantic tokens

| Token                             | Resolves to           | Tailwind utility examples            | Use                           |
| --------------------------------- | --------------------- | ------------------------------------ | ----------------------------- |
| `--background`                    | ivory                 | `bg-background`                      | Page                          |
| `--foreground`                    | charcoal              | `text-foreground`                    | Body text                     |
| `--primary`                       | burgundy              | `bg-primary`, `text-primary`         | Actions                       |
| `--primary-hover`                 | burgundy dark         | `hover:bg-primary-hover`             |                               |
| `--primary-foreground`            | ivory                 | `text-primary-foreground`            | Text on primary               |
| `--secondary`                     | blush                 | `bg-secondary`                       | Secondary buttons, chips      |
| `--secondary-foreground`          | wine                  | `text-secondary-foreground`          |                               |
| `--muted`                         | `#6E6266`             | `text-muted`                         | Secondary text                |
| `--muted-surface`                 | deep ivory            | `bg-muted-surface`                   | Quiet panels                  |
| `--border`                        | `#E6DBD3`             | `border-border`                      | Hairlines                     |
| `--border-strong`                 | `#CDBDB4`             | `border-border-strong`               | Inputs                        |
| `--accent`                        | gold                  | `text-accent`, `border-accent`       | Ornament                      |
| `--success` / `--success-surface` | green / soft green    | `text-success`, `bg-success-surface` | Confirmation, in stock        |
| `--warning` / `--warning-surface` | `#8A5A12` / `#F8ECD4` | `text-warning`, `bg-warning-surface` | Caution, drafts, demo notices |
| `--error` / `--error-surface`     | `#A3261F` / `#FBE6E3` | `text-error`, `bg-error-surface`     | Errors, destructive           |
| `--focus-ring`                    | `#780F2B`             | —                                    | Focus outline                 |
| `--surface`, `--surface-elevated` | white                 | `bg-surface`                         | Cards, sheets                 |

Also available as utilities: `wine`, `blush`, `blush-soft`, `ivory`, `ivory-deep`, `accent-deep`.

The browser theme colour is burgundy (`#780F2B`). There is no dark theme.

## Contrast

Ratios calculated from the hex values above using the WCAG relative-luminance formula (rounded
down to one decimal place). They are arithmetic on the token values, not the result of an
accessibility audit of the rendered pages.

| Foreground          | Background                | Ratio | AA normal text (4.5) | Notes                            |
| ------------------- | ------------------------- | ----- | :------------------: | -------------------------------- |
| Charcoal `#292426`  | Ivory `#FCF9F5`           | 14.5  |          ✓           | Body text                        |
| Wine `#4C1020`      | Ivory                     | 14.2  |          ✓           | Headings                         |
| Burgundy `#780F2B`  | Ivory                     | 10.5  |          ✓           | Links, outline buttons           |
| Ivory               | Burgundy                  | 10.5  |          ✓           | Primary button                   |
| Wine                | Blush `#F4DDE2`           | 11.6  |          ✓           | Secondary button, info badge     |
| Muted `#6E6266`     | Ivory                     | 5.5   |          ✓           | Secondary text                   |
| Muted               | Deep ivory `#F6EFE6`      | 5.1   |          ✓           | Secondary text on quiet panels   |
| Green `#49634B`     | Soft green `#E6EDE5`      | 5.5   |          ✓           | Success badge                    |
| Warning `#8A5A12`   | Warning surface `#F8ECD4` | 5.0   |          ✓           | Warning badge                    |
| Error `#A3261F`     | Error surface `#FBE6E3`   | 6.1   |          ✓           | Error badge                      |
| White               | Error `#A3261F`           | 7.3   |          ✓           | Danger button                    |
| Gold `#C69C52`      | Ivory                     | 2.4   |          ✗           | **Decoration only — never text** |
| Deep gold `#8A6A2C` | Ivory                     | 4.7   |          ✓           | Small gold text when unavoidable |

## Usage rules

- **Do** use burgundy for the one primary action in a view.
- **Do** use blush and deep ivory to group content instead of boxes with shadows.
- **Do** pair every status colour with a text label.
- **Don't** set text in gold, or put text on a gold background.
- **Don't** use green for anything except success and availability.
- **Don't** introduce new hex values in components; add a token if one is truly needed.
- **Don't** place text directly on photographs without a wine overlay behind it.

## Colours that are data, not design

Wrap and ribbon colours (`wrap_options.hex`, `ribbon_options.hex`) and bouquet-builder flower
colours are product data shown as swatches. They are not part of the palette and are always shown
with their name.
