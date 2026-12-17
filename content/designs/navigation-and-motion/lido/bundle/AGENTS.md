<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Lido, a design system for an open-air pool's documents: season passes, timetables, and the board by the gate. Covers are pool aqua under a row of painted cubicle doors; a week is drawn as swimming lanes with rope between them; the site's menu opens by sliding the whole page aside from the water underneath. Faces: Hammersmith One and Wix Madefor Text, renamed.

## Who reads it

People choosing a design for a pool's paperwork or its site, and agents making either. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## What each file is for

Start with `poster.html`: it is the author's own page made in this design, and every piece on it is a folder you can copy. Link `_design/design.css` first, then the piece's own stylesheet, and keep `assets/` beside `components/`.

- `poster.html`: the whole system in use, for an invented pool. `assets/poster.css` lays out that page alone; take the components, not this.
- `components/navigation/`: the menu under the page. `menu.html` is the markup, `menu.css` everything it needs to open and close, `menu.js` an optional extra that keeps the Tab key inside, closes it after a link on the same page, gives the keyboard back to the button, or to the place that was chosen, and lets a finger push the page back. Put everything except the menu in one `.push-page` directly inside `body`, and the menu straight after it: the wrapper is what moves.
- `components/doors/`: a row of doors. `is-coral`, `is-yellow` and `is-blue` paint them, and `is-taken` puts somebody behind one.
- `components/board/`: the one figure people check daily, when it was read, and three facts.
- `components/timetable/`: a week of sessions as lanes. Give each session its `data-days` too, because a phone shows those in place of the columns.
- `components/season-pass/`: a numbered door and the swimmer it belongs to; the door's colour is the kind of pass.
- `assets/water.svg` and `assets/water-dark.svg`: light on the bottom of the pool, by day and by night, repeating every 480 by 640 px.
- `assets/door-coral.svg`, `assets/door-yellow.svg`, `assets/door-blue.svg`, and the same three with `-dark` in the name (`assets/door-coral-dark.svg`, `assets/door-yellow-dark.svg`, `assets/door-blue-dark.svg`): one painted door each, 120 by 800, shown from the top; the number goes in the clear place between the louvres and the boards.
- `assets/feet.svg` and `assets/feet-dark.svg`: two bare feet, for the gap under a door.
- `assets/reflection.svg` and `assets/reflection-dark.svg`: four doors on the water, coral, yellow, ultramarine, coral; stretch it to the width of the row above it.
- `assets/lane.svg`, `assets/lane-dark.svg` and `assets/lane-water.svg`: a lane rope that repeats every 48 px, for the page by day, by night, and on the water.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--shadow-*`, `--gradient-*`, `--logo`), never a literal colour, family or size. `--color-buoy`, `--color-water` and `--color-paving` are this design's own; give each a fallback in a page another design may dress.
- Keep every vocabulary pair at AA (4.5:1) in light and dark; type on the aqua is `--color-on-band`, dark by day and pale by night.
- Keep words off the light on the water: they sit on the plain `--color-water`. Keep the pattern's art in the tile's top-right, above 112 px and right of 1128 px.
- Never set the display face bold or italic; it has one weight, and a browser would fake both.
- Keep the menu to six links, and whole with no script. Nothing moves by itself.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs. `logo/lido.svg` is a sample mark with no letters; replace it, `graphics/lido-on-primary.svg` and `graphics/lido-dark.svg` with the pool's own.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
