<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Sourdough, a design system for what a bakery sends: order sheets, standing orders, menus and invoices on flour-white paper, with round fat headlines, crust browns and a rye green, the flour spirals of a proving basket on covers and a scored loaf between sections. Faces: Bagel Fat One and Karla, renamed.

## Who reads it

People choosing a design for a bakery's or café's paperwork, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--gradient-*`, `--pattern`, `--ornament`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark, and every cover stop at 4.5:1 with its flour-white words; the checks stay at 0 errors and 0 warnings.
- Keep the basket spirals behind headings on covers, never under running text or a price.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes that end at rest, `url()` only to this design's own SVGs. No glow, and nothing that keeps moving.
- `logo/sourdough.svg` is a sample mark with no letters; replace it, and `graphics/sourdough-*.svg`, with the bakery's own.
- Write any text in this design as `VOICE.md` says: exact about quantities, times and allergens.

## When you change it

Publish a new version with a one-line note saying what changed and why. Nothing confidential belongs here: every reader of the design reads these files.
