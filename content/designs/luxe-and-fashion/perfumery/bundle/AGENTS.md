<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Perfumery, a design system for a perfume house's release cards for a new scent, fragrance sheets, stockist orders and newsletters: blush covers cut in facets of one pink range (smoke by night), an atomiser's mist, a frosted-glass label on the cover and frosted sheets inside, and a delicate serif over a calm sans. Faces: Bellefair and Rethink Sans, renamed.

## Who reads it

People choosing a design for a scent, beauty or small-batch maker's papers, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--surface-raised`, `--backdrop`, `--gradient-brand`, `--pattern`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark, and every word on the frosted label at 4.5:1 against the cover's darkest point; the checks stay at 0 errors and 0 warnings.
- Keep frosted glass to two panels a screen, on covers and cards, never behind running text.
- Keep the facets in one pink range; the cover is blush by day and smoke by night, never pale at night.
- Keep motion to the one clearing into focus; nothing loops.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs.
- `logo/perfumery.svg` is a sample mark with no letters; replace it and `graphics/perfumery-*.svg` with the house's own.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
