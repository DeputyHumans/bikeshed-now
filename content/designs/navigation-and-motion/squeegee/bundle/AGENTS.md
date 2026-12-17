<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Squeegee, a design system for a window-washing crew and for any trade that comes to the door: quotes, cards for the doorknob, the day's route and a small site. The poster's cover is a soaped window with one clean pass across it and the morning sky behind, a document's cover is that sky with suds in one corner, a quote draws every pane it charges for and the menu washes the side of the page in three coats. Faces: Paytone One and Andika, renamed.

## Who reads it

People choosing a design for a crew, a household trade or a short list of regular customers, and agents making their documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## What each file is for

Start with `poster.html`: it is the author's own page made in this design, and every piece on it is a folder you can copy. Link `_design/design.css` first, then the piece's own stylesheet, and keep `assets/`, `graphics/` and `logo/` beside `components/`.

- `poster.html`: the cover, the menu and the three papers in use, for an invented crew. `assets/poster.css` lays out that page alone; take the components, not this.
- `components/navigation/`: the button, and the window it washes. `menu.html` is the markup, `menu.css` everything it needs to open and close, `menu.js` an optional extra that keeps the Tab key inside, moves along the places with the arrows, closes it after a link on the same page, and gives the keyboard back to the button, or to the place that was chosen. Give the popover and its buttons the same id, and put the button and then the menu first inside `body`. Use four to seven places with names of up to sixteen characters or so, and one line under them, or none; the line may hold a link, such as a phone number. A short window has no room for it, under 480 px, 540 with six places and 600 with seven, so put the number on the page as well. Leave the top-right corner of the page clear, 160 by 80 px.
- `components/pane-quote/`: a price somebody can count. Give each `sash` how many panes it is `--across` and `--down`, one `sash` to a window; add `is-large` for a window of few big panes, `is-shop` for a shop front's one big pane and `is-round` for a round one. A row grows to its tallest window, and a room with many windows takes a second row. A window may be up to eight panes across. Nine rooms of ordinary windows print on one Letter sheet; more, or very tall ones, go on to a second, and the break falls between rooms; a quote that fits one sheet is never cut, so after a letter it starts on the next. Say how to answer and how to pay in the last line. The drawings are hidden from screen readers, so write the count in words under each, and make the panes and the dollars add up.
- `components/door-hanger/`: a card 3.5 by 8.5 inches with a hole for the knob and a slit to slip it on by. Put two in a `hanger-pair` and they print side by side on a Letter sheet, with marks to cut along: print two fronts, turn the paper over and print two backs, or print one of each and glue them. Use cover stock, 65 to 100 lb, so the card hangs flat. Change the front for the house: its number, its two neighbours, the day, the panes counted from the sidewalk and both sums. The back, `is-back`, is the same for every house: how to pay, then lines and boxes for a pen. Hang it a few days before, so there is time to answer. Keep a side to about 75 words with the foot, so it stays one card.
- `components/route/`: a day in order. Seven to nine stops, lunch included, with times on a twelve-hour clock and no am or pm, and the same time in `datetime` on a twenty-four-hour one; with fewer or more it sets itself as a plain list. It runs from left to right on every page, because it is a picture of one pass. Write the stops in the order they happen: the arrows and the turns are drawn for you, and so is the blade after the last stop, where the last row leaves room for it: eight stops in two columns, nine in three, and any number on a phone go without. Never put a key, a code or an alarm in a note, because a route gets left on a dashboard.
- `assets/suds.webp`: the soaped window with a clean pass across it, 2000 by 956, clear where it was wiped. Lay it on the band colour.
- `assets/foam.webp` and `assets/water.webp`: suds, 1440 by 960, and running water, 960 by 1280, for a panel. They do not tile; let one cover its whole panel.
- `assets/mop.webp` and `assets/fringe.webp`: the mop's sleeve, 960 by 104, and the foot of a sheet of water, 960 by 128, each drawn at half size. They repeat from left to right and end the menu's first two coats.
- `assets/tool.webp`: the squeegee on clear ground, 420 by 630, its rubber to the left and its light from the upper left. `assets/tool-left.webp` is the same tool pointing the other way, 275 by 412, lit from the same side. Use that one instead of mirroring the first, and turn neither by more than 40 degrees.
- `assets/doorknob.webp`: a brass doorknob on clear ground, 600 by 600, with its shade to the lower right.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--shadow-*`, `--gradient-*`, `--logo`), never a literal colour, family or size. `--color-glass` and `--color-on-glass` are this design's own; give each a fallback in a page another design may dress.
- Keep every vocabulary pair at AA (4.5:1) in light and dark. The sky takes navy type by day and pale type by night, never white by day.
- Never set words over suds or water. Words go on clean glass or on paper.
- A cover's corner is `graphics/suds-corner.svg`, with `graphics/suds-corner-dark.svg` by night. The corner is drawn for the sky, so leave it off a pale page. The rule under a title is `graphics/pass-rule.svg`, with `graphics/pass-rule-dark.svg` by night, and goes on any page. Keep the pattern's art inside the tile's top-right 208 px.
- The display face has one weight, 400, which is heavy, and no italic. The text face has 400, an italic and 700. Never ask for anything between.
- The papers print on US Letter and hold at margins of 0.4 to 0.75 in.
- Keep the menu whole with no script. `menu.js` is what shuts it after a place is chosen; without it the reader does.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs. `logo/squeegee.svg` is a sample mark with no letters; replace it, `graphics/squeegee-dark.svg`, `graphics/squeegee-on-primary.svg` and `graphics/squeegee-on-primary-dark.svg` with the crew's own.
- Name the source of every picture you add in `CREDITS.md`.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
