<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Mild Panic, a design system for the production side of events: run sheets, countdown checklists, supplier call sheets and invoices. Warning-yellow covers with hand-drawn exclamation marks and a sweat drop in the corner, white pages in one hand-lettered face, and a soft yellow halo round the one figure everyone is worried about. Deep olive covers with yellow words by night. Face: Shantell Sans, renamed.

## Who reads it

Crews, stage managers and suppliers reading in a hurry, often on a phone, and the client who pays the invoice; agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--gradient-*`, `--surface-raised`, `--glow`, `--logo`, `--pattern`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep the yellow on covers, title and closing slides, mastheads and posts; pages stay white. Never stripes, never rays.
- Keep the panic in `graphics/panic.svg` and `graphics/panic-dark.svg` whole in the top right of the tile, above y 107 and right of x 1374, so nothing ever runs under words.
- Keep the glow to one figure a page, its blur at 12 px or under, and never on body text or a heading.
- Keep the face's bounce pinned flat in running text, and figures lining.
- Keep motion to the one entrance; nothing loops.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs.
- `logo/mild-panic.svg` is a sample mark with no letters; replace it, `graphics/mild-panic-dark.svg`, `graphics/mild-panic-on-primary.svg` and `graphics/mild-panic-on-primary-dark.svg` with the team's own.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
