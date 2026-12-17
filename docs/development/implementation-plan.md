# Implementation plan

The phases come from §41 of the
[master implementation prompt](../requirements/master-implementation-prompt.md). The status
column reflects what exists in the repository. It is **not** a statement that the work has been
tested or verified; the live record of what has been checked, and the current continuation point,
is [progress](progress.md).

| Phase | Scope                   | Status in the repository                                                                                                                         |
| ----- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0     | Discovery and planning  | Done: audit, project guide, asset inventory, technical decisions, Monime review                                                                  |
| 1     | Foundation              | Built: tooling, design tokens, fonts, image preparation, UI primitives, layouts                                                                  |
| 2     | Homepage                | Built                                                                                                                                            |
| 3     | Catalogue               | Built: data model, seed catalogue, filters, search, product pages, favourites, bag                                                               |
| 4     | Interactive experiences | Built: flower finder, bouquet builder, custom requests and quotations                                                                            |
| 5     | Checkout                | Built: details, delivery and collection rules, pricing, deposit engine, payment choice                                                           |
| 6     | Payments and orders     | Built with simulated payments: state machine, provider interface, ledger, tracking, refunds                                                      |
| 7     | Administration          | Built: dashboard areas, settings, reports, audit log, demo control panel                                                                         |
| 8     | Content and engagement  | Built: flower guide, journal, reviews, information pages, draft policies, SEO foundations                                                        |
| 9     | Quality assurance       | **In progress**: unit tests exist; integration, end-to-end and accessibility suites are being written; performance and visual passes outstanding |
| 10    | Presentation readiness  | **In progress**: documentation and demo guide written; final verification outstanding                                                            |

## Commits

| Commit    | Contents                                                                            |
| --------- | ----------------------------------------------------------------------------------- |
| `7b704e8` | Project structure and documentation skeleton                                        |
| `b954698` | Master specification, project guide, phase 0 audit                                  |
| `113d84e` | Foundation, domain engines, demo data, storefront catalogue                         |
| `73b051a` | Checkout, payments, order tracking, flower finder, bouquet builder, owner dashboard |
| `774c4de` | Bouquet builder, customer accounts, private photo routes                            |

## Remaining for the MVP definition of done (spec §42)

1. Finish and run the integration, end-to-end and accessibility suites; fix what they find.
2. Manual pass at phone, tablet and desktop widths, including the journeys listed as not yet
   verified in [progress](progress.md).
3. Accessibility and performance checks; record results.
4. `pnpm check` and `pnpm build` on the final commit.
5. Reset the demo data and rehearse the [demo guide](../demo-guide.md).
6. Final handover report (spec §43).

## After the MVP

Work needed before real use is listed in
[production readiness](../deployment/production-readiness.md); later ideas are in the
[roadmap](../requirements/future-roadmap.md).

## How to work through a phase

1. Read `CLAUDE.md`, [progress](progress.md) and the relevant specification sections.
2. Put rules in a pure domain module with tests first; then the service; then actions and UI.
3. Check the feature in the browser at phone and desktop widths.
4. Run `pnpm check` and `pnpm build`.
5. Update [progress](progress.md) and any affected document.
