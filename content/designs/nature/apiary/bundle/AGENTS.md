<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Apiary, a design system for a working apiary's paperwork: the honey price card at the farm gate, the hive inspection reports left for a grower, the pollination rental invoice and the harvest newsletter. Covers are clover honey with a broken piece of honeycomb hanging in their top right, sheets lie on a pale honey desk, and the accent is propolis, a brown nearly as dark as the ink. Faces: Bevan and Gelasio, renamed.

## Who reads it

People choosing a design for a beekeeper's, a grower's or a farm's documents, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--gradient-*`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep the comb to a cover's top right corner, a broken piece with firm walls and flat fills, never a full sheet of cells, never circles, never a glow, never under a word.
- Draw no bees, drips or extra hexagons: the comb and the skep are the only drawings.
- Keep propolis for links, one action and a figure, and keep a link's underline: propolis is too close to the ink to tell a link by colour. Keep running text and a deck's headings out of Bevan.
- Keep motion to the one entrance; nothing loops or drifts.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs.
- `logo/apiary.svg` is a sample mark with no letters; replace it and its forms in `graphics/` with the apiary's own.
- Write any text in this design as `VOICE.md` says: the hive, the orchard and the dates first, weights in grams, no health claims, no promises about a crop and no bee puns.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
