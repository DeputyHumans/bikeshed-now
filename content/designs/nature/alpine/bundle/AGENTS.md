<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Alpine, a design system for the papers of a mountain hut and its guides: hut bookings and their bills, route descriptions, conditions bulletins and kit lists. Bikeshed Alpine Display (Barlow Condensed) for names and headings, Bikeshed Alpine Text (Barlow) for everything read, slate ink and one summit red on snow-white paper, and the corner of a contour map on every cover.

## Who reads it

People choosing a design for a hut's or a guide's papers, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--rule-weight`), never a literal colour, family or size.
- Keep every vocabulary pair at WCAG AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Summit red marks one thing per page: a link, the turn-back time or the amount due. Never a block of colour, and never the only sign of a warning.
- Keep it print-first: check US Letter and A4 and black-and-white printing. Shadows are for the screen by day; print and the dark scheme drop them, and the band turns to its deep night colour by night.
- Keep `effects.css` to its grammar: effect properties and `url()` only to this design's own SVGs. `logo/alpine.svg` is a sample mark with no letters; `graphics/contours.svg` is the map in a cover's corner. Keep the map's art in the tile's top-right corner, above y 120, never under words, and its lines closed where the ground closes them.
- Never load a font, image or stylesheet from another site; ship every file in the bundle, with its licence.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why. Nothing confidential belongs in these files: every reader of the design reads them.
