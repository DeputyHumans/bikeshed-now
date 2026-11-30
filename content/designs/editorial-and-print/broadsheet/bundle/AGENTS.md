<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Broadsheet, a design system for newsletters, bulletins, reports and notices that should read like a newspaper: Bikeshed Broadsheet Display (Old Standard TT) for headlines, Bikeshed Broadsheet Text (PT Serif) for everything read, covers on newsprint under a heavy masthead rule, press black and one dull red, half-point hairline rules between columns, and the dateline strip under a section's heading.

## Who reads it

People choosing a design for a newsletter, a bulletin or a printed report, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--rule-weight`, `--ornament`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep it flat and square: no shadows, no rounded boxes, a box is a ruled box. Nothing moves.
- Keep the red to a kicker, links and one figure a page; never a headline. Keep the masthead rule on covers in `--gradient-brand`.
- Keep the dateline's words in the document as text; the dateline strip is lines only.
- Keep `effects.css` to its grammar: effect properties and `url()` only to this design's own SVGs. `logo/broadsheet.svg` is a sample mark with no letters; replace it and its two variants in `graphics/` with the paper's own.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
