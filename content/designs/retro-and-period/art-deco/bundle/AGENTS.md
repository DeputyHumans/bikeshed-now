<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Art Deco, a design system for a dance hall's own papers: dance cards, ball tickets, a gala hire agreement and its invoice. Bikeshed Art Deco Display (Poiret One) sets the large titles in tall, thin geometric letters and Bikeshed Art Deco Text (Arvo) sets everything read; covers are lacquer black with a crown of gold setbacks in the corner, sheets are ivory card in black and old gold, and the desk under every sheet carries a gold cornice.

## Who reads it

People choosing a design for a hall's or a club's evening papers, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--rule-weight`), never a literal colour, family or size.
- Keep every vocabulary pair at WCAG AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep the display face to the large titles. Its family takes its figures, hyphen, dollar and per cent sign from `art-deco-figures.woff2`, Outfit at its lightest scaled to Poiret One's capitals (`fonts/fonts.css`), because Poiret One's zero is the letter O; never remove that rule, give the figures to a heavier face, or add Poiret One's own digits back.
- Keep it printable: paper always prints the light scheme, ivory card with black and gold ink. The lacquer black belongs to covers, title slides and posts, and by night to the whole screen; by night the band stays lacquer. Some pages set words straight on the desk, so it stays light by day.
- Keep `effects.css` to its grammar: effect properties and `url()` only to this design's own SVGs. `logo/art-deco.svg` is a sample mark, the hall's double doors, with no letters, and `graphics/setbacks.svg` the crown of setbacks over them, drawn large; keep the two different objects, so a cover never shows one motif twice, and keep the pattern's art in the tile's top right, x 1200 and over, fading out above y 110, never under words.
- Never load a font, image or stylesheet from another site; ship every file in the bundle, with its licence.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why. Nothing confidential belongs in these files: every reader of the design reads them.
