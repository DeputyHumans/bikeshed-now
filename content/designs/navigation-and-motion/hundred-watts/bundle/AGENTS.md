<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Hundred Watts, a design system for a community radio station's documents: schedules, show notes, pledge letters and a site run by volunteers. Covers are a mixing desk's grey-green steel with knobs and faders, the week is written on strips of tape, and the menu pushes the whole page down to show a dark strip behind it. Faces: Radio Canada Big and B612, renamed.

## Who reads it

People choosing a design for a station, a club or anything volunteers keep going, and agents making their documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## What each file is for

Start with `poster.html`: it is the author's own page made in this design, and every piece on it is a folder you can copy. Link `_design/design.css` first, then the piece's own stylesheet, and keep `assets/`, `graphics/` and `logo/` beside `components/`.

- `poster.html`: the whole system in use, for an invented station. `assets/poster.css` lays out that page alone; take the components, not this.
- `components/navigation/`: the button, and the strip behind the page. `menu.html` is the markup, `menu.css` everything it needs to open and close, `menu.js` an optional extra that keeps the Tab key inside, moves along the places with the arrows, closes it after a link on the same page, and gives the keyboard back to the button, or to the place that was chosen. Put the whole page in one element with the class `desk-page`, and put the button and then the menu before it, first inside `body`, so a keyboard meets them before the page. Give the popover and its buttons the same id. Use three groups of two to four places, set `--places` on each to how many it has, and `--desk-rows` on `:root` to the most any of them has; how far the page moves follows from that. Nothing inside `desk-page` can stay fixed to the window while the menu is open. Leave the top-right corner of the page clear, 180 by 80 px.
- `components/schedule/`: the week. On each show set `--from`, the day it starts on with Monday as 1, and `--days`, how many it runs, and give it one of `is-talk`, `is-music` and `is-live`, with the same kind written in its `em`. Keep the shows in the order of the day, a row to a time of day, and say the days and hours in the strip as well, with no-break spaces inside the hours.
- `components/show-notes/`: one show by the minute. `is-said` marks talk, so what was played stands out. The knob takes the colour of the kind of show: yellow for talk, blue for music, red for live. Add `is-wide` to let the list run in two columns across a wide page.
- `components/pledge-letter/`: a letter with a meter down its side, or across its top on a phone. `--lit` is how many of the thirty lights are on; work it out from the sum beside it, and change both together. The bill must add up to the goal.
- `assets/cap-bone.webp`, `assets/cap-yellow.webp`, `assets/cap-blue.webp`, `assets/cap-ink.webp`, `assets/cap-red.webp`: a fader's cap on clear ground, 270 by 378, seen from above with its shade to the right. The cap itself is a little over half as wide as its file.
- `assets/knob-bone.webp`, `assets/knob-bone-left.webp`, `assets/knob-bone-right.webp`, `assets/knob-yellow.webp`, `assets/knob-yellow-left.webp`, `assets/knob-yellow-right.webp`, `assets/knob-blue.webp`, `assets/knob-blue-left.webp`, `assets/knob-blue-right.webp`, `assets/knob-ink.webp`, `assets/knob-ink-left.webp`, `assets/knob-ink-right.webp`, `assets/knob-red.webp`, `assets/knob-red-left.webp`, `assets/knob-red-right.webp`: a knob on clear ground, 288 by 288, pointing straight up, to the left and to the right. Turn a knob by taking another file, never with CSS, or its light and shade turn with it.
- `assets/screw.webp`: a screw for the corner of a panel, 108 by 108.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--shadow-*`, `--gradient-*`, `--logo`), never a literal colour, family or size. `--color-desk` and `--color-on-desk` are this design's own; give each a fallback in a page another design may dress.
- Keep every vocabulary pair at AA (4.5:1) in light and dark. The desk paint takes near-black type by day and pale type by night, never white by day.
- A cover's corner is `graphics/fader-corner.svg`, with `graphics/fader-corner-dark.svg` by night, and the rule under a title is `graphics/fader-rule.svg` and `graphics/fader-rule-dark.svg`. Keep the pattern's art inside the tile's top-right 208 px.
- The display face has one weight, 700, and no italic. The text face has 400 and 700, each with an italic. Never ask for anything between.
- A colour on the schedule or the meter never stands alone: the words on it or beside it say the same.
- Keep the menu whole with no script.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs. `logo/hundred-watts.svg` is a sample mark with no letters; replace it, `graphics/hundred-watts-dark.svg`, `graphics/hundred-watts-on-primary.svg` and `graphics/hundred-watts-on-primary-dark.svg` with the station's own.
- Name the source of every picture you add in `CREDITS.md`.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
