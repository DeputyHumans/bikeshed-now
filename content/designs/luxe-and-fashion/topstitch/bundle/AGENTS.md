<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Topstitch, a design system for a jeans workshop's documents: fitting records, cloth and thread orders, repair tickets and invoices. Every rule is copper topstitching (dashed, 2 px); covers are washed indigo cloth with the white selvedge and its red thread down the right edge; the mark is a paper pattern piece. Faces: Anybody (semi-condensed) and Libre Franklin, renamed.

## Who reads it

People choosing a design for a workshop's paperwork, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--rule-weight`, `--rule-style`, `--gradient-*`, `--logo`), never a literal colour, family or size; draw every rule through `--rule-weight` and `--rule-style` so it stays stitched.
- Keep every vocabulary pair at AA (4.5:1) in light and dark, and white type at 4.5:1 over every part of a cover; the checks stay at 0 errors and 0 warnings.
- Keep the selvedge to the right edge of a cover and of the cutting table, and the yoke seam's art in the tile's top-right corner, from x 1140 and above y 120, opaque.
- Never draw a back-pocket stitch shape or name another maker.
- Keep motion to the one fade; nothing loops.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs. `logo/topstitch.svg` is a sample mark with no letters; replace it, `graphics/topstitch-on-primary.svg` and `graphics/topstitch-dark.svg` with the workshop's own.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
