<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Groovy, a design system for a roller rink's papers: session times, skate-school letters, party bookings and their invoices. Bikeshed Groovy Display (Shrikhand), a heavy rounded script, for covers, headings and lone figures; Bikeshed Groovy Text (Kanit) for everything read; burnt orange, harvest gold and chocolate on cream; the three-colour wave in the corner of every cover and across the desk's corner.

## Who reads it

Skaters and parents, on a phone or on paper, and people choosing a design for a rink, a skate school or a family venue, with agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--rule-weight`), never a literal colour, family or size.
- Keep every vocabulary pair at WCAG AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep the script to headings, covers and lone figures; running text, tables and captions stay in the text face.
- Write every amount with two decimals: the text face has no tabular figures, so prices line up on their point.
- Keep the second `@font-face` of Bikeshed Groovy Display in `fonts/fonts.css`: it gives the script Kanit Black Italic's figures, dollar and per cent sign, because the script's own 0 and 1 read as O and I. Keep the hyphen out of every Kanit subset: Kanit's reads as a dash, so the fallback draws it.
- Keep `effects.css` to its grammar: effect properties and `url()` only to this design's own SVGs. `logo/groovy.svg` is a sample skate with no letters; `graphics/wave.svg` is the wave, kept in the tile's top right corner, right of x 1180 and above y 100, never under words.
- Never load a font, image or stylesheet from another site; ship every file in the bundle, with its licence.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why. Nothing confidential belongs in these files: every reader of the design reads them.
