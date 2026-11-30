<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Assay, a design system for a contract testing lab's documents: assay reports with plate maps and dose curves, study quotations, sample submission forms and invoices. Covers are crystal violet with the corner of a 96-well plate stepping from deep stain to clear; the same dilution runs in twelve steps along the top of the desk under every sheet. Faces: Geologica and Be Vietnam Pro, renamed.

## Who reads it

People choosing a design for a lab's reports, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--gradient-*`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark, and white type at 4.5:1 over the whole band; the checks stay at 0 errors and 0 warnings.
- Give every value its unit and, where there is one, its uncertainty; never round a result to flatter it.
- Keep every step of the dilution in crystal violet's own hue; keep the plate corner's art in the tile's top-right corner, from x 1170 and above y 95, crisp and gridded, with no row letters or column numbers.
- Keep motion to the one rise; nothing loops.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs. `logo/assay.svg` is a sample mark with no letters; replace it, `graphics/assay-on-primary.svg` and `graphics/assay-dark.svg` with the lab's own.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
