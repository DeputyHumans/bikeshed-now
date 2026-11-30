<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Editorial, a design system for long reads: features, essays, case studies and research meant to be read to the end. Bikeshed Editorial Display (Libre Caslon Display) for headlines over Bikeshed Editorial Text (Newsreader) for reading, ivory paper, one oxblood ink for covers and links, and a gilt printer's fleuron under every section title and on the binder's label that is its mark.

## Who reads it

People choosing a design for documents meant to be read through, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`), never a literal colour, family or size.
- Keep every vocabulary pair at WCAG AA (4.5:1) in light and dark; the design's page shows the checks, and they stay at 0 errors and 0 warnings.
- Keep the vocabulary's roles and names; add a token rather than rename or remove one a template may use.
- Keep the display face for display and headline roles only, in its one weight; never for body text, captions or labels.
- Keep the type sizes on the 1.2 scale from the 19 px body, and the gilt fleuron as the one ornament.
- Keep the cover a deep oxblood with paper-coloured type in both schemes, and never put the fleuron on a cover.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs. `logo/editorial.svg` is a sample mark with no letters.
- Never load a font, image or stylesheet from another site; ship every file in the bundle, with its licence.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs in these files: every reader of the design reads them.
