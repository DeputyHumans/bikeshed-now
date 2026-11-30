<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Two Ink, a design system for gig posters, art prints, postcards and a print studio's price sheets and invoices: two flat inks, fluorescent pink and a deep federal blue, on off-white paper, with the second ink a few points off register. Faces: Bricolage Grotesque and Work Sans, renamed.

## Who reads it

People choosing a design for a poster, an art print, an announcement or a studio's paperwork, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--gradient-*`, `--surface-raised`, `--glow`, `--pattern`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark, including the blue type on every stop of the pink band; the checks stay at 0 errors and 0 warnings.
- Keep `--glow` the figure's echo in the other ink: a text shadow, 3 px down and right, no blur, federal blue printed as a light screen, `#8ea2ee`, by day and a lifted blue by night, and on one figure a page. Never blend pink into blue: a tone is a solid or a screen of dots.
- Keep the halftone pattern along a cover's top edge, on bands and title slides, never under running text, a table or a figure. Add no ornament: the echo and the halftone carry the drift.
- Keep motion to the one settle into register; nothing loops.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs.
- `logo/two-ink.svg` is a sample mark with no letters; replace it, `graphics/two-ink-dark.svg` and `graphics/two-ink-on-primary*.svg` with the studio's own.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
