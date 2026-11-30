<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Concrete, a design system for a shared commercial kitchen's paperwork: the bench booking rota, the house rules, the cleaning schedule and the monthly bill. Pale concrete paper and charcoal type, heavy headings in Darker Grotesque and plain text in Chivo, both renamed, and formwork as its mark: panel joints, tie-hole pits and one surveyor's level mark sprayed in safety orange in a corner.

## Who reads it

People choosing a design for rotas, notices and bills, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--gradient-*`, `--pattern`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep the orange to the sprayed mark in the pattern's corner, one highlight a page and a chart's third series. No hazard stripes, no stencilled letters, no fine square grid.
- Keep the pattern's art in the tile's top right, above y 260 and clear of its edges, never under words; draw no line on the cover band itself.
- Nothing moves: motion stays `none`.
- Keep `effects.css` to its grammar: effect properties and `url()` only to this design's own SVGs.
- `logo/concrete.svg` is a sample mark with no letters; replace it, `graphics/concrete-dark.svg` and `graphics/concrete-on-primary.svg` with the kitchen's own.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
