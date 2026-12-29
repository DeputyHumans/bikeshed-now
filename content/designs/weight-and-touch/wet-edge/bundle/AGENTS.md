<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Wet Edge, a design system for a paint maker and for anybody who sells colour by the can: color cards, room sheets, mixing cards and a small site. The poster's cover is cobalt enamel poured over itself in glossy folds on a lilac board, and a thread of it can be pulled out until it snaps; a document's cover is the same lilac with a small pour in its corner, and one brush stroke runs under its title. Faces: Chango and DM Sans, renamed.

## Who reads it

People choosing a design for a shop, a studio or a maker of things with a colour, and agents making their documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## What each file is for

Start with `poster.html`: it is the author's own page made in this design, and every piece on it is a folder you can copy. Link `_design/design.css` first, then the piece's own stylesheet, and keep `assets/` beside `components/`.

- `poster.html`: the pour and the papers in use, for an invented shop. `assets/poster.css` lays out that page alone; take the components, not this.
- `components/pour/`: enamel lying in folds. `pour.html` is the markup, `pour.css` everything it needs to be seen, and `pour.js` an optional extra that lets a thread be pulled out: by a press and a drag, or on its button by Space, Enter and the arrow keys. The script needs no address: it draws the paint itself. It uses WebGL 2 in the reader's own browser, loads nothing and sends nothing. Without it, and with reduced motion, the picture is the whole of it. The picture is clear round the paint, so put it on a pale board; on a dark one the shade under the folds looks wrong. Keep the left third for a title.
- `components/color-card/`: four to twelve colours. A colour is `--paint` on its list item. The brush marks are three symbols in the small hidden svg at the top of the article, so copy that too, and give neighbours different ones. The figure is the colour's luminance, 0 to 100: work it out again when a colour changes.
- `components/room-sheet/`: one room, up to six walls. Each wall is a `rect` 12.6 units to the foot, with its doors and windows on it, and `--paint` on the article is the colour. Do the sum again: the walls, less the holes, times the coats, over 380 square feet to the gallon.
- `components/mixing-card/`: one colour, two to six colorants. A row's `--paint` is the colorant, and `--part` on the bar is its amount in 48ths of an ounce. A quart is a quarter of a gallon, so choose gallon amounts that divide by four. The base and the colour together make 128 fluid ounces.
- `assets/pour.webp`: the paint, 2400 by 1148, clear round the edge. It is cut off square at the top, the right and the foot, because it goes against those edges. Never float it in the middle of a page.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--shadow-*`, `--gradient-*`, `--logo`), never a literal colour, family or size. Paint is the only literal colour allowed: the enamel, a swatch, a colorant.
- Keep every vocabulary pair at AA (4.5:1) in light and dark. The lilac takes plum type by day and white by night, so use `--color-on-band` and never either one by name. The poster's own cover is the exception: it stays lilac by night, and keeps its plum.
- A cover's corner is `graphics/poured-corner.svg`, with `graphics/poured-corner-dark.svg` by night. It is drawn for the lilac, so leave it off a pale page. The rule under a title is `graphics/brushed-rule.svg`, with `graphics/brushed-rule-dark.svg` by night, and goes on any page. Keep the pattern's art inside the tile's top-right 208 px.
- The display face has one weight, 400, and is very wide: never ask for bold, six words or fewer, never below 20 px. The text face runs from 400 to 700, with an italic at 400. Never ask for more.
- The papers print on US Letter and hold at margins of 0.4 to 0.75 in.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs. `logo/wet-edge.svg` is a sample mark with no letters; replace it, `graphics/wet-edge-dark.svg`, `graphics/wet-edge-on-primary.svg` and `graphics/wet-edge-on-primary-dark.svg` with the shop's own.
- Name the source of every picture you add in `CREDITS.md`.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
