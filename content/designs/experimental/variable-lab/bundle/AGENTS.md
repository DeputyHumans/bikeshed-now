<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Variable Lab, a design system for a type club's papers: the season of talks, membership renewals and their invoices, workshop bookings and members' specimen sheets. One typeface pulled two ways: every heading in Recursive's casual setting at 800, every line of reading in its linear setting, on a cool white page under lab-orange covers with a waterfall of one letter in their corner. Faces: Recursive, renamed, in two subsets.

## Who reads it

People choosing a design for a club's or a society's documents, and agents styling them. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--gradient-*`, `--surface-raised`, `--logo`, `--pattern`), never a literal colour, family or size.
- Keep every heading in the display face and every line of reading in the text face; never swap them, and never add a monospace setting.
- Keep every vocabulary pair at AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep the waterfall in the pattern tile's top right corner, outlines only, clear of any words.
- Keep motion to the one entrance; nothing loops or drifts.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs.
- `logo/variable-lab.svg` is a sample mark with no letters; replace it, `graphics/variable-lab-dark.svg` and `graphics/variable-lab-on-primary.svg` with the club's own.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
