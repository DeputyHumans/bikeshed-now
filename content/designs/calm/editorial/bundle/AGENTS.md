<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Editorial, a design system for articles, case studies, research and announcements: Bikeshed Editorial Display for headlines over Bikeshed Editorial Text for reading, warm paper, one rust accent, an asterism between sections and a rust opener.

## Who reads it

People choosing a design for documents meant to be read through, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`), never a literal colour, family or size.
- Keep every vocabulary pair at WCAG AA (4.5:1) in light and dark; the design's page shows the checks, and they stay at 0 errors and 0 warnings.
- Keep the vocabulary's roles and names; add a token rather than rename or remove one a template may use.
- Keep the display face for display and headline roles only.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs. `logo/editorial.svg` is a sample mark with no letters.
- Never load a font, image or stylesheet from another site; ship every file in the bundle, with its licence.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why. Nothing confidential belongs in these files: every reader of the design reads them.
