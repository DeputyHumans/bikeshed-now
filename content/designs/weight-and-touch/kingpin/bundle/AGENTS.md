<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Kingpin, a design system for a bowling alley and for any place people come to for an evening and keep the score: score sheets, league tables, party bookings and a small site. The poster's cover is ten pins standing on polished maple at the end of the name, and a ball can be rolled at them; a document's cover is the same mint with the pins on their spots, seen from above, in one corner, and two red bands run under its title. Faces: League Gothic and Merriweather Sans, renamed.

## Who reads it

People choosing a design for a hall, a club, a league or a birthday, and agents making their documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## What each file is for

Start with `poster.html`: it is the author's own page made in this design, and every piece on it is a folder you can copy. Link `_design/design.css` first, then the piece's own stylesheet, and keep `assets/` and `logo/` beside `components/`.

- `poster.html`: the lane and the papers in use, for an invented alley. `assets/poster.css` lays out that page alone; take the components, not this.
- `components/lane/`: ten pins on a floor. `lane.html` is the markup, `lane.css` everything it needs to be seen, and `lane.js` an optional extra that lets a ball be rolled, with a press, a flick or, on its button, Space, Enter and the arrow keys. The script needs no address: it draws the pins itself. It uses WebGL 2 in the reader's own browser, loads nothing and sends nothing. Without it, and with reduced motion, the picture is the whole of it. The two pictures lie exactly over each other, so give both the same size and `object-position`. A word that stands on the floor goes over the lane, clear of the pins, which are in the right-hand half: a pin that is knocked toward the word goes behind it.
- `components/score-sheet/`: one game for one to six bowlers. Each frame is a cell with its balls, then the running score: a strike is `<i class="strike">X</i>` alone, a spare ends in `<i class="spare">/</i>`, a miss is a dash, and the tenth frame may have three. Work the scores out by the rules: a strike adds the next two balls and a spare the next one. On a phone each bowler has five frames over five.
- `components/league-table/`: four to twelve teams. Set `--most` on the article to the points there were to win so far, and `--points` on each row; the ball follows. Write the number in the ball. When four points are won in each match, the column adds up to four times the matches played, so check it.
- `components/party-booking/`: one party. One to six sizes of shoe, which should add up to the number of children, and a bill that adds up. Leave out the name of a child from any copy that other people can open, and call it by the day.
- `assets/floor.webp`: the maple floor, 2400 by 1148, clear above the pit's edge. `assets/pins.webp`: the pins to lay over it, the same size, clear round the edge. Neither is whole without the other or without the mint behind them.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--shadow-*`, `--gradient-*`, `--logo`), never a literal colour, family or size. The maple and the ball in a league table, and the lane's mint, are the only literal colours allowed, because they are materials.
- Keep every vocabulary pair at AA (4.5:1) in light and dark. The mint takes dark type by day and near-white by night, so use `--color-on-band` and never either one by name. The poster's own cover is the exception: it is daylight mint by night too, and keeps its dark type.
- A cover's corner is `graphics/pin-deck.svg`, with `graphics/pin-deck-dark.svg` by night. It is drawn for the mint, so leave it off a pale page. The rule under a title is `graphics/neck-bands.svg`, with `graphics/neck-bands-dark.svg` by night, and goes on any page. Keep the pattern's art inside the tile's top-right 208 px.
- The display face has one weight, 400, and no italic, and is very narrow: set it large, and never below 20 px. The text face runs from 400 to 700, with an italic at 400. Never ask for more.
- The papers print on US Letter and hold at margins of 0.4 to 0.75 in.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs. `logo/kingpin.svg` is a sample mark with no letters; replace it, `graphics/kingpin-dark.svg`, `graphics/kingpin-on-primary.svg` and `graphics/kingpin-on-primary-dark.svg` with the alley's own.
- Name the source of every picture you add in `CREDITS.md`.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
