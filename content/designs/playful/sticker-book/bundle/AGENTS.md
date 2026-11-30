<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Sticker Book, a design system for a daycare's notes home, trip permission slips, packing lists and fees invoices, read by the parents and carers of under-fives: bubblegum covers with stickers pressed along their top corner, round chunky headings over an open, friendly text face, and every card, sheet and slide cut out like a sticker with a thick white border and a soft lift. Faces: Baloo 2 and Gantari, renamed.

## Who reads it

People choosing a design for a daycare's or a nursery's paperwork, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--gradient-*`, `--shadow-*`, `--surface-raised`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark, plum on every stop of the bubblegum band and pale pink on every stop of the night band; the checks stay at 0 errors and 0 warnings.
- Keep the die-cut border white and thick by day and a lighter plum ring by night, with one soft lift from above, never a hard offset, a coloured glow or a hairline frame; the border is a card's only edge.
- Keep the stickers of `--pattern` in the tile's top right, above y 110, so they never sit under a word.
- Keep motion to the one press; nothing loops or drifts.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs.
- `logo/sticker-book.svg` is a sample mark with no letters; replace it, `graphics/sticker-book-on-primary.svg` and `graphics/sticker-book-dark.svg` with the daycare's own.
- Write any text in this design as `VOICE.md` says. Use made-up first names only, never a real child's.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
