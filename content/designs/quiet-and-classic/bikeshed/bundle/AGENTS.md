<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Bikeshed's own design system: Bikeshed Sans and its italic, ink on white, one violet accent with a stroke of it under every title, and a magenta mark for the passage that matters. For proposals, plans and decks that should read as Bikeshed's.

## Who reads it

People choosing a design for a folder or a document, and agents styling documents with it. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--gradient-brand`), never a literal colour, family or size.
- Keep every vocabulary pair at WCAG AA (4.5:1) in light and dark; the design's page shows the checks, and they stay at 0 errors and 0 warnings.
- Keep the vocabulary's roles and names; add a token rather than rename or remove one a template may use.
- The colours are the app's own; a copy that changes them is a different design and takes a different name.
- Keep violet off whole sections: a brand band is ink by day and the dark panel colour by night, never pale, with the paint along its foot.
- Never load a font, image or stylesheet from another site; ship every file in the bundle, with its licence.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why. Nothing confidential belongs in these files: every reader of the design reads them.
