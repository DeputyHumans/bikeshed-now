<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Sunday Supplement, a design system for recipe features, market reports, recipe letters and the subscription letters and invoices of a small food publisher, read as a weekend food magazine is: warm white paper, big high-contrast headlines in Gloock, a two-line drop cap opening every feature, wide pull quotes and a bright royal ink blue, with a solid ink-blue cover band and a corner of the back page's crossword at its top right. Faces: Gloock and Source Serif 4, renamed.

## Who reads it

People choosing a design for a recipe feature, a recipe letter or a small food publisher's paperwork, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--font-*`, `--gradient-*`, `--surface-raised`, `--initial-letter`, `--logo`), never a literal colour, family or size.
- The drop cap is `--initial-letter: 2`. Markdown documents get it on the paragraph under the title. In an HTML page, draw it on the first paragraph of a feature only: `::first-letter { initial-letter: var(--initial-letter); font-family: var(--font-headline); color: var(--color-primary); }`. Leave it off when the paragraph opens with a figure, a quotation mark or a non-Latin letter.
- Keep Gloock (`--font-headline`) at 20 px and above; set anything smaller in the text face.
- Keep every vocabulary pair at AA (4.5:1) in light and dark, and the cover band deep ink blue in both; the checks stay at 0 errors and 0 warnings.
- Keep motion to the one settle; nothing loops.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs.
- `logo/sunday-supplement.svg` is a sample mark with no letters; replace it, `graphics/sunday-supplement-dark.svg` and `graphics/sunday-supplement-on-primary.svg` with the publisher's own masthead mark.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
