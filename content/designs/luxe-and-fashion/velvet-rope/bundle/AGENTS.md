<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Velvet Rope, a design system for a supper club's menus, invitations, private-dining proposals and bills: burgundy velvet covers lit from below, champagne card for pages, engraved capitals for names, covers and figures, and every card and slide set in a velvet mount with a gold fillet. Faces: Cinzel and Sofia Sans, renamed.

## Who reads it

People choosing a design for a restaurant's or a club's papers, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--shadow-*`, `--gradient-brand`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep the mount one band of velvet and one gold fillet: never doubled, thickened or filled, and never a shadow as well.
- Keep the display face to the display sizes; every heading and every sentence is in the text face.
- Keep covers velvet and pages champagne; a menu or a bill prints on its light scheme.
- Keep motion to the one arrival.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs.
- `logo/velvet-rope.svg` is a sample mark with no letters; replace it and `graphics/velvet-rope-*.svg` with the club's own.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
