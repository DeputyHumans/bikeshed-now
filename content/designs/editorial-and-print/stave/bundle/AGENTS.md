<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Stave, a design system for an amateur choir's or orchestra's papers: rehearsal schedules, part lists, score-hire agreements, the order of works for a concert and members' subscription invoices. Cream paper over a desk ruled in staves of five hairlines, a gilt stave and bass clef in the corner of every first page and cover, plum covers like the choir's robes. Faces: Sorts Mill Goudy and Cardo, renamed.

## Who reads it

People choosing a design for a choir's or an orchestra's paperwork, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--rule-weight`, `--gradient-*`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Give every rehearsal its day, date, start, end and place; set titles of works in italic.
- Keep the desk's staves in groups of five with a gap, and only on the desk; keep the corner stave's art in the tile's top-right corner, from x 1150 and above y 110.
- Keep motion to the one fade; nothing loops.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs. `logo/stave.svg` is a sample mark with no letters; replace it, `graphics/stave-on-primary.svg` and `graphics/stave-dark.svg` with the society's own.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
