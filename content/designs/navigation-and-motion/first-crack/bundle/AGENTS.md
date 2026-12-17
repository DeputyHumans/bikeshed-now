<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

First Crack, a design system for a coffee roaster's documents: roast logs, tasting cards, price lists and a site. Covers are enamel blue with a row of beans from raw to black, every coffee is shown by a bean at its own roast, and the menu is a roaster's scoop: a dark pill whose card slides out sideways with the beans on it and then goes down. Faces: Dela Gothic One and Andada Pro, renamed.

## Who reads it

People choosing a design for a roaster, a café or anything that is cooked in batches, and agents making their documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## What each file is for

Start with `poster.html`: it is the author's own page made in this design, and every piece on it is a folder you can copy. Link `_design/design.css` first, then the piece's own stylesheet, and keep `assets/` and `graphics/` beside `components/`.

- `poster.html`: the whole system in use, for an invented roastery. `assets/poster.css` lays out that page alone; take the components, not this.
- `components/navigation/`: the pill and the card that slides out from behind it, beans first. `menu.html` is the markup, `menu.css` everything it needs to open and close, `menu.js` an optional extra that keeps the Tab key inside, moves along the places with the arrows, closes it after a link on the same page, and gives the keyboard back to the button, or to the place that was chosen. Put the pill and then the menu first inside `body`, so a keyboard meets them before the page; give the popover and its buttons the same id, list three to five places, and give each one a bean, in the order they roast. The row is measured for lines 76 px tall: a place on two lines needs `--line` changed with it. Leave the top-left corner of the page clear, 208 by 84 px.
- `components/roast-curve/`: heat against time. Four things change together: the path in the SVG, the beans' `--x` and `--y`, the shaded span after the crack, and the list. The stylesheet's first lines say how to turn minutes and degrees into the two numbers.
- `components/tasting-card/`: one coffee, three tastes and a recipe.
- `components/price-list/`: one line for each coffee, and up to three prices, the beans on a strip of enamel.
- `assets/bean-raw.webp`, `assets/bean-yellow.webp`, `assets/bean-cinnamon.webp`, `assets/bean-light.webp`, `assets/bean-city.webp`, `assets/bean-full-city.webp`, `assets/bean-dark.webp`, `assets/bean-black.webp`: one bean each on clear ground, 600 by 600, from raw to nearly black, lit from the top left. The shade is part of the picture, so a bean is about half as wide as its file. Use the one that matches the roast.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--shadow-*`, `--gradient-*`, `--logo`), never a literal colour, family or size. `--color-roast`, `--color-on-roast`, `--color-paper` and `--color-on-paper` are this design's own and belong to the menu; give each a fallback in a page another design may dress.
- Keep every vocabulary pair at AA (4.5:1) in light and dark. White on the enamel is for a name of 40 px or more, on a cover, and nowhere else.
- A cover's corner is `graphics/bean-corner.svg`, with `graphics/bean-corner-dark.svg` by night, and the row under a title is `graphics/roasts.svg` and `graphics/roasts-dark.svg`. Keep the pattern's art inside the tile's top-right 208 px, and in one ink: a brown bean at half strength over the enamel turns grey.
- Never set the display face bold or italic; it has one weight, and a browser would fake both.
- A bean is a fact about a roast, and never a bullet, an icon or a background. The menu is the one exception: its beans run from raw to black in the order of the page, so a darker bean is a place further down.
- Keep the menu whole with no script.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs. `logo/first-crack.svg` is a sample mark with no letters; replace it, `graphics/first-crack-on-primary.svg` and `graphics/first-crack-dark.svg` with the roaster's own.
- Name the source of every picture you add in `CREDITS.md`.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
