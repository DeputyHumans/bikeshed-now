<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Accessible, a design system for public services, education and readers with low vision or dyslexia: Bikeshed Accessible Sans at 19 px and up on a soft cream page, AAA contrast, heavy 2 px rules, underlined links, no motion.

## Who reads it

People choosing a design for documents a wide public must be able to read, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--rule-weight`), never a literal colour, family or size.
- Keep every vocabulary pair at WCAG AAA (7:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep body text at 19 px or more and nothing below 14 px (bold labels only), links underlined, both motion durations at 0 ms and both motion effects `none`.
- Keep `effects.css` to its grammar: a card's 2 px rule is its only edge, never a soft shadow; no ornament; the pattern is the pin in the top-right corner and nothing behind text. Keep the cover a cream notice in its ink frame by day and a deep sheet by night. `logo/accessible.svg` is a sample mark with no letters.
- Keep the vocabulary's roles and names; add a token rather than rename or remove one a template may use.
- Never load a font, image or stylesheet from another site; ship every file in the bundle, with its licence.
- Write any text in this design as `VOICE.md` says: plain language, alt text for every image.

## When you change it

Publish a new version with a one-line note saying what changed and why. Nothing confidential belongs in these files: every reader of the design reads them.
