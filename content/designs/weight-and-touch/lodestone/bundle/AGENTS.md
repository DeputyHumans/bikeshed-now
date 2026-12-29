<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Lodestone, a design system for a physics tutor and for anybody who teaches one person at a time: worksheets, progress notes, the bill for a run of lessons and a small site. The poster's cover is iron filings around a bar magnet, and they turn to follow it when it is pushed; a document's cover is the same yellow card with filings in one corner, and a row of them comes into line under its title. Faces: Gabarito and STIX Two Text, renamed.

## Who reads it

People choosing a design for a tutor, a class or a workshop, and agents making their documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## What each file is for

Start with `poster.html`: it is the author's own page made in this design, and every piece on it is a folder you can copy. Link `_design/design.css` first, then the piece's own stylesheet, and keep `assets/` and `logo/` beside `components/`.

- `poster.html`: the field and the three papers in use, for an invented tutor. `assets/poster.css` lays out that page alone; take the components, not this.
- `components/field/`: filings around a magnet. `field.html` is the markup, `field.css` everything it needs to be seen, and `field.js` an optional extra that lets the magnet be pushed and turned, with a mouse, a finger or, on its button, the arrow keys. `data-scene` beside each picture says which of the script's two scenes it is, `wide` or `tall`, so keep it with its picture. It uses WebGL 2 in the reader's own browser, loads nothing else and sends nothing. Without it, and with reduced motion, the picture is the whole of it. The picture is clear between the filings, so give it a light ground, such as the band by day, `#dfe88f`. The left half of the wide picture and the top of the tall one are empty, for words.
- `components/worksheet/`: up to six questions. Give each a `ruled` span with one empty `<i>` for every line its answer needs, one to eight. The figure is drawn from `class="lines"`, `"north"`, `"south"` and `"compass"`; for another figure, work the lines out and do not draw them by eye. The answers are set upside down and are still read in order by a screen reader, so take them out of a sheet that is a test. Four questions fit a Letter sheet and more go on to a second, with no question broken across the two.
- `components/progress-note/`: three to eight things, each with a then and a now. The class is `not-yet`, `with-a-hint` or `alone`; write the words as well, with the student's own pronoun, and put the two dates in the heading row. A student may stand still or go back a step: say so.
- `components/lesson-invoice/`: four to fourteen lessons. Give each its date and a few words on what happened. Make the sum add up.
- `assets/field.webp` and `assets/field-tall.webp`: the filings as they lie at first, 2400 by 1148, and 1032 by 1704 for a phone, clear between the filings.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--shadow-*`, `--gradient-*`, `--logo`), never a literal colour, family or size. The red of a magnet's north end is the only literal colour allowed, because it is paint.
- Keep every vocabulary pair at AA (4.5:1) in light and dark. The band takes black type by day and white by night, so use `--color-on-band` and never either one by name. The poster’s own cover is the exception: it is yellow card by night too, and keeps its black type.
- Red is north. Never use it for a mistake.
- A cover's corner is `graphics/field-corner.svg`, with `graphics/field-corner-dark.svg` by night. It is drawn for the card, so leave it off a pale page. The rule under a title is `graphics/into-line.svg`, with `graphics/into-line-dark.svg` by night, and goes on any page. Keep the pattern's art inside the tile's top-right 208 px.
- The display face has one weight, 800, and no italic. The text face runs from 400 to 700, with an italic at 400. Never ask for more.
- The papers print on US Letter and hold at margins of 0.4 to 0.75 in.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs. `logo/lodestone.svg` is a sample mark with no letters; replace it, `graphics/lodestone-dark.svg`, `graphics/lodestone-on-primary.svg` and `graphics/lodestone-on-primary-dark.svg` with the tutor's own.
- Never put a student's full name, school or grade in a document other people can open.
- Name the source of every picture you add in `CREDITS.md`.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
