<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Earthen, a design system for studios and agencies: proposals, quotes, invoices and case studies in clay, moss and ochre on oat paper, with soft corners, a hand-drawn sprig and pebbles. Faces: Young Serif and Nunito, renamed.

## Who reads it

People choosing a design for what a studio sends its clients, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--gradient-*`, `--shadow-*`, `--ornament`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark, and every brand-ground stop at 4.5:1 with on-primary; the checks stay at 0 errors and 0 warnings.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs.
- `logo/earthen.svg` is a sample mark with no letters; replace it, and `graphics/earthen-on-primary*.svg`, with the studio's own.
- Write any text in this design as `VOICE.md` says: exact about money and dates.

## When you change it

Publish a new version with a one-line note saying what changed and why. Nothing confidential belongs here: every reader of the design reads these files.
