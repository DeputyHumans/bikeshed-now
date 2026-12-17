<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Seven Ply, a design system for a skateboard maker's documents: spec sheets, size charts, team news and a shop's site. Covers are bright green with the seven-sheet edge of a deck across them, pages are pale maple, decks are drawn from their own measurements, and the menu is a sheet that slides down on a slant. Faces: Londrina Solid and Fira Sans, renamed.

## Who reads it

People choosing a design for a board shop, a workshop or anything else that is made in layers, and agents making their documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## What each file is for

`poster.html` is the author's own page in this design, and the first thing to read: each piece on it is a folder you can lift out. A page links `_design/design.css`, then the piece's stylesheet. Copy a piece with its folder under `components/` and the files named with it here, each in the folder it is in now, because the stylesheet reaches them from there.

- `poster.html`: an invented shop's page with every piece on it. `assets/poster.css`, `assets/edge-menu.svg` and `assets/edge-foot.svg` are the layout of that page and nobody else's: take the components instead.
- `components/navigation/`: the key and the sheet. Needs `logo/seven-ply.svg`, `graphics/seven-ply-dark.svg` and `assets/edge.webp`. `menu.html` is the markup and `menu.css` is enough to open and close it. Put the key and the menu first in `body`, then the whole page in one element with the class `ply-page`, so that it can lean. The popover's id and both buttons' `popovertarget` must match. Use four to six places of one to three words, 16 letters at most: they are sized to stay off the slant in any window from 320 by 568 up, and a very wide one takes two lines on a phone. If the longest is shorter, say how many letters it has in `--letters` on the list, and the names come out larger. `ply-note` holds what people open a shop's menu for, the hours and the number, in up to three short lines; a small or a very low window leaves it out, so say the same on the page. Nothing inside `ply-page` can stay fixed to the window while the menu is open. Leave the page's top-left corner clear, 180 by 84 px.
- `components/navigation/menu.js`: link it, unless the page may have no script at all. It puts the sheet away once a place on the same page is chosen, keeps Tab inside, moves along the places with the arrows, and gives the keyboard back to the key, or to the place that was chosen. Without it a chosen place is scrolled to behind the sheet, and the reader sees it after choosing Close or pressing Escape.
- `components/size-chart/`: three to six decks at one scale. Needs `assets/grain.webp` and `assets/grain-up.webp`. Give each `size-deck` its `--wide` and `--long` in inches and its `--stain`, and repeat `--wide` on the heading, which draws the line of that length. The bolt holes stand behind a nose of 7 in and a tail of 6.5; give a deck `--nose` and `--tail` if its own are not those, as a child's deck's are not. The longest deck it has room for is 34 in and the widest 10.5. Keep every stain lighter than the bolt holes, or they disappear. Keep what a deck is good for to about 30 characters. The columns follow the number of decks, in a narrow column the decks lie down, and six still print on one page.
- `components/deck-spec/`: one deck. Needs `assets/grain.webp` and `assets/sheets.webp`. Set `--wide`, `--long`, `--nose`, `--base`, `--tail` and `--stain` on the article, and write the same numbers in the words. `--nose`, `--base`, `--tail` and 4.25 for the two sets of holes must add up to `--long`, and `--stain` is the colour of the top sheet. If that is not plain maple, change the first row of the list and the drawing's `aria-label` with it, and keep it lighter than the bolt holes, or they disappear. The seven sheets are a list from the top down: a row is plain maple unless it has `is-red`, `is-yellow`, `is-blue` or `is-teal`, and `is-across` marks the two that lie across, third and fifth. A name may take two lines. It prints on one Letter sheet with up to seven facts.
- `components/team-note/`: one piece of news. Needs `assets/grain.webp`. `--stain`, `--wide` and `--long` are the rider's own deck, and `--nose` and `--tail` if they are not 7 and 6.5. The sheet is blue, and turns red by itself for a deck of `--stain: #1b6fa8`. For any other blue, or a dark green, add `is-red` to the article, or the deck disappears into the sheet. Keep the title to about five words and the paragraph to 60; when its longest word has more than nine letters, say how many in `--letters` on the article, and the title is set to fit. If the title holds a letter the display face does not have, such as the first one of Łukasz, give it the class `is-text` and it is set in the text face.
- `assets/deck.webp`: the edge of a deck from corner to corner, 2400 by 1148, clear above the slant so that the ground shows. Small words may go on its lower right, where the maple is pale, in `#0a1f0c`.
- `assets/edge.webp`: the same edge laid straight, 2400 by 224, for a stripe of any length. Keep its height at seven times a whole sheet and let its width follow.
- `assets/grain.webp` and `assets/grain-up.webp`: sliced maple, nearly white, 1650 by 450, its grain running across or up. Put a colour under one and set `background-blend-mode: multiply`, and you have that colour of stained wood. Use the one whose grain runs the length of the board.
- `assets/sheets.webp`: one bent sheet drawn ten times, 760 by 334 each: plain, red, yellow, blue and teal under one another, on the left with the grain along it and on the right with it across.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--shadow-*`, `--gradient-*`, `--logo`), never a literal colour, family or size. `--color-grip` and `--color-on-grip` are this design's own; give each a fallback in a page another design may dress.
- Keep every vocabulary pair at AA (4.5:1) in light and dark. Cream on the green by day is 3.4:1, so use it only for a name at 64 px or more.
- The seven sheets are always in the cover's order: plain, red, yellow, plain, blue, teal, plain, with the yellow and the blue lying across.
- The dyes are for wood: stripes, stained decks and sheets. A dye never means good or bad, and no small word is set on one except on the team note.
- A cover's corner is `graphics/sheets-corner.svg`, with `graphics/sheets-corner-dark.svg` by night, and the rule under a title is `graphics/edge-rule.svg` and `graphics/edge-rule-dark.svg`. Keep the pattern's art inside the tile's top-right 208 px, all seven of its sheets paler than the cover, and every slant rising to the right.
- `--gradient-surface` draws a deck across the top-left corner of the desk. Use it behind paper and slides, never behind words. In a Markdown document the seven sheets appear wherever you put a rule, so put one between two parts.
- The display face has one weight, 900, and no italic, accents for western Europe only, and figures of different widths: set columns of numbers in the text face, which has 400 and 600, each with an italic.
- Widths are decimals and "in". The display face has no multiplication sign, so write "8.25 by 32 in".
- On paper draw no CSS shadow and no see-through gradient, and no slanted stripes made from a picture: some printers draw them as boxes and steps.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs. `logo/seven-ply.svg` is a sample mark with no letters; replace it, `graphics/seven-ply-dark.svg` and `graphics/seven-ply-on-primary.svg` with the shop's own.
- Name the source of every picture you add in `CREDITS.md`.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
