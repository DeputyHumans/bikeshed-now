<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Spinnaker, a design system for a sail loft and for anybody who makes a thing to measure: measurement sheets, repair tickets, price lists and a small site. The poster's cover is one striped sail full of wind, hung across the top of the page, and the pointer blows on it; a document's cover is a pale sky with the corner of the sail sewn down to its ring, and a zigzag seam runs under its title. Faces: Fugaz One and Source Sans 3, renamed.

## Who reads it

People choosing a design for a workshop, a maker or a boat, and agents making their documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## What each file is for

Start with `poster.html`: it is the author's own page made in this design, and every piece on it is a folder you can copy. Link `_design/design.css` first, then the piece's own stylesheet, and keep `assets/` beside `components/`.

- `poster.html`: the sail and the papers in use, for an invented loft. `assets/poster.css` lays out that page alone; take the components, not this.
- `components/sail/`: a sail in a steady breeze. `sail.html` is the markup, `sail.css` everything it needs to be seen, and `sail.js` an optional extra that lets it be blown about: by a pointer that moves, by a press, or on its button by Space, Enter and the arrow keys. The script needs no address: it draws the sail itself. It uses WebGL 2 in the reader's own browser, loads nothing and sends nothing. Without it, and with reduced motion, the picture is the whole of it. The picture is clear round the sail, so put it on a pale sky; on a dark one the light through the cloth looks wrong. Set a title below the sail, in the lowest third. In a strong gust the cloth comes down a little farther than the picture shows.
- `components/sail-sheet/`: one sail, two to eight measurements. The drawing is an SVG in the page: each gore is a path with the class `a`, `b` or `c`, and `--cloth-a`, `--cloth-b` and `--cloth-c` on the article change its colours. Put the same letter on the drawing and in the table. The drawing has one scale, 13.6 units to the foot, and a leech is measured along its curve. The area is a leech times the sum of the foot and four half heights, over six, so work it out again when a length changes.
- `components/repair-ticket/`: one sail, one to six jobs. Each job has a number on the drawing, a `circle` with a `text`, and the list numbers itself in the same order. Move the circles to where the jobs are. The last figure is the sum.
- `components/price-list/`: three to seven lengths of boat by three kinds of sail, then two short panels. Keep the prices rising down each column, or say why one does not.
- `assets/sail.webp`: the sail, 2400 by 1148, clear round the edge. Its top is cut off square because it goes at the top of a page. Never hang it lower.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--shadow-*`, `--gradient-*`, `--logo`), never a literal colour, family or size. The cloth, its thread and tape, and the steel of a ring are the only literal colours allowed, because they are materials.
- Keep every vocabulary pair at AA (4.5:1) in light and dark. The sky takes navy type by day and white by night, so use `--color-on-band` and never either one by name. The poster's own cover is the exception: it is a day sky by night too, and keeps its navy.
- A cover's corner is `graphics/sail-corner.svg`, with `graphics/sail-corner-dark.svg` by night. It is drawn for the sky, so leave it off a pale page. The rule under a title is `graphics/zigzag-seam.svg`, with `graphics/zigzag-seam-dark.svg` by night, and goes on any page. Keep the pattern's art inside the tile's top-right 208 px.
- The display face has one weight, 400, and is slanted already: never ask for bold or italic, never set it in capitals, and never below 20 px. The text face runs from 400 to 700, with an italic at 400. Never ask for more.
- The papers print on US Letter and hold at margins of 0.4 to 0.75 in.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs. `logo/spinnaker.svg` is a sample mark with no letters; replace it, `graphics/spinnaker-dark.svg`, `graphics/spinnaker-on-primary.svg` and `graphics/spinnaker-on-primary-dark.svg` with the loft's own.
- Name the source of every picture you add in `CREDITS.md`.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
