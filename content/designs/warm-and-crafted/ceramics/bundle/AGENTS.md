<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Ceramics, a design system for what a pottery studio sends: commission letters and their invoices, class schedules and firing letters on stoneware-white paper, with a calm serif, celadon glaze green, soft corners and wide margins, and the foot of a glazed pot, bare speckled clay with the glaze running over it, in the corner of every cover and behind every sheet. Faces: Brygada 1918 and Mulish, renamed.

## Who reads it

People choosing a design for a studio's or a maker's paperwork, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--gradient-*`, `--pattern`, `--ornament`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark, and every stop of the glaze band at 4.5:1 with white; the checks stay at 0 errors and 0 warnings.
- Keep the clay corner to the corner of a cover, never under running text, and the glaze strip to a title and the breaks between main parts.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes that end at rest, `url()` only to this design's own SVGs. No glow, and nothing that keeps moving.
- `logo/ceramics.svg` is a sample mark with no letters; replace it, and `graphics/ceramics-*.svg`, with the studio's own.
- Write any text in this design as `VOICE.md` says: unhurried, exact about sizes and dates, honest about glaze.

## When you change it

Publish a new version with a one-line note saying what changed and why. Nothing confidential belongs here: every reader of the design reads these files.
