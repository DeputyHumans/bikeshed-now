<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Classic, a design system for CVs, cover letters and anything printed: Bikeshed Classic Serif (Charis SIL) for the name and headings, Bikeshed Classic Text (Hanken Grotesk) for everything read, ink and one deep navy on near-white paper, fine rules with a navy hairline under the name, Letter sheets.

## Who reads it

People choosing a design for a CV, a letter or a printed pack, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--rule-weight`), never a literal colour, family or size.
- Keep every vocabulary pair at WCAG AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep it print-first: check US Letter and A4, and keep anything that must survive black-and-white printing out of colour alone. Shadows are for the screen by day; print and the dark scheme drop them, and the band stays deep by night. Nothing moves.
- Keep `effects.css` to its grammar: effect properties and `url()` only to this design's own SVGs. `logo/classic.svg` is a sample seal with no letters, and `graphics/seal-emboss.svg` the same seal pressed over a cover's top edge; keep the pattern's art in the tile's top-right corner, above y 100, never under words.
- Never load a font, image or stylesheet from another site; ship every file in the bundle, with its licence.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why. Nothing confidential belongs in these files: every reader of the design reads them.
