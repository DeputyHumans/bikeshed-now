<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Vitrine, a design system for a natural history museum: object labels, visitor guides, plans, exhibition pages and letters to donors. Covers are dark slate with one object lit from the upper left; inside, pages are pale limestone. The menu and the loupe are glass that bends the picture behind it. Faces: Mona Sans, condensed and at its normal width, renamed.

## Who reads it

People choosing a design for a museum, a collection, an aquarium or a science centre, and agents making its pages. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## What each file is for

Start with `poster.html`: it is the author's own page made in this design, and every piece on it is a folder you can copy. Link `_design/design.css` first, then the piece's own stylesheet, and keep `assets/` beside `components/`.

- `poster.html`: the whole system in use, for an invented museum. `assets/poster.css` lays out that page alone; take the components, not this.
- `components/case/`: one object on slate and the loupe over it. `case.html` is the markup and `case.css` all it needs to glide once and then go where you point; `case.js` is an optional extra that makes the loupe follow the hand exactly. Keep the 49 empty `i` elements before the loupe, since they are what feels the pointer. Say what the object is in the `aria-label` of `case-object`, and to everybody in a `case-label`. The object's place is set once, by `--case-size`, `--case-off` (the share of it past the right edge) and `--case-top`, which is worked out to bring this shell up under the menu button.
- `components/navigation/`: the glass button and its cards. `menu.html` is the markup, `menu.css` everything it needs to open, grow and close, `menu.js` an optional extra that keeps the Tab key inside the open card, moves through it with the arrows, closes it after a link on the same page, and gives the keyboard back to the button, or to the place that was chosen. It draws the case again inside the glass, so link `components/case/case.css` before `menu.css` and put a `case` on the page. Order the body like this: the button, the nav, the `case`, then a `main` with the rest, whose first child is where the case's own link leads. While the menu is open `menu.css` fades whatever stands beside the case in `body` and whatever is in the case but the object. A gallery's card goes inside the nav, and what it holds goes inside its `glass-scroll`, which scrolls in a short window. The empty `i` elements are the bevel: 16 in the button, 33 in a card, and the numbers in `menu.css` count on all of them. `data-word` on the nav repeats the button's own word, which the card fades out as it grows and back in as it closes, so change the two together.
- `components/object-label/`: an object and what it says. Add `is-lead` to the one large object of a page.
- `components/time-scale/`: lives to scale. `--start` and `--end` are percentages of 540 million years, so 66 million years ago is 87.78%. Keep the dates in words in step with them.
- `components/gallery-plan/`: rooms by number. Redraw the rectangles, the elevator and the dot for your building, and keep the list in the order of the numbers.
- `assets/ammonite.webp` and `assets/ammonite-soft.webp`: the fossil on clear ground, and the small, dark, blurred copy the middle of the glass shows.
- `assets/malachite.webp`, `assets/agate.webp` and `assets/petrified-wood.webp`: three more objects on clear ground, lit the same way.
- `assets/dome-light.webp` and `assets/dome-shadow.webp`: the light on the loupe and the shadow under it.
- `CREDITS.md`: where the pictures come from.

To put another object in the case: a square picture on clear ground, at least 1600 px, lit from the upper left; then its copy at about 240 px, blurred by a hundredth of its width and darkened to a third. Name both in `--case-scene` and `--case-soft`, and the first again in `.loupe-lens i::before`. A shape other than this one needs its own `--case-top`, and its own path in `loupe-grow` or none.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--shadow-*`, `--gradient-*`, `--logo`), never a literal colour, family or size. `--color-glass` and `--color-on-glass` are this design's own and belong to the menu; give each a fallback in a page another design may dress.
- Keep every vocabulary pair at AA (4.5:1) in light and dark.
- Glass goes over a dark case with a picture in it, never over words, and two panes are the most in use at once. Keep text clear of the menu button's corner.
- Everything works with no script. A script here only adds to what the stylesheet already does.
- Nothing moves by itself but the loupe, once. Keep its glide under five seconds.
- Never set the display face bold or italic; it has one weight, and a browser would fake both. Latin names go in the text face's italic.
- Keep the pattern's art inside the tile's top-right 210 px.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs. `logo/vitrine.svg` is a sample mark with no letters; replace it, `graphics/vitrine-on-primary.svg` and `graphics/vitrine-dark.svg` with the museum's own.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
