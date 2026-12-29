<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Deep Button, a design system for an upholsterer and for anybody who prices by the piece, the yard and the hour: quotes, fabric cards, collection notes and a small site. The poster's cover is padded red wool with the name stitched on it, and it sinks under a hand; a document's cover is the same red with one tufted corner, and a piped seam runs under its title. Faces: Caprasimo and Afacad, renamed.

## Who reads it

People choosing a design for a workroom, a maker or a mender, and agents making their documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## What each file is for

Start with `poster.html`: it is the author's own page made in this design, and every piece on it is a folder you can copy. Link `_design/design.css` first, then the piece's own stylesheet, and keep `assets/` and `logo/` beside `components/`.

- `poster.html`: the cushion and the three papers in use, for an invented shop. `assets/poster.css` lays out that page alone; take the components, not this.
- `components/cushion/`: padded wool for the top of a page. `cushion.html` is the markup, `cushion.css` everything it needs to be seen, and `cushion.js` an optional extra that lets it be pressed, with a mouse, a finger or, on its button, the arrow keys and Space. The script reads the path of a map from `data-lie` beside each picture, so when you move the pictures, change both paths. It uses WebGL in the reader's own browser, loads nothing else and sends nothing. Without it, and with reduced motion, the picture is the whole of it. The name stitched on the wool is Deep Button's own: for another name, use the design's band and display face on a plain cover, and leave the cushion out. Put a real heading beside the picture, because the name in it is a picture.
- `components/chair-quote/`: one to six pieces. Give the list `--longest`, the most yards any piece takes, and each piece its `--yards` and `--hours`; halves work in yards, and hours are whole. The strips are then all to one scale and the buttons fall in rows of eight. The drawings are hidden from screen readers, so write the yards and the hours in words beside them. Make the pieces, the cloth and the bench add up to the same sum. Three pieces fit one Letter sheet and more go on to a second, with no piece broken across the two.
- `components/fabric-card/`: one cloth. The class picks the weave: `is-plain`, `is-herringbone`, `is-boucle` or `is-corduroy`; set `--dye` on the card to a cloth's own colour. `is-small` keeps the swatch, the name and one line, to lay three or four in a row. Say what the swatch looks like in its `aria-label`. The cleaning letters are the trade's own: W for water-based cleaner, S for solvent only, WS for either, X for a vacuum cleaner and nothing else. Double rubs are the Wyzenbeek count that cloth is sold by in the United States.
- `components/collection-note/`: a cream tag. Say who took the piece, when it is back, up to six faults as you found them, and what is still to pay. Never write an alarm code or when the house is empty on it, because it hangs by the door.
- `assets/wool-wide.webp` and `assets/wool-tall.webp`: the padded wool, 2400 by 1200, and 1200 by 1704 for a phone. `assets/wool-wide-lie.webp` and `assets/wool-tall-lie.webp` say which way the cloth lies at each place, for `cushion.js` alone: they are not pictures to show.
- `assets/cloth-plain.webp`, `assets/cloth-herringbone.webp`, `assets/cloth-boucle.webp` and `assets/cloth-corduroy.webp`: four weaves in grey, 480 by 480, which repeat in both directions. Lay one over a colour with `background-blend-mode: multiply`.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--shadow-*`, `--gradient-*`, `--logo`), never a literal colour, family or size. `--color-label` and `--color-on-label` are this design's own; give both a fallback in a page another design may dress. A cloth's dye is the one literal colour allowed, because it is the cloth's.
- Keep every vocabulary pair at AA (4.5:1) in light and dark. The wool takes white type, or a cream label with dark type on it.
- Never set words over a button or a fold.
- A cover's corner is `graphics/tufted-corner.svg`, with `graphics/tufted-corner-dark.svg` by night. It is drawn for the red, so leave it off a pale page. The rule under a title is `graphics/piped-seam.svg`, with `graphics/piped-seam-dark.svg` by night, and goes on any page. Keep the pattern's art inside the tile's top-right 208 px.
- The display face has one weight, 400, which is fat, and no italic. The text face runs from 400 to 700, with an italic at 400. Never ask for more.
- The papers print on US Letter and hold at margins of 0.4 to 0.75 in.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs. `logo/deep-button.svg` is a sample mark with no letters; replace it, `graphics/deep-button-dark.svg`, `graphics/deep-button-on-primary.svg` and `graphics/deep-button-on-primary-dark.svg` with the shop's own.
- Name the source of every picture you add in `CREDITS.md`.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
