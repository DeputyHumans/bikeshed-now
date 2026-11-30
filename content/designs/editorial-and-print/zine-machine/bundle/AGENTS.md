<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Zine Machine, a design system for a music fanzine's issues, gig lists, tape-swap sheets, mail-order lists and the invoices for back issues: covers run off on fluorescent orange copy paper in black toner, pages in toner on grey-white, one cut-out headline in heavy capitals, typed headings and labels, and a sturdy slab for the reading. Faces: Rubik Mono One, Bitter and Courier Prime, renamed.

## Who reads it

People choosing a design for a fanzine or a scrappy newsletter, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--gradient-*`, `--surface-raised`, `--pattern`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Covers, title slides and social posts are the orange sheet (`--color-band`, `--gradient-brand`) with toner on it (`--color-on-band`); inside pages stay toner on grey-white.
- Keep the display face to display-lg, the one cut-out headline, never a paragraph, a slide heading or a figure; keep its `unicode-range` to letters, so figures fall through to the typewriter.
- Keep orange inside a page to a sticker or a second action, always with black on it.
- Keep the speckle on the orange sheet only, at its right edge, never under words. Keep `--ornament` at none: a title takes no strip under it.
- Keep motion at none; nothing moves.
- Keep `effects.css` to its grammar: effect properties, `url()` only to this design's own SVGs; no glow and no offset shadow.
- `logo/zine-machine.svg` is a sample mark with no letters; replace it, `graphics/zine-machine-dark.svg` and `graphics/zine-machine-on-primary.svg` (the mark in grey-white, for a toner block) with the zine's own.
- Write any text in this design as `VOICE.md` says: jokes in names, never in facts.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
