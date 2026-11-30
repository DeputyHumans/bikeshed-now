<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Clearance Sale, a design system for what a discount shop or warehouse sends out: sale flyers, price lists, quotes and invoices on a canary-yellow page, with fat signwriter capitals, red price tags, a red band of sunburst rays and a starburst price badge under every title. Faces: Bungee and Bai Jamjuree, renamed.

## Who reads it

People choosing a design for a shop's flyers and paperwork, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--gradient-*`, `--pattern`, `--ornament`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark, and the yellow on the band at 4.5:1 on its lighter ray; the checks stay at 0 errors and 0 warnings.
- One starburst price and one red button a page. Keep the pattern and the sunburst behind headlines, never under running text or a price.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes that end at rest, `url()` only to this design's own SVGs. No glow, no soft shadow, and nothing that keeps moving.
- `logo/clearance-sale.svg` is a sample mark with no letters; replace it, and `graphics/clearance-sale-*.svg`, with the shop's own.
- Write any text in this design as `VOICE.md` says: the jokes in the names, never in a price, a date or a term.

## When you change it

Publish a new version with a one-line note saying what changed and why. Nothing confidential belongs here: every reader of the design reads these files.
