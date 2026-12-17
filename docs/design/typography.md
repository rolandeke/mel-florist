# Typography

Fonts are loaded with `next/font/google` in [`src/app/layout.tsx`](../../src/app/layout.tsx),
which downloads them at build time and serves them from the application — no request goes to
Google from a visitor's browser. Tokens are in
[`src/styles/globals.css`](../../src/styles/globals.css).

## Typefaces

| Role    | Family             | Weights and styles            | CSS variable       | Tailwind       | Loading                            |
| ------- | ------------------ | ----------------------------- | ------------------ | -------------- | ---------------------------------- |
| Display | Cormorant Garamond | 400, 500, 600; normal, italic | `--font-cormorant` | `font-display` | `display: swap`, preloaded         |
| UI      | DM Sans            | Variable                      | `--font-dm-sans`   | `font-sans`    | `display: swap`, preloaded         |
| Script  | Allura             | 400                           | `--font-allura`    | `font-script`  | `display: swap`, **not** preloaded |

All use the `latin` subset. Fallback stacks: Georgia / serif; system-ui / sans-serif; cursive.

## Roles

| Family             | Use for                                                                     | Never for                                          |
| ------------------ | --------------------------------------------------------------------------- | -------------------------------------------------- |
| Cormorant Garamond | `h1`–`h4`, product names, editorial pull-quotes, prices in display contexts | Buttons, form labels, long body text, dense tables |
| DM Sans            | Body, navigation, buttons, forms, tables, the whole dashboard interface     | —                                                  |
| Allura             | The handwritten lines of the greeting-card preview                          | Headings, navigation, anything functional          |

Italics: use the display italic (`.display-italic`) **selectively** — one phrase in a headline,
not whole headings.

## Scale

Fluid sizes are defined as tokens; everything else uses Tailwind's default scale.

| Token            | Value                                     | Utility        | Use                                          |
| ---------------- | ----------------------------------------- | -------------- | -------------------------------------------- |
| `--text-hero`    | `clamp(2.6rem, 1.4rem + 5.4vw, 5.75rem)`  | `text-hero`    | Homepage hero and major page titles          |
| `--text-section` | `clamp(1.95rem, 1.35rem + 2.6vw, 3.5rem)` | `text-section` | Section headings                             |
| `--text-title`   | `clamp(1.4rem, 1.2rem + 0.8vw, 2rem)`     | `text-title`   | Card and panel titles, dashboard page titles |
| `--text-eyebrow` | `0.78rem`                                 | `.eyebrow`     | Uppercase label above a heading              |
| Body             | `1rem`, line-height 1.6                   | —              | Default                                      |

## Base styles

| Element    | Style                                                                                             |
| ---------- | ------------------------------------------------------------------------------------------------- |
| `body`     | DM Sans, 1rem / 1.6, charcoal on ivory, antialiased                                               |
| `h1`–`h4`  | Cormorant Garamond 500, line-height 1.08, letter-spacing −0.01em, deep wine, `text-wrap: balance` |
| `p`        | `text-wrap: pretty`                                                                               |
| `.eyebrow` | DM Sans 500, 0.78rem, letter-spacing 0.32em, uppercase, burgundy                                  |
| Selection  | Wine on blush                                                                                     |
| Inputs     | Inherit the body font                                                                             |

## Guidance

- One `h1` per page; do not skip heading levels for visual effect — pick the size with a utility.
- Keep long-form text (journal, policies) to a measure of about 65 characters.
- Do not go below `0.68rem`, and reserve that for short uppercase tags.
- Minimum 16px for form inputs, which also prevents zoom-on-focus on iOS.
- Money is written `NLe 1,200` by `formatMoney`; do not format it by hand.
- Copy is British English.
- Text must remain readable at 200% zoom and must not be clipped at 320px.
