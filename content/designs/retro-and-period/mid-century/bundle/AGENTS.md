<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Mid-Century, a design system for a shop that restores mid-century furniture: provenance cards, restoration quotes, delivery bookings and invoices. Bikeshed Mid-Century Display (Fjalla One) for headlines and figures, Bikeshed Mid-Century Text (Josefin Sans) for everything read, atomic teal covers with boomerangs and an atom in the corner, harlequin diamonds on the desk, walnut for links on a warm cream.

## Who reads it

Buyers of restored pieces, at home or on the shop floor, and agents writing or styling those papers. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--rule-weight`), never a literal colour, family or size.
- Keep every vocabulary pair at WCAG AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep the boomerangs of `graphics/boomerangs.svg` in the tile's top right, x 1180 and over, y 290 and under, never under words, and never add starbursts. Keep the diamonds in `--gradient-surface` translucent, two bands at 60 and -60 degrees.
- Keep `effects.css` to its grammar: effect properties and `url()` only to this design's own SVGs. `logo/mid-century.svg` is a sample sideboard with no letters; replace it with the shop's own mark.
- Give every piece its maker, year, timber and dimensions, and list every repair. Write as `VOICE.md` says.
- Never load a font, image or stylesheet from another site; ship every file in the bundle, with its licence.

## When you change it

Publish a new version with a one-line note saying what changed and why. Nothing confidential belongs in these files: every reader of the design reads them.
