<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Plain, a design system for everyday reports, notes and updates: the reader's own system fonts, near-black on white, one blue for links, soft depth. No font to download.

## Who reads it

People choosing a design for routine documents, and agents styling the reports and notes they write. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`), never a literal colour, family or size.
- Keep every vocabulary pair at WCAG AA (4.5:1) in light and dark; the design's page shows the checks, and they stay at 0 errors and 0 warnings.
- Keep the vocabulary's roles and names; add a token rather than rename or remove one a template may use.
- Keep it on system fonts: no font file, and nothing from another site. Its only files are its sample logo and its three-dot ornament, and `effects.css` keeps to its grammar.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why. Nothing confidential belongs in these files: every reader of the design reads them.
