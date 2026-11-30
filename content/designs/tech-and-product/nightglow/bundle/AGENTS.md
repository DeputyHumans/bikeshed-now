<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Nightglow, a design system for launch decks, product announcements and launch-night programmes, drawn for the dark first: every cover a deep night sky with a northern-lights band of green into teal across its top, by day and by night, frosted panels and one soft white glow by night. Faces: Sora, Funnel Sans and JetBrains Mono, renamed.

## Who reads it

People choosing a design for a deck or a launch, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--gradient-*`, `--surface-raised`, `--glow`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark, and every aurora stop at 4.5:1 with the text drawn over it; the checks stay at 0 errors and 0 warnings.
- Keep the aurora's stops to the sky's own colours, green into teal over night, with no violet, and keep every cover a night sky with white type in both schemes; keep the glow near-white, without an outline, and on one figure a page.
- Keep motion to the one entrance; nothing loops or drifts.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs.
- `logo/nightglow.svg` is a sample mark with no letters; replace it, `graphics/nightglow-dark.svg` and `graphics/nightglow-on-primary.svg` with the team's own.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
