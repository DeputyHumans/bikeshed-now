<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Blueprint, a design system for drawing sets, design proposals, site reports and specifications: Bikeshed Blueprint Display (Tomorrow, at one weight) for headings, Bikeshed Blueprint Text (Albert Sans) for everything read, drafting white on cyanotype blue for covers, blue linework on whiteprint paper for pages, and a fragment of plan in drafting white in the corner of every cover. No ornament under headings.

## Who reads it

People choosing a design for an architectural or building document, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--gradient-brand`, `--pattern`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep the cyanotype for covers, title slides and title blocks by day; a printed page is a whiteprint.
- Keep the plan pattern beside a cover's words, never under a paragraph or a table.
- Keep the red pencil for revisions, always beside the word, and for a chart's third series.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs. `logo/blueprint.svg` is a sample mark with no letters; replace it and its two variants in `graphics/` with the office's own.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
