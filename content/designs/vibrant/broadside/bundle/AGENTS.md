<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Broadside, a design system for case studies, announcements and one-pagers: extra condensed capitals, red and cobalt blocks on newsprint, a hard grid and hard shadows. One family, Archivo, at two widths, renamed.

## Who reads it

People choosing a design for something that must stop a reader, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--gradient-brand`, `--shadow-*`, `--display-case`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings. The press yellow is never a ground for text.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs.
- `logo/broadside.svg` is a sample mark with no letters; replace it, and `graphics/broadside-on-primary*.svg`, with the team's own.
- Write any text in this design as `VOICE.md` says: never type capitals.

## When you change it

Publish a new version with a one-line note saying what changed and why. Nothing confidential belongs here: every reader of the design reads these files.
