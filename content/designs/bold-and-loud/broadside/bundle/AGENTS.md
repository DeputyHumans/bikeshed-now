<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Broadside, a design system for festival programmes, announcements and one-pagers: extra condensed capitals, a red and a cobalt block split on one hard edge, newsprint, square corners, heavy rules and a manicule. One family, Archivo, at two widths and three weights, renamed.

## Who reads it

People choosing a design for something that must stop a reader, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--gradient-brand`, `--rule-weight`, `--ornament`, `--display-case`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark, and the band's words at 4.5:1 against both inks; by night the band keeps its deep inks and newsprint words. The checks stay at 0 errors and 0 warnings.
- Keep the split hard and out of the words' way: the cobalt cut in from the top edge, a hair of newsprint between the inks, never a blend between red and cobalt.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes that end at rest, `url()` only to this design's own SVGs, and nothing that keeps moving.
- `logo/broadside.svg` is a sample mark with no letters; replace it, and `graphics/broadside-*.svg`, with the team's own.
- Write any text in this design as `VOICE.md` says: never type capitals.

## When you change it

Publish a new version with a one-line note saying what changed and why. Nothing confidential belongs here: every reader of the design reads these files.
