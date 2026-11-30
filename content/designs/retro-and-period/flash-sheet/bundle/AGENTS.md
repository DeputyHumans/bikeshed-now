<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Flash Sheet, a design system for a tattoo studio's paperwork: the consent form, the aftercare card, the booking deposit invoice and the guest-artist notice. Covers are aged flash paper pinned at the corners, with a corner of flash in their top right, a banner scroll and a nautical star in heavy black outline and flat inks; every card and sheet is ringed in black, and the one accent is a swallow's blue. Faces: Passion One and Radio Canada, renamed.

## Who reads it

People choosing a design for a studio's or a craftsperson's documents, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--gradient-*`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep the flash to a cover's top right corner and the pins to its corners, in heavy black outline with flat inks, never under a word, never with a gradient or a white die-cut border.
- Keep blue for links, one action and a figure; keep running text, answers and aftercare steps out of Passion One.
- Keep motion to the one entrance; nothing loops or drifts.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs.
- `logo/flash-sheet.svg` is a sample mark with no letters; replace it and its forms in `graphics/` with the studio's own.
- Write any text in this design as `VOICE.md` says: plain about health and consent, every question answerable with no, and never a joke about pain or regret.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
