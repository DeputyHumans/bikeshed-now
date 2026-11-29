<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Silverpoint, a design system for documents judged before they are read: a jeweller's estimates and valuations, private letters, CVs. Ivory, ink and graphite, a double silver hairline round every card and sheet, a high-contrast serif with room around it, and a sheen that crosses the cover once. Faces: Cormorant Garamond and Jost, renamed.

## Who reads it

People choosing a design for a document judged on its quality at a glance, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--gradient-brand`, `--shadow-2`, `--rule-weight`, `--rule-style`, `--pattern`, `--ornament`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark, and every satin stop at 4.5:1 with on-band; the satin stays dark by night too. The checks stay at 0 errors and 0 warnings.
- Keep the frame the only edge: `--shadow-2` is the two silver rings, a framed card has no border of its own, and nothing casts a shade or glows.
- Keep rows to one hairline: the engraved pair belongs under a head and above a total.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes that end at rest, `url()` only to this design's own SVGs. The shimmer runs once; nothing loops.
- `logo/silverpoint.svg` is a sample mark with no letters; replace it, and `graphics/silverpoint-*.svg`, with the client's own.
- Write any text in this design as `VOICE.md` says: no superlatives.

## When you change it

Publish a new version with a one-line note saying what changed and why. Nothing confidential belongs here: every reader of the design reads these files.
