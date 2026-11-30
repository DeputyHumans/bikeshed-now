<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Swiss Glitch, a design system for what a design studio hands over at the end of a project: the brand handbook, the grid and type specification, the project timeline and the hand-over invoice. A strict grid in one grotesque (Schibsted Grotesk, renamed), black, white and one electric blue, with one slice of every cover slipped sideways.

## Who reads it

People choosing a design for a handbook, a specification or a hand-over pack, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--gradient-*`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep exactly one slice on a cover, horizontal, moving the black field's edge to the right. Never add a second, never slice a word, and keep body text off the black field.
- Keep corners square and shadows off; a card's one edge is its hairline.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs.
- `logo/swiss-glitch.svg` is a sample mark with no letters; replace it, `graphics/swiss-glitch-dark.svg` and `graphics/swiss-glitch-on-primary.svg` with the client's own.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
