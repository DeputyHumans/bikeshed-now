<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Earthen, a design system for what a small studio sends its clients: proposals, quotes and invoices in moss, clay and ochre on oat paper, with soft corners, a corner of a planting plan cut from paper on every cover and an avenue of canopies between its parts. Faces: Young Serif and Rosario, renamed.

## Who reads it

People choosing a design for a studio's paperwork, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--gradient-*`, `--pattern`, `--ornament`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark, and every cover stop at 4.5:1 with on-band; the cover stays deep moss by night too. The checks stay at 0 errors and 0 warnings.
- Keep the planting plan in the top right corner of its tile, beside a cover's logo and never under its words; keep the tile's bottom right clear.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes that end at rest, `url()` only to this design's own SVGs. No glow, and nothing that keeps moving.
- `logo/earthen.svg` is a sample mark with no letters; replace it, and `graphics/earthen-*.svg`, with the studio's own.
- Write any text in this design as `VOICE.md` says: exact about money and dates.

## When you change it

Publish a new version with a one-line note saying what changed and why. Nothing confidential belongs here: every reader of the design reads these files.
