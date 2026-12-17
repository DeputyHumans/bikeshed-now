<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Endpaper, a design system for an independent bookshop's documents: newsletters, staff picks, event cards and order slips. Covers are greengage bookcloth; the desk is the inside of a book's cover, its cloth turned in round a block-printed endpaper of commas; the site's menu opens as a contents page in big numbered serif links. Faces: Ibarra Real Nova and Ysabeau Office, renamed.

## Who reads it

People choosing a design for a shop's paperwork or its site, and agents making either. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## What each file is for

Start with `poster.html`: it is the author's own page made in this design, and every piece on it is a folder you can copy. Link `_design/design.css` first, then the piece's own stylesheet.

- `poster.html`: the whole system in use, for an invented shop. `assets/poster.css` lays out that page alone; take the components, not this.
- `components/navigation/`: the contents menu. `menu.html` is the markup, `menu.css` everything it needs to open and close, `menu.js` an optional extra that keeps the Tab key inside, moves along the links with the arrows, closes it after a link on the same page, and gives the keyboard back to the button, or to the place that was chosen. Give the popover and its two buttons the same id.
- `components/inside-cover/`: the endpaper print in its turned-in cloth, for one large thing to lie on. It needs the two prints in `assets/`.
- `components/staff-pick/`: a jacket, the book, the reason and who says so; `is-lead` makes the one large pick.
- `components/event-card/`: the next date, large, and how to come.
- `components/order-slip/`: what was ordered, the total and until when it is kept.
- `assets/endpaper-print.svg` and `assets/endpaper-print-dark.svg`: the print by day and by night, repeating every 96 px.
- `assets/jacket-salt-almanac.svg`, `assets/jacket-fog-notebook.svg`, `assets/jacket-orchard-sums.svg`: jackets of invented books, 2:3. Replace them with the shop's real jackets.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--shadow-*`, `--gradient-*`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark; type on the cloth is `--color-on-band`, dark by day and pale by night, never white by day.
- Keep the full print clear of words: lay a leaf of paper on it and write on that. Keep the pattern's art in the tile's top-right 180 px.
- Keep the menu to seven links, its two moves easing out with no bounce, and whole with no script.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs. `logo/endpaper.svg` is a sample mark with no letters; replace it, `graphics/endpaper-on-primary.svg` and `graphics/endpaper-dark.svg` with the shop's own.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
