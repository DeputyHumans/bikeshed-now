<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Earthen, a design system for what a small studio sends its clients: proposals, quotes and invoices in moss, clay and ochre on oat paper, with soft corners, hand-cut blob shapes behind every cover and a hand-drawn sprig. Faces: Young Serif and Rosario, renamed.

## Who reads it

People choosing a design for a studio's paperwork, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--gradient-*`, `--pattern`, `--ornament`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark, and every cover stop at 4.5:1 with on-primary; the checks stay at 0 errors and 0 warnings.
- Keep the blobs behind headings on covers, never under running text.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes that end at rest, `url()` only to this design's own SVGs. No glow, and nothing that keeps moving.
- `logo/earthen.svg` is a sample mark with no letters; replace it, and `graphics/earthen-*.svg`, with the studio's own.
- Write any text in this design as `VOICE.md` says: exact about money and dates.

## When you change it

Publish a new version with a one-line note saying what changed and why. Nothing confidential belongs here: every reader of the design reads these files.
