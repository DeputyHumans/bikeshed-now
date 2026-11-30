<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Technical, a design system for engineering documents: design docs, decision records and architecture reviews. Bikeshed Technical Sans (IBM Plex Sans) for prose, Bikeshed Technical Mono (IBM Plex Mono) for code, ids and labels, blueprint-tinted paper, one engineering blue, and the measure of graph paper on the desk under every sheet, in the corner of every cover and as a scale rule under a section title.

## Who reads it

People choosing a design for engineering documents, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--font-mono`, `--spacing-*`, `--radius-*`), never a literal colour, family or size.
- Keep every vocabulary pair at WCAG AA (4.5:1) in light and dark; the design's page shows the checks, and they stay at 0 errors and 0 warnings.
- Keep the vocabulary's roles and names; add a token rather than rename or remove one a template may use.
- Keep the type sizes on the 1.125 scale from the 16 px body, and spacing on the 8 px grid.
- Keep the graph paper on the desk round a sheet and in a cover's corner, never behind body text or code; keep the scale rule to one under a section title, never on a cover; keep motion at none.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs. `logo/technical.svg` is a sample mark with no letters; replace it, `graphics/technical-dark.svg` and `graphics/technical-on-primary.svg` with the team's own.
- Never load a font, image or stylesheet from another site; ship every file in the bundle, with its licence.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs in these files: every reader of the design reads them.
