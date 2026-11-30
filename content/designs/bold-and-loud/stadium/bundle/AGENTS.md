<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Stadium, a design system for a football league's fixture lists, tables and club invoices: a floodlit pitch, deep green mown in stripes on covers and pale behind sheets, floodlight white, stencilled letters and figures hung in framed number plates (Saira Stencil One and Saira, renamed), and a penalty area's markings in a cover's corner.

## Who reads it

People choosing a design for a sports club or league, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--surface-raised`, `--shadow-*`, `--gradient-brand`, `--gradient-surface`, `--pattern`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep the mown stripes to covers, bands and the pale ground behind sheets; keep the penalty area faint, top right of a cover, never behind words or a table; keep amber and orange to lamps and charts, never under text.
- Keep motion to the one flip into place; nothing loops.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs.
- `logo/stadium.svg` is a sample mark with no letters; replace it and `graphics/stadium-on-primary.svg` with the league's own badge.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
