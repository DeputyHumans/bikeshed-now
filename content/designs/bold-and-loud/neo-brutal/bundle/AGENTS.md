<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Neo Brutal, a design system for pitches, campaign plans, one-pagers and invoices from a studio that wants to be remembered: off-white paper, black type in Archivo Black and Rubik (renamed), flat acid-lime covers in thick black frames (deep magenta by night), a square-cut scrap of pink card taped to every cover, square corners, and every card pinned over a sheet of hot-pink card six pixels down and right.

## Who reads it

People choosing a design for a loud, playful document, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--shadow-*`, `--gradient-*`, `--surface-raised`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep every offset an unblurred sheet of the pink card with a black edge, every radius at 0, and lg between cards so the sheets never touch.
- Keep motion to the one drop into place; nothing loops.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs.
- `logo/neo-brutal.svg` is a sample mark with no letters (a cut-card bang); replace it, `graphics/neo-brutal-on-primary.svg` and `graphics/neo-brutal-dark.svg` with the studio's own.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
