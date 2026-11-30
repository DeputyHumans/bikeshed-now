<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Airmail, a design system for a letter-writing club's paperwork: the monthly newsletter, the letter that introduces a new pen pal, the yearly dues invoice and the spring meeting's deck. Covers are onionskin blue edged top and bottom with the airmail border, red and blue bars slanted with paper between; the same border runs along the top of the desk under every sheet, and the one accent is the border's red. Faces: Bree Serif and Alegreya, renamed.

## Who reads it

People choosing a design for a club's or a society's documents, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--gradient-*`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep the border to its two inks and paper, red, paper, blue, paper, at 45 degrees, in a strip along a cover's top and foot and the desk's top edge, never under a word.
- Add no perforated edge, postmark, rubber stamp or wavy cancellation: the border is the card.
- Keep red for links, one action and a figure; keep running text out of Bree Serif.
- Keep motion to the one entrance; nothing loops or drifts.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs.
- `logo/airmail.svg` is a sample mark with no letters; replace it and its forms in `graphics/` with the club's own.
- Write any text in this design as `VOICE.md` says: first names and towns only, dates to post by, humour in the club's ceremonies and never in the dues.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
