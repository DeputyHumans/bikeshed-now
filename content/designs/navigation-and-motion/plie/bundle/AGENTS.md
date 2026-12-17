<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Plié, a design system for a neighbourhood dance school's documents: timetables, recital programmes, letters and a site. Covers are periwinkle with coral silk thrown over a wooden barre; a class in the timetable is a length of silk that dips as far as it is hard; the menu is a white bar that widens, drops its silk a little too far and lets it rise back once. Faces: Elsie Black with the figures of Abril Fatface, and Asap, renamed.

## Who reads it

People choosing a design for a dance school, a studio or a class of any kind, and agents making their documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## What each file is for

Start with `poster.html`: it is the author's own page made in this design, and every piece on it is a folder you can copy. Link `_design/design.css` first, then the piece's own stylesheet, and keep `assets/` and `logo/` beside `components/`.

- `poster.html`: the whole system in use, for an invented school. `assets/poster.css` lays out that page alone; take the components, not this.
- `components/navigation/`: the white bar and the silk that drops from behind it. `menu.html` is the markup, `menu.css` everything it needs to open and close, `menu.js` an optional extra that keeps the Tab key inside, moves along the places with the arrows, closes it after a link on the same page, and gives the keyboard back to the button, or to the place that was chosen. Put the bar and then the menu first inside `body`, so a keyboard meets them before the page; give the popover and its buttons the same id, list at most six places, and put one picture in `.barre-seen` for each place, in the same order. A sixth place needs its own line beside the others, after `/* A cloth for the place you point at`. Leave 72 px clear at the head of the page.
- `components/timetable/`: a week of classes. Set `--open` and `--shut` on the week, then `--from`, `--to` and `--level` on each class, in hours after noon with quarters as decimals. A class shorter than half an hour has no room for its words.
- `components/programme/`: a running order, the minute each dance starts, and an intermission.
- `components/first-letter/`: one sheet to somebody new.
- `assets/silk.webp`: the cover's barre and silk on clear ground, 2400 by 1248, lit from the top left. Place it across the full width of a page, so the barre runs off both edges.
- `assets/silk-menu.webp`: the menu's silk, 1440 by 784, hung from pins along its head and lit evenly enough for dark words. Hide its pinned edge behind a bar.
- `assets/cloth-ballet.webp`, `assets/cloth-tap.webp`, `assets/cloth-jazz.webp`, `assets/cloth-swing.webp`: the timetable's cloths, 1440 by 298. Each holds three lengths side by side, for levels 1, 2 and 3; `timetable.css` shows the one that `--level` names.
- `assets/barre.webp`: the bare rail of ash, 2400 by 71, for the head of a day or the whole width of a page.
- `assets/class-ballet.webp`, `assets/class-tap.webp`, `assets/class-jazz.webp`, `assets/class-swing.webp`: the silk close up where it goes over the barre, on the periwinkle wall, 576 by 648, one colour for each kind of class.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--shadow-*`, `--gradient-*`, `--logo`), never a literal colour, family or size. `--color-bar`, `--color-on-bar`, `--color-silk` and `--color-on-silk` are this design's own and belong to the menu; give each a fallback in a page another design may dress. The timetable's four cloths are pictures, named in its own stylesheet.
- Keep every vocabulary pair at AA (4.5:1) in light and dark.
- Keep words off `silk.webp` and the close-ups; write only on `silk-menu.webp` and the timetable's cloths, in their own dark ink. A cover's corner is `graphics/silk-corner.svg`, by day and by night, in violets alone so that it holds at half strength, and the swags under a title are `graphics/swags.svg` and `graphics/swags-dark.svg`. Keep the pattern's art inside the tile's top-right 230 by 200 px.
- Never set the display face bold or italic; it has one weight, and a browser would fake both.
- Keep the menu to six places, and whole with no script. Nothing else goes past its place and comes back.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs. `logo/plie.svg` is a sample mark with no letters; replace it, `graphics/plie-on-primary.svg`, `graphics/plie-on-primary-dark.svg` and `graphics/plie-dark.svg` with the school's own.
- Name the source of every picture you add in `CREDITS.md`. Never add a dancer.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
