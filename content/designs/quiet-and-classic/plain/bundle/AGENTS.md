<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Plain, a design system for a team's everyday reports, notes, updates and invoices: the reader's own system fonts, a barely tinted page cut square, one slate blue, and hairline rules instead of boxes or shadows. Covers are paper too. Nothing to download.

## Who reads it

People choosing a design for routine documents, and agents styling the reports and notes they write. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--rule-weight`), never a literal colour, family or size.
- Keep every vocabulary pair at WCAG AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep it on system fonts: no font file, and nothing from another site.
- Keep the hairline the only structure: no shadow, ring, tint, pattern or motion in `effects.css`, and no rounded corner but a badge's. The band's only gradient is the hairline along its foot.
- Keep a cover on paper by day and dark by night; never a slab of colour, never pale at night.
- `logo/plain.svg` is a sample mark with no letters; replace it, and `graphics/plain-dark.svg`, with the team's own.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why. Nothing confidential belongs in these files: every reader of the design reads them.
