# Image guidelines

How photographs are sourced, prepared, labelled and shown. The file-by-file record is the
[asset inventory](asset-inventory.md); prompts for generated images are in the
[image generation briefs](image-generation-briefs.md). Specification: §5 and §8 of the
[master implementation prompt](../requirements/master-implementation-prompt.md).

## Sources

| Kind         | Location                 | Tracked in git | Rule                                                                  |
| ------------ | ------------------------ | :------------: | --------------------------------------------------------------------- |
| Originals    | `mels reference images/` |       No       | The owner's photographs. **Read-only.** Never edited, never committed |
| Illustrative | `assets/illustrative/`   |      Yes       | AI-generated sources. Resized only                                    |
| Derivatives  | `public/images/**`       |      Yes       | Produced by the preparation script; what the site serves              |
| Mockups      | `docs/design/mockups/**` |      Yes       | Art direction only. **Never embedded in the product**                 |

## Non-negotiable rules

1. **Owner approval.** Every original needs the owner's approval before any public deployment.
   That approval has not been recorded yet.
2. **Watermarks stay.** The owner's "@ Mels'" overlays are never retouched out. A crop may
   include or exclude a watermark; it is never edited away.
3. **Illustrative means labelled.** AI-generated images are flagged in data (`isIllustrative`)
   and shown with the "Illustrative" tag. They are never presented as photographs of real stock.
4. **No remote images.** Nothing is hot-linked; all images are local files.
5. **No stock photographs standing in for products.** Where there is no image, the designed
   placeholder is shown.
6. **No private uploads in `public/`.** Customer reference photographs and finished-bouquet
   photographs are stored privately and served through authorised routes
   (see [security requirements](../security/security-requirements.md#uploads)).

## Preparation pipeline

`pnpm images:prepare` runs `scripts/images/prepare.ts` over the manifest in
`scripts/images/manifest.ts`. It is deterministic and non-destructive: it only writes to
`public/images/**` and to `src/data/image-index.json`.

| Job kind       | Source                               | Processing                                                                                             |
| -------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `reference`    | An original screenshot (1290 × 2796) | Crop to the photograph (a 4:5 window on the bouquet, or a detail crop), optional 180° rotation, resize |
| `illustrative` | A file in `assets/illustrative/`     | Optional centre-crop to a target aspect ratio, resize                                                  |

Output is WebP at quality 82. Sources that are missing are **skipped and reported**, not treated
as errors.

### Current state of the image set

At the time of writing `src/data/image-index.json` lists **20 derivatives**: ten product
photographs cropped from the owner's originals, nine detail crops of those same photographs used
for the flower guide, the journal and the about page, and one illustrative hero image. Only the
hero source is present in `assets/illustrative/`; the other illustrative jobs in the manifest
(additional products, extras, occasions and replacements for the detail crops) are skipped
because their sources have not been supplied. Wherever no derivative exists — extras, occasions
and several products — the site shows the placeholder panel.

Earlier planning notes describe a fuller set of illustrative images; the manifest and index are
the accurate record.

## How availability and labelling work

- The script writes `src/data/image-index.json`: each available derivative and whether it is
  illustrative. An output is illustrative only if it was produced from a file in
  `assets/illustrative/`.
- The demo seed (`src/db/seeds/images.ts`) resolves each image through that index. If the
  preferred derivative is missing it uses a named fallback, and otherwise stores an empty path.
- The `is_illustrative` columns on products, product images, occasions, flowers, extras and
  articles are set from the index. A row with no image at all is also marked illustrative.
- In the interface, `Photo` renders the botanical placeholder for an empty path, and
  `IllustrativeTag` marks illustrative images.

After adding or replacing a source: run `pnpm images:prepare`, commit the new derivatives and the
updated index, reset the demo data, and update the [asset inventory](asset-inventory.md).

## Formats and sizes

| Use                  | Aspect      | Output width                                             |
| -------------------- | ----------- | -------------------------------------------------------- |
| Product photograph   | 4:5         | 1200px (illustrative); reference crops are sized per job |
| Hero                 | as supplied | 1600px                                                   |
| Journal and about    | 3:2         | 1400–1600px                                              |
| Flower guide, extras | 1:1         | 800–1000px                                               |
| Occasions            | 4:5         | 1000px                                                   |

Delivery uses `next/image`: AVIF and WebP, responsive `sizes`, widths from 360 to 1920
(`next.config.ts`). Set `priority` only on the image most likely to be the largest above the fold.

## Alternative text

- Describe what is in the photograph: flowers, colours, wrapping. The seeded product images have
  written descriptions of this kind.
- Do not start with "image of". Do not stuff keywords.
- Purely decorative imagery gets an empty `alt`.
- The placeholder panel still needs a meaningful label for the product it stands in for.

## Photography direction (for future shoots or generation)

Consistent with the owner's existing photographs: natural light, the bouquet as the subject,
simple real settings, true-to-life colour, portrait orientation with room to crop to 4:5. Avoid
heavy filters, props that compete with the flowers, and text baked into the image. Generated
images must follow the [briefs](image-generation-briefs.md) and must not imitate the owner's
watermark or imply a real arrangement that the shop has made.

## Uploaded photographs

Customer reference images and finished-bouquet photographs are a separate path
(`src/lib/uploads`): JPEG, PNG or WebP up to 5 MB, verified by content, re-encoded to WebP at a
maximum of 1600px with metadata removed, stored outside `public/`. They never enter the catalogue
or the committed image set.
