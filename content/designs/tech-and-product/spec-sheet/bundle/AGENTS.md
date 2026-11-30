<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Spec Sheet, a design system for datasheets, delivery notes, quotes and inspection reports from a trade that makes or ships hardware: steel-grey paper, graphite ink, blued-steel covers with a caution-yellow hazard stripe along their top, a yellow top edge on every framed panel, condensed headings and dense tables with tabular figures. Faces: Big Shoulders Display and Red Hat Text, renamed.

## Who reads it

People choosing a design for technical or trade documents, and agents styling them. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--rule-weight`, `--gradient-brand`, `--shadow-*`, `--surface-raised`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep the hazard stripe to the top of covers and bands, inside 12 px, and the yellow edge to framed panels; never put yellow under text or use it as ink on the light page.
- Nothing moves: keep `--motion-enter` and `--motion-ambient` at `none`.
- Keep `effects.css` to its grammar: effect properties and `url()` only to this design's own SVGs.
- `logo/spec-sheet.svg` is a sample mark with no letters; replace it, `graphics/spec-sheet-on-primary.svg` and `graphics/spec-sheet-dark.svg` with the firm's own.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
