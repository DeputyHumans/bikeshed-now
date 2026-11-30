<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Guilloché, a design system for a watch workshop's documents: service quotations, timing certificates, restoration reports and invoices. Covers are a salmon dial engraved in a hobnail lattice, with a minute track in the corner and a blued steel hand for a mark; pages are warm white paper with blued steel links and figures. Faces: Libre Bodoni and Alegreya Sans, renamed.

## Who reads it

People choosing a design for a workshop's paperwork, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--gradient-*`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark, and dial ink at 6:1 over every part of the lattice; the checks stay at 0 errors and 0 warnings.
- Keep the lattice diagonal, tone on tone and in the salmon's own range; keep it to covers and the bench, never under running text.
- Keep the minute track's art in the tile's top-right corner, within x 1360 to 1600 and y 0 to 240, opaque, so it never meets a title and survives half strength.
- Set lone figures in the display face and columns of figures in the text face's tabular figures; give a rate its sign and unit.
- Keep motion to the one fade; nothing loops.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs. `logo/guilloche.svg` is a sample hand with no letters; replace it, `graphics/guilloche-on-primary.svg` and `graphics/guilloche-dark.svg` with the workshop's own mark.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
