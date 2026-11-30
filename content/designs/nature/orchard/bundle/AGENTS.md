<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Orchard, a design system for a cider maker's papers: picking calendars, tasting sheets, barrel orders and invoices. Bikeshed Orchard Display (Vollkorn) for titles and figures, Bikeshed Orchard Text (Overpass) for everything read, flush red and ink on straw-tinted paper, a russet cover with a fruiting bough in its corner, and a desk the colour of cider.

## Who reads it

People choosing a design for an orchard's or a cider maker's documents, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--rule-weight`), never a literal colour, family or size.
- Keep every vocabulary pair at WCAG AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep the flush red for figures, links and the mark, and the cider amber out of text on paper. Keep anything a printout must carry out of colour alone.
- Keep `effects.css` to its grammar: effect properties and `url()` only to this design's own SVGs. `logo/orchard.svg` is a sample mark, an apple halved from stalk to eye with no letters; `graphics/branch.svg` is the bough, whose art stays at x 1200 and over and above y 100 of its tile, never under words; the two windfalls on the desk are `--gradient-surface`, beside the sheet, never under it.
- Never load a font, image or stylesheet from another site; ship every file in the bundle, with its licence.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why. Nothing confidential belongs in these files: every reader of the design reads them.
