<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Hearth, a design system for a small wool company's pattern leaflets, workshop invoices, shade cards and newsletters: cream wool pages, bark-brown ink, pine-green links, wool-red covers with a knitted band of cream stitches across their top, and ribbing behind every sheet and slide. Faces: Petrona and Figtree, renamed.

## Who reads it

People choosing a design for a pattern, an invoice or a newsletter, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--pattern`, `--gradient-surface`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep the knitted band on covers, title slides and mastheads, across the top and above the title, never behind a paragraph or a figure; keep the ribbing around sheets, never under words.
- Keep wool red to covers, the mark and one highlight a page; links and actions are pine.
- Keep motion to the one settle; nothing loops.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs.
- `logo/hearth.svg` is a sample mitten with no letters; replace it and `graphics/hearth-*.svg` with the business's own mark.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
