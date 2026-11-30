<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Letterpress, a design system for a hand press's own paperwork: proofs, estimates, stationery orders and invoices on bright cotton paper in two inks, black and vermilion, with a fat display face for titles, a book face for reading, and every card, sheet and slide pressed into the paper. Faces: Abril Fatface and Crimson Pro, renamed.

## Who reads it

People choosing a design for printed matter and its paperwork, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--gradient-*`, `--shadow-*`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark, and the black words on the vermilion solid at 4.5:1 on its deeper end; the checks stay at 0 errors and 0 warnings. Vermilion is close to that line on the paper, so never darken the paper or tint a panel under vermilion type.
- Let panels sit in the paper by the impression in `--shadow-2`; never add a border, a tint or an ornament under a heading.
- Keep `effects.css` to its grammar: effect properties, `url()` only to this design's own SVGs. No glow, no pattern, no ornament, and no motion: this design has motion 0.
- `logo/letterpress.svg` is a sample mark with no letters; replace it, and `graphics/letterpress-*.svg`, with the press's own.
- Write any text in this design as `VOICE.md` says: courteous, exact about paper, ink and dates, and nothing printed before the proof.

## When you change it

Publish a new version with a one-line note saying what changed and why. Nothing confidential belongs here: every reader of the design reads these files.
