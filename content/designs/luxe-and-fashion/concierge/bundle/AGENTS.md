<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Concierge, a design system for a hotel's front desk: welcome letters, guest folios, group-booking confirmations and the concierge's itinerary for a guest's day. Every cover is a plate of brushed brass with the lift's floor dial engraved in its corner, the type is navy ink on cream card, and the desk under every sheet has a brass rail along its top and a brass kick plate along its foot; by night the cover is navy lacquer with the dial in brass. Faces: Forum and Libre Caslon Text, renamed.

## Who reads it

People choosing a design for a hotel's guest documents, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--gradient-*`, `--surface-raised`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark, and the navy type at 4.5:1 on the darkest stop of the brass plate; the checks stay at 0 errors and 0 warnings.
- Keep the brass to the plate, the dial, the rail and the kick plate, its stops in brass's own range; keep the night cover navy with cream type.
- Keep Forum in mixed case, and every figure that matters in the text face at 600 or 700.
- Keep `effects.css` to its grammar: effect properties, no keyframes, `url()` only to this design's own SVGs.
- `logo/concierge.svg` is a sample mark with no letters; replace it, `graphics/concierge-dark.svg` and `graphics/concierge-on-primary.svg` with the hotel's own.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
