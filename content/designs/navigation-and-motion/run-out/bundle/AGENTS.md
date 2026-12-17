<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Run-Out, a design system for a small record label: release pages, press notes, tour cards, invoices and a site. Covers are aubergine with peach type and a clear orange record lying across them; a song's band on a release page is as wide as the song is long; rules are two thin lines, like grooves; the menu is a record bin whose dividers drop in and stand up while the page steps back. Faces: Zen Tokyo Zoo and Inria Sans, renamed.

## Who reads it

Labels, bands and shops choosing a look for what they send out, and agents making those documents. A document copies the compiled files (`_design/`) and keeps its look until somebody restyles it, so a new version here reaches only the documents restyled afterwards.

## What each file is for

`poster.html` shows everything in use and is the place to start. Every piece on it is a folder you can copy whole. Link `_design/design.css` before a piece's own stylesheet, and keep `assets/`, `graphics/` and `components/` side by side.

- `poster.html`: an invented label's page, made in this design. `assets/poster.css` lays out that one page; take the components, not this.
- `components/navigation/`: the bin. `menu.html` is the markup, `menu.css` all it needs to open and shut. `menu.js` is extra: it shrinks the page about the foot of the window, keeps the Tab key inside, moves along the dividers with the arrows, gives the keyboard back, and shuts the menu when a place on the same page is chosen. Put the button and then the menu first in `body`, then the whole page in one element with the class `bin-page`.
  - Places: three, four or five; the sheet counts them. Names: up to 14 letters, spaces included, on one line. Set `--bin-letters` on `:root` to the length of your longest, because a short one lets every name be larger: with 9 or fewer none is under 50 px except in a very low window, with 14 the smallest is 37 px. A line about the place, about 45 letters, shows where there is room for it and is left out on a phone.
  - Side by side from 950 px with three places, 1240 px with four and 1530 px with five; narrower, one behind another. In a window under 481 px high they stand side by side again, with the names in the text face, down to 14 px with five long ones.
  - `--bin-stand` is how far down the window their feet are when they are side by side. Give it a height that does not cut a line of your own cover in half.
  - The button is fixed at the top right. From 1000 px up, keep 152 px clear at the right of every part so that nothing passes under it; narrower, a page that scrolls will pass under it.
  - With scripts off the page keeps its size, and the dividers stay down after a place on the same page is chosen, because only a script can shut them. The place stops just under their feet, or in a window under 430 px high a little above them. Escape, Close or a click beside them shuts them.
- `components/release/`: a record, side by side. On each `.side` set `--minutes`, its whole length, and `--song-2`, `--song-3` and so on, the minute each song after the first starts at, all as decimals: 4:58 is `4.97`. On `release-sides` set `--longest` to the `--minutes` of the longer side, so that both are drawn to one scale and the shorter one gets the wider run-out. List the songs in the same order, each with its name and its time.
  - Limits: one to ten songs a side, each from 0:40 to 20:00, sides from 8 to 24 minutes, names of up to two lines, which is about 36 letters on a wide page and 28 on a tablet, a phone or paper. The bands always keep true scale. A line keeps room for a name of two lines, so beside several short songs in a row the lines move down and a slanted line joins each to its band; with seven short songs together the last of them ends lower than the record does. It prints on one Letter sheet. The picture is a 12-inch record and nothing else: for a 7-inch, a CD or a tape keep the head and the facts, and set the songs in a plain table.
- `components/press-note/`: one Letter sheet, with up to eight songs a side. Say in plain words what the record sounds like: which instruments, how fast, how loud. Keep the order: date, title, the song to play first, the story, who plays what, every song with its length, the facts to check, where the files are, the telephone number. `assets/late-bus.svg` is the mark of the invented label; put your own in its place.
- `components/tour-card/`: a divider with up to seven dates on it, which prints 7 in square with its tab half an inch above that. The name in the tab is the band's, up to about 17 letters, which is what a phone has room for.
- `assets/record.webp`: the cover's record, low across its grooves, on clear ground, 2400 by 816, with the cover's colour showing through it. Its rim is highest in the middle, 0.046 of the width below the picture's top. Run it off both sides, on a dark ground.
- `assets/side.webp`: the left of a record from straight above, 1170 by 1430, with no bands of its own; `release.css` draws them. It shows from 15.2 cm out to 4.2 cm out, and its right edge is the middle of the record.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--shadow-*`, `--gradient-*`, `--logo`), never a literal colour, family or size. `--color-wax`, `--color-on-wax`, `--color-wall`, `--color-on-wall`, `--color-rose` and `--color-lilac` are this design's own: give each a fallback in a page that another design may dress.
- Keep every vocabulary pair at AA (4.5:1) in light and dark. Put only `--color-on-wax` on wax, rose and lilac, by night as well. An orange part of a page is `--color-wall` under `--color-on-wall`, which turns down by night.
- Set the striped face at 52 px or more, never bold or italic, and keep it to a title; a long name on a divider's tab is the one exception. It has no figures, $, % or points: `fonts/fonts.css` draws those from the text face's bold, and a hyphen from its regular, because the face's own is two strokes and reads as an equals sign.
- Keep type off the record. Draw no tone arm, sleeve, headphones or sound wave, and name no real artist.
- Add up the lengths: songs make a side, and sides make a record. A 12-inch at 33⅓ rpm holds about 18 to 22 minutes a side.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs. `graphics/divider-corner.svg` is the cover's corner, two shapes in two inks, and stays inside the tile's top-right 208 by 168 px; `graphics/side-in-line.svg` is the line under a title.
- `logo/run-out.svg` is a sample mark with no letters, a record behind a divider. Replace it together with `graphics/run-out-dark.svg`, for a dark page and for every cover, and `graphics/run-out-on-wax.svg`, which the menu's button wears.
- Name where a picture came from in `CREDITS.md` when you add one, and write as `VOICE.md` says.

## When you change it

Publish a new version with one line on what changed and why, and add the decision to the Decisions of `DESIGN.md`. Everybody who can read the design can read all of these files, so put nothing private in them.
