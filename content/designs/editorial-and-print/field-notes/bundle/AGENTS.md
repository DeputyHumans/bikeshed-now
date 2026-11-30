<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Field Notes, a design system for survey reports, site notes, field guides and project diaries: Bikeshed Field Notes Display (Zilla Slab) for headings, Bikeshed Field Notes Text (Literata) for everything read, graphite on buff paper, one moss green, covers on a graphite board with a specimen tag hanging in the corner, the same tag tied under each section's heading, and a fern on a tag as the mark.

## Who reads it

People choosing a design for a field report, a guide or a diary, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--ornament`, `--pattern`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep the specimen tag in a cover's corner, under a section's heading and in the mark, and never over running text.
- Keep lining figures in the display roles: the slab's own figures are old-style.
- Keep motion to the one settle; nothing loops.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs. `logo/field-notes.svg` is a sample mark with no letters; replace it and its two variants in `graphics/` with the team's own.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
