<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Gingham, a design system for a small preserves kitchen's paperwork: batch lists, jar-label proofs, stockists' orders and invoices. Covers are apricot with the corner of a woven gingham check in their top right, the desk under every sheet is the same check small and faint, and the one accent is damson. Faces: Corben and Faustina, renamed.

## Who reads it

People choosing a design for a kitchen's or a food maker's documents, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--gradient-*`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep the check one colour on cream, apricot stripes crossing at 0 and 90 degrees, in a cover's top right corner and on the desk, never under a word and never in black or grey.
- Keep damson for links, one action and a figure; keep running text out of Corben.
- Keep motion to the one entrance; nothing loops or drifts.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs.
- `logo/gingham.svg` is a sample mark with no letters; replace it and its three forms in `graphics/` with the kitchen's own.
- Write any text in this design as `VOICE.md` says: the fruit first, weights in grams, no health claims.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
