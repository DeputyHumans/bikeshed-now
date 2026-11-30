<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Poster Child, a design system for a cycling club's race posters, event programmes, start lists and announcements: covers in the club's violet finished with a black and white chequer along their foot, tall condensed headlines (Anton, renamed) over Asap Condensed (renamed), paper white, heavy rules, flat surfaces and nothing else.

## Who reads it

People choosing a design for a document that announces one thing, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--gradient-brand`, `--gradient-surface`, `--rule-weight`, `--ornament`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep to the club's violet, black and paper white: no shadow, pattern or rounded corner; the chequer stays along a cover's foot, with nothing set on it, and its ornament goes under a section title, never a cover's.
- Keep motion to the one rise into place; nothing loops.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs.
- `logo/poster-child.svg` is a sample mark with no letters; replace it, `graphics/poster-child-on-primary.svg` and `graphics/poster-child-dark.svg` with the club's own.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
