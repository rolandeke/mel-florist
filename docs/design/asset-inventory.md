# Asset inventory

Reviewed 2026-12-17. Originals live in `mels reference images/` (gitignored, never modified).
Derivatives are produced by `pnpm images:prepare` (`scripts/images/prepare.ts`) into `public/images/**`.

## 1. Original reference images

All 11 files are 1290 × 2796 px PNG iPhone screenshots of WhatsApp status posts. Every one contains
screenshot UI: phone status bar (top), blurred status backdrop (top and bottom bands), and the
"Reply" bar with reaction emoji (bottom). The actual photograph occupies roughly y = 540–2260 px
at full width (the flyer occupies y ≈ 690–2105). **Every image requires owner approval before any
public deployment.** Owner watermarks ("@ Mels'") are never retouched; a crop may exclude or include
them but they are not edited out.

| File | Description | Product association | Suggested usage | Preparation | Screenshot UI | Owner approval |
|---|---|---|---|---|---|---|
| IMG_9462.PNG | Promotional flyer. Logo (red line-art rose, serif "Mels' Florist", spaced "ENTERPRISE", gold leaf accent), script tagline "Say It Beautifully with Flowers", "Why Buy Flowers?" points, occasions row (Birthdays, Anniversaries, Appreciation & Thank You, Get Well Soon, Celebrations & More), "Delivery available" badge, address "Valley View Drive, IMAT Junction, Freetown", five-step directions (IMAT Junction → Pee's Bakery → NP Filling Station → right onto Valley View Drive, follow the blue sign → short distance), photos of the street sign and shop gate, WhatsApp +232 73 693255. Caption "Location". | None | Brand reference only: logo/wordmark, palette, tagline, directions copy for Contact / Visit the shop. Not published as an image. | None (reference) | Yes | Yes |
| IMG_9463.PNG | ~8 deep-red roses, white lily buds, baby's breath, fern; red mesh over white wrap, white printed ribbon; on a cream sofa. "@ Mel's" text overlay on the wrap. | Endless Devotion (primary) | Product gallery | Crop to photo band, 4:5, bouquet centred | Yes | Yes |
| IMG_9464.PNG | Same arrangement from above, on sofa arm with blue rug. Truck emoji caption below photo. | Endless Devotion (second image) | Product gallery, occasion: Love & Romance | Crop 4:5 on the bouquet | Yes | Yes |
| IMG_9465.PNG | Petite: one ivory rose, one pink rose, baby's breath; dusty-pink and white wrap, pink satin ribbon. | A Gentle Thought | Product; occasion: Just Because | Crop 4:5 | Yes | Yes |
| IMG_9466.PNG | Generous mixed bouquet: red, cerise, pink and white roses, white lilies and buds, baby's breath; blush wrap with gold border, pink ribbon; florist scissors beside it. | The Celebration | Product; occasion: Congratulations; "craft" detail | Crop 4:5 (bouquet) | Yes | Yes |
| IMG_9467.PNG | Three red and three ivory roses, baby's breath, black mesh inside white wrap with rose-gold edge, red ribbon. "@Mels'" overlay top right. | **Pure Affection** (demo order MF-1024) | Product; signature collection | Crop 4:5 below the overlay where possible | Yes | Yes |
| IMG_9468.PNG | Red roses and baby's breath in bright red wrap with gold edge, white ribbon. "@ Mels'" overlay at top. | The Scarlet Affair | Product; occasion: Love & Romance | Crop 4:5 | Yes | Yes |
| IMG_9471.PNG | Pink, red, white and lavender roses, baby's breath, fern; mauve wrap, ivory ribbon; photographed on stone steps. Tulip emoji caption. | Lavender Dreams | Product | Rotate 180° (bouquet is upside-down in frame), crop 4:5 | Yes | Yes |
| IMG_9472.PNG | Two white, two red, one cerise, one pink rose, baby's breath; white wrap with tan edge, coral ribbon; resting on a black iron railing. | Forever Yours | Product; occasion: Anniversaries | Crop 4:5 tight on bouquet | Yes | Yes |
| IMG_9473.PNG | Three pink and three white roses, baby's breath; soft pink wrap with tulle, ivory ribbon. | Blush Whisper | Product; occasion: Birthdays | Crop 4:5 | Yes | Yes |
| IMG_9474.PNG | Three pink and three white roses, baby's breath; white wrap with rose-gold edge, pink ribbon. Caption "Ready to go". | Sweet Serenity | Product; occasion: Appreciation | Crop 4:5 | Yes | Yes |

### Observations
- **Arrangements:** hand-tied rose bouquets (2–12 stems) with baby's breath; lilies in larger pieces.
- **Wrapping:** two-tone matte Korean-style wraps (white/rose-gold edge, blush, pink, mauve, red/gold edge), mesh inserts (black, red).
- **Ribbons:** satin — red, pink, ivory/white, coral.
- **Brand:** burgundy/crimson + gold + blush; line-art rose; high-contrast serif wordmark; script tagline.

## 2. Design mockups (`docs/design/mockups/`)

| File | Size | Content | Status |
|---|---|---|---|
| desktop/01-homepage-concept.png | 1586×992 | Desktop + mobile hero, occasion tiles, mobile tab bar | Present |
| mobile/02-product-personalisation.png | 1254×1254 | **Byte-identical duplicate of 08 (flower finder).** | **Product personalisation mockup missing** |
| desktop/03-full-homepage.png | 1024×1536 | Full homepage: hero, occasions, signature collection, create-your-own, journal, footer | Present |
| desktop/04-shop-catalogue.png | 1536×1024 | Catalogue with filter sidebar and 3-column grid | Present |
| admin/05-admin-dashboard.png | 1536×1024 | Dashboard overview with MF-1024 panel | Present (status inconsistency not carried over) |
| mobile/06-bouquet-builder.png | 1024×1536 | Builder step 2 (wrap + ribbon), illustrative preview chip | Present |
| mobile/07-checkout-tracking.png | 1217×1293 | Checkout + tracking timeline | Present ("Pay at pickup" superseded by deposit rule) |
| mobile/08-flower-finder.png | 1254×1254 | Finder step 3 + results | Present |

Mockups are art-direction references only and are never embedded in the site.

## 3. Derived and illustrative assets

Maintained by the image pipeline; see `scripts/images/manifest.ts` for the exact crop boxes.
The table of generated (illustrative) assets is appended in section 4 once produced.

| Output | Source | Type |
|---|---|---|
| `public/images/products/endless-devotion-1` / `-2` | IMG_9463 / IMG_9464 | Real photograph |
| `public/images/products/a-gentle-thought` | IMG_9465 | Real photograph |
| `public/images/products/the-celebration` | IMG_9466 | Real photograph |
| `public/images/products/pure-affection` | IMG_9467 | Real photograph |
| `public/images/products/the-scarlet-affair` | IMG_9468 | Real photograph |
| `public/images/products/lavender-dreams` | IMG_9471 | Real photograph |
| `public/images/products/forever-yours` | IMG_9472 | Real photograph |
| `public/images/products/blush-whisper` | IMG_9473 | Real photograph |
| `public/images/products/sweet-serenity` | IMG_9474 | Real photograph |

## 4. Illustrative (AI-generated) assets

Illustrative images are flagged `isIllustrative` in data, listed here, and shown with an
"Illustrative image" note wherever they represent a purchasable product. They must be replaced
with real photography (or approved by the owner) before production. Briefs:
`docs/design/image-generation-briefs.md`.

_To be completed in Phase 1 when assets are generated._
