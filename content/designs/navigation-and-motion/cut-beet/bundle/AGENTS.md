<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Cut Beet, a design system for a food co-op's documents: weekly boxes, season charts, shelf labels, receipts and a member app. Covers are beet pink with a striped beet cut across; every vegetable is drawn as its first slice; the app's menu is a pill at the foot of the screen that grows up into a card. Faces: Sansita ExtraBold and Familjen Grotesk, renamed.

## Who reads it

People choosing a design for a co-op's, a grocer's or a farm share's paperwork or app, and agents making either. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## What each file is for

Start with `poster.html`: it is the author's own page made in this design, and every piece on it is a folder you can copy. Link `_design/design.css` first, then the piece's own stylesheet, and keep `assets/`, `graphics/` and `logo/` beside `components/`.

- `poster.html`: the whole system in use, for an invented co-op. `assets/poster.css` lays out that page alone; take the components, not this.
- `components/navigation/`: the pill and the card that grows out of it. `menu.html` is the markup, `menu.css` everything it needs to open and close, `menu.js` an optional extra that keeps the Tab key inside, moves along the places with the arrows, closes it after a link on the same page, gives the keyboard back to the pill, or to the place that was chosen, and lets a finger pull the card down. Keep the bar and the menu directly inside `body`, give a place that is food its slice and any other place `is-plain`, give the popover and its buttons the same id, and leave 108 px clear at the foot of the page. `--foot-end` moves both off the middle of a wide screen.
- `components/this-week/`: a short list of food with a slice to every line.
- `components/season-ring/`: what is in season, as rings and in words. Months are 25 degrees each, clockwise from the top; keep the list beside it in step with the arcs.
- `components/shelf-label/`: one thing, its two prices and who grew it.
- `components/receipt/`: a narrow strip with aligned figures.
- `assets/beet.svg` and `assets/beet-dark.svg`: the large cut beet, by day and by night.
- `assets/cut-beet.svg`, `assets/cut-carrot.svg`, `assets/cut-leek.svg`, `assets/cut-radish.svg`, `assets/cut-squash.svg`, `assets/cut-apple.svg`: one slice each, 96 by 96, the same by day and by night. Draw another the same way: flat colours from the rind inward, rings that share one slight wobble, the rind its only edge, no shadow.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--shadow-*`, `--gradient-*`, `--logo`), never a literal colour, family or size. The vegetables' own colours stay in their drawings and the season ring. `--color-pill` and `--color-on-pill` are this design's own and belong to the menu; give each a fallback in a page another design may dress.
- Keep every vocabulary pair at AA (4.5:1) in light and dark.
- Keep words off the rings. Keep the pattern's art inside the tile's top-right 200 px.
- Never set the display face bold or italic; it has one weight, and a browser would fake both.
- Keep the menu to five places, and whole with no script. Nothing else bounces.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs. `logo/cut-beet.svg` is a sample mark with no letters; replace it, `graphics/cut-beet-on-primary.svg` and `graphics/cut-beet-dark.svg` with the co-op's own.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
