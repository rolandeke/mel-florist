# Animation guidelines

Motion in the product is restrained: it confirms an action or eases a transition, and is never
required to understand or use a page. Specification: §30 of the
[master implementation prompt](../requirements/master-implementation-prompt.md).

## How motion is implemented

All animation is **CSS** — transitions and a handful of keyframes in
[`src/styles/globals.css`](../../src/styles/globals.css) — plus one small client component.
The `motion` package is installed but is not currently imported anywhere in `src`.

| Mechanism              | Where                                  | Use                                                   |
| ---------------------- | -------------------------------------- | ----------------------------------------------------- |
| Keyframes              | `globals.css`                          | Entrances for overlays and sheets                     |
| Transitions            | Utility classes on components          | Colour, border, shadow, underline and opacity changes |
| `Reveal`               | `src/components/storefront/reveal.tsx` | Gentle rise-in when a section first scrolls into view |
| Radix state attributes | `Sheet`                                | `data-[state=open]` triggers the entrance animation   |

## Keyframes

| Name              | Effect                    | Used by                 | Duration       |
| ----------------- | ------------------------- | ----------------------- | -------------- |
| `fade-in`         | Opacity from 0            | Overlay, centred dialog | 0.2s ease-out  |
| `sheet-in-right`  | Slide in from the right   | Bag drawer, quick view  | 0.28s ease-out |
| `sheet-in-left`   | Slide in from the left    | Mobile navigation       | 0.28s ease-out |
| `sheet-in-bottom` | Slide up from the bottom  | Mobile pickers          | 0.28s ease-out |
| `rise-in`         | Fade in while rising 14px | Small entrances         | Set where used |

## Timing

| Kind                       | Duration  | Easing   |
| -------------------------- | --------- | -------- |
| Colour, border, focus ring | 0.15–0.2s | ease     |
| Link underline             | 0.25s     | ease     |
| Overlays and sheets        | 0.2–0.28s | ease-out |
| Scroll reveal              | 0.7s      | ease-out |

Guideline: interface feedback under 300ms; decorative entrances under 700ms; nothing loops.

## `Reveal`

- Content is rendered visible on the server. Without JavaScript nothing is hidden.
- On the client, an element already in (or near) the viewport is left alone; only elements below
  the fold are hidden and then revealed once by an `IntersectionObserver`.
- With `prefers-reduced-motion: reduce` the component does nothing.
- An optional `delay` staggers siblings. Keep staggers short.

## Reduced motion

Two layers:

1. Global rule in `globals.css`: under `prefers-reduced-motion: reduce`, every animation and
   transition duration is cut to 0.01ms, iteration count to 1, and smooth scrolling is disabled.
2. `Reveal` checks the preference in script and skips hiding content at all.

Any new animation must work under both.

## Do

- Animate `opacity` and `transform` only for entrances.
- Use motion to show cause and effect: an item added to the bag opens the drawer; a price updates
  in place.
- Keep focus management independent of animation — the sheet is focusable as soon as it opens.

## Don't

- No autoplaying carousels, parallax, looping or bouncing effects.
- No animation that delays access to content or a primary action.
- No layout-shifting animation of width, height or margins.
- No motion as the only signal of a state change — pair it with text or an icon.
- Do not add an animation library call for something a CSS transition can do.
