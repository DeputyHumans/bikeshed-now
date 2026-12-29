<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Shear Line, a design system for a locksmith and for anybody who has to say who may open what: key schedules, job sheets, handover cards and a small site. The poster's cover is a row of steel and brass pins riding on a key, and the key slides under a hand; a document's cover is the same blue with eight pins in one corner, and a key's cut edge runs under its title. Faces: Krona One and Cantarell, renamed.

## Who reads it

People choosing a design for a shop, a building or a service that keeps count, and agents making their documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## What each file is for

Start with `poster.html`: it is the author's own page made in this design, and every piece on it is a folder you can copy. Link `_design/design.css` first, then the piece's own stylesheet, and keep `assets/` and `logo/` beside `components/`.

- `poster.html`: the lock and the papers in use, for an invented shop. `assets/poster.css` lays out that page alone; take the components, not this.
- `components/lock/`: pins on a key. `lock.html` is the markup, `lock.css` everything it needs to be seen, and `lock.js` an optional extra that lets the key be slid, with a mouse, a finger or, on its button, the arrow keys and Escape. The script reads the paths of two more pictures from `data-pin` and `data-key`, so when you move the pictures, change all three. It uses WebGL 2 in the reader's own browser, loads nothing else and sends nothing. Without it, and with reduced motion, the picture is the whole of it. The picture is clear round the pins, so give it a ground in the band colour, with nothing under it that must be read. The pins rise when the key slides: give the words above them a ground of their own, as the poster does.
- `components/key-schedule/`: up to four keys across, and any number of doors. Mark a place `opens` and write Opens in it, or leave the class off and write No; the pins follow the class. On a phone the names of the keys are repeated from `--key-1` to `--key-4`, so when yours are not House, Office, Cleaner and Caretaker, set those four on the article, in quotation marks, as well as in the heading row. Eight doors fit a Letter sheet and more go on to a second, with no door broken across the two. The pins are a sign and the same everywhere: never draw a real key's cuts.
- `components/job-sheet/`: one visit. Two to six lines of what was done, each with its time, and a bill of one to eight lines. Make the bill add up. Say what you left alone, or take that line out.
- `components/pin-chart/`: three to eight whole numbers. Give the figure `--most`, the largest of them, and each item its `--n`; write the number in words of its own beside it, as in the sample. The pins are brass alone and start from none, never from a number in between.
- `components/handover-card/`: two to four kinds of key and one line on what to do when one is lost. It prints 5.25 by 4.1 in, one to a page, and its foot is cut like a key on the screen; on card, cut it straight. Never put an address on it, because it hangs by the keys.
- `assets/lock.webp`: the pins on their key, 2400 by 854, clear round the edge. `assets/pin.webp` and `assets/key.webp` are the parts `lock.js` puts together: they are not pictures to show.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--shadow-*`, `--gradient-*`, `--logo`), never a literal colour, family or size. The steel and the brass of a pin are the only literal colours allowed, because they are metals.
- Keep every vocabulary pair at AA (4.5:1) in light and dark. The blue takes white type.
- Steel over brass means one thing: joints on one line for yes, off it for no. Always write the word as well. A count is brass alone.
- A cover's corner is `graphics/lock-corner.svg`, with `graphics/lock-corner-dark.svg` by night. It is drawn for the blue, so leave it off a pale page. The rule under a title is `graphics/key-edge.svg`, with `graphics/key-edge-dark.svg` by night, and goes on any page. Keep the pattern's art inside the tile's top-right 208 px.
- The display face has one weight, 400, and no italic. It is very wide: check a long door or street name at the size you set it. The text face has 400 and 700, with an italic at 400. Never ask for more.
- The papers print on US Letter and hold at margins of 0.4 to 0.75 in.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs. `logo/shear-line.svg` is a sample mark with no letters; replace it, `graphics/shear-line-dark.svg`, `graphics/shear-line-on-primary.svg` and `graphics/shear-line-on-primary-dark.svg` with the shop's own.
- Name the source of every picture you add in `CREDITS.md`.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
