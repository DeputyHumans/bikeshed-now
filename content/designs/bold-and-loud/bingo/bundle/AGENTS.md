<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Bingo, a design system for a community hall's bingo nights: session cards, prize lists, the caller's sheet of calls and the hall-hire invoice. Covers are dabber green with translucent ink blots and a corner of a dabbed ticket; the desk under every sheet carries the same blots in its corners. Faces: Titan One and Plus Jakarta Sans, renamed.

## Who reads it

People choosing a design for a club's or a hall's documents, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--gradient-*`, `--pattern`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep the blots in greens on covers and the desk, in a corner or across a cover's foot, never under body text; keep the ticket in the cover's top right.
- Keep the called number in display-md, and keep running text out of the display face.
- Keep motion to the one entrance; nothing loops or drifts.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs.
- `logo/bingo.svg` is a sample mark with no letters; replace it and its three forms in `graphics/` with the club's own.
- Write any text in this design as `VOICE.md` says: the fun is in the calls' names, never in a prize or a price.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
