<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Classic, a design system for CVs, cover letters and anything printed: one text serif (Bikeshed Classic Serif), black ink on white, a single oxblood accent.

## Who reads it

People choosing a design for a CV, a letter or a printed pack, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`), never a literal colour, family or size, except a print-only `pt` size.
- Keep every vocabulary pair at WCAG AA (4.5:1) in light and dark; the design's page shows the checks, and they stay at 0 errors and 0 warnings.
- Keep the vocabulary's roles and names; add a token rather than rename or remove one a template may use.
- Keep it print-first: check A4 and US Letter, and keep anything that must survive black-and-white printing out of colour alone.
- Never load a font, image or stylesheet from another site; ship every file in the bundle, with its licence.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why. Nothing confidential belongs in these files: every reader of the design reads them.
