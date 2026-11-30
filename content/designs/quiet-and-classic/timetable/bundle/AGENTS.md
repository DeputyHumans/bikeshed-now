<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Timetable, a design system for schedules, rate sheets, service notices and operations decks: a railway timetable on paper. Its calling card is the line: covers in a transit line's own cyan with a fragment of the line diagram in the corner. A route strip under each section title is a supporting detail; fine rules and figures line up on a strict twelve-column grid, and signal red kept for the one departure that changed. One face, Instrument Sans renamed Bikeshed Timetable.

## Who reads it

People choosing a design for a timetable, a notice or a deck, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--ornament`, `--pattern`, `--gradient-*`, `--logo`), never a literal colour, family or size.
- Covers, title slides and mastheads go on the band (`--gradient-brand` with `--color-on-band`); inside pages stay on the blue-white page.
- Put the route strip (`--ornament`), a supporting detail, under section titles only, never under a cover's title. The diagram fragment (`--pattern`) never sits under a timetable or a paragraph.
- Keep signal red (`--color-error`) to a changed or cancelled departure, always with its word; links, figures and charts take the line's petrol (`--color-primary`).
- Set times, wagon numbers and amounts in tabular figures in their own column, right-aligned; a lone figure lining and proportional.
- Keep every vocabulary pair at AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep motion to the one settling entrance; nothing flips, ticks or loops.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs.
- `logo/timetable.svg` is a sample mark with no letters; replace it, `graphics/timetable-dark.svg` and `graphics/timetable-on-primary.svg` with the operator's own.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
