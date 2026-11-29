<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Nightglow, a design system for pitch decks, launches and product docs: an aurora brand ground, frosted-glass panels, one violet glow, drawn dark first. Faces: Space Grotesk, Manrope and JetBrains Mono, renamed.

## Who reads it

People choosing a design for a deck or a launch, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--gradient-*`, `--surface-raised`, `--glow`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark, and every aurora stop at 4.5:1 with on-primary; the checks stay at 0 errors and 0 warnings.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs.
- `logo/nightglow.svg` is a sample mark with no letters; replace it, and `graphics/nightglow-on-primary*.svg`, with the team's own.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why. Nothing confidential belongs here: every reader of the design reads these files.
