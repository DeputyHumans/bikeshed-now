<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Holo Foil, a design system for a trading card publisher's paperwork: set checklists, release sheets, certificates of authenticity and the pre-order invoices it sends hobby shops. Every cover is a plate of iridescent foil, mint, ice blue, peach and a pale lilac round one catch of light; pages are plain paper with one antique gold for links and figures. Faces: Michroma for a cover's title only, Prompt for everything else, both renamed.

## Who reads it

People choosing a design for checklists, release sheets and shop invoices, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--gradient-*`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark, and keep every stop of the foil pale enough that the cover's ink holds 4.5:1 on it; the checks stay at 0 errors and 0 warnings.
- Keep the foil to covers, title slides, mastheads and the desk's corner; never under body text. Keep the two glints in `graphics/glints.svg`, in the tile's top right corner, never behind a word. No hard facets, brushing, horizon or spectral rainbow.
- Keep the display face to `display-lg`, and keep the centre dot in its nought (`fonts/OFL.txt` says how it is drawn), so a 0 in a title is never an O.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs.
- `logo/holo-foil.svg` is a sample mark with no letters; replace it, `graphics/holo-foil-dark.svg` and `graphics/holo-foil-on-primary.svg` with the publisher's own.
- Write any text in this design as `VOICE.md` says, and never state a card's market value or grade.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
