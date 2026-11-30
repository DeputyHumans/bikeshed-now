<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Market Stall, a design system for what a farmers' market or farm shop sends: stall lists, price boards, newsletters and pitch invoices, with chalkboard covers keeping last week's chalk in their corner, brush-lettered headlines, chalk on a strip of board under a headline, kraft-paper panels and prices big enough to read from the aisle. Faces: Caveat Brush and Cabin, renamed.

## Who reads it

People choosing a design for a market's or food producer's paperwork, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--gradient-*`, `--pattern`, `--ornament`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark, and the chalk words at 4.5:1 on every part of the chalkboard; the checks stay at 0 errors and 0 warnings.
- Keep the chalkboard and its old chalk for covers and mastheads, never under running text or a price list, and the chalk strip to one headline a section, never under a cover's title.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes that end at rest, `url()` only to this design's own SVGs. No glow, and nothing that keeps moving.
- `logo/market-stall.svg` is a sample mark with no letters; replace it, and `graphics/market-stall-*.svg`, with the market's own.
- Write any text in this design as `VOICE.md` says: neighbourly, and exact about times, pitches and prices with their units.

## When you change it

Publish a new version with a one-line note saying what changed and why. Nothing confidential belongs here: every reader of the design reads these files.
