<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Bureaucracy Deluxe, a design system for forms and their paper trail: request forms, approvals, expense claims, change requests and sign-off sheets. Covers are carbon-copy blue-violet with one rubber stamp pressed in red across the top-right corner, the carbon is the desk under every sheet with the same stamp pressed once in its corner, and fields are set in a sturdy serif on pale form paper. Faces: Stardos Stencil, for one stencilled line, and IBM Plex Serif, both renamed.

## Who reads it

People choosing a design for a form, a claim or a sign-off sheet, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--gradient-*`, `--surface-raised`, `--pattern`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep the stamp rectangular, off square and in the top-right corner of a cover, with no letters in it; never a round seal, and never under a word.
- Keep the stencil face to display-lg alone; headings, statements and figures stay in the text face.
- Keep humour in names and voice; every figure, date and instruction is exactly true.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs.
- `logo/bureaucracy-deluxe.svg` is a sample mark with no letters; replace it, `graphics/bureaucracy-deluxe-dark.svg` and `graphics/bureaucracy-deluxe-on-primary.svg` with the office's own.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
