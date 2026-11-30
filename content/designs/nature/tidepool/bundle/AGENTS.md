<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Tidepool, a design system for the papers a marine lab hands the public: walk bookings and their invoices, species identification sheets, open-day letters. Bikeshed Tidepool Display (Fredoka, at 500) for titles, headings and lone figures, Bikeshed Tidepool Text (Livvic) for everything read, a coral cover with a rock pool in its corner, sea-glass green for links and figures, sand-white paper.

## Who reads it

People choosing a design for a lab's or a nature centre's public papers, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--rule-weight`), never a literal colour, family or size.
- Keep every vocabulary pair at WCAG AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep coral to covers, title slides and the due panel, and green to links, figures and the first series of a chart. Shadows are for the screen by day; print and the dark scheme drop them, and the band turns deep green by night.
- Keep `effects.css` to its grammar: effect properties and `url()` only to this design's own SVGs. `logo/tidepool.svg` is a sample frond of wrack with no letters; `graphics/rock-pool.svg` and its dark twin draw the pool in the tile's top-right corner, at x 1264 or more and no lower than y 86, never under words.
- Never load a font, image or stylesheet from another site; ship every file in the bundle, with its licence.
- Write any text in this design as `VOICE.md` says: a time and its tide together, common names before Latin ones, no promised sightings.

## When you change it

Publish a new version with a one-line note saying what changed and why. Nothing confidential belongs in these files: every reader of the design reads them.
