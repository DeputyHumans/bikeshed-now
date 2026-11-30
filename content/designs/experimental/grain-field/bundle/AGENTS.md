<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Grain Field, a design system for a voice studio's papers: session bookings, take sheets, edit notes and invoices. Bikeshed Grain Field Display (Noto Serif Display at its narrowest width) for titles, headings and figures, Bikeshed Grain Field Text (Host Grotesk) for everything read, one dusk violet on paper warmed by the last of the light, and every cover a grey-mauve dusk with one copper glow low in its bottom right and film grain in its top right.

## Who reads it

Podcasters, voice actors and narrators reading what a studio sends them, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--rule-weight`), never a literal colour, family or size.
- Keep every vocabulary pair at WCAG AA (4.5:1) in light and dark, and the cover's light ink at 4.5:1 on the copper glow, the brightest stop of the dusk; the checks stay at 0 errors and 0 warnings.
- Keep the serif at 21 px and above, in sentence case: 400 for words, 500 for a price or a quote, 600 only for a slide's figures and closing line (`display-md`). Keep the copper glow in the cover's bottom right, where no template sets words, and keep it the only saturated colour in the dusk.
- Keep `effects.css` to its grammar: effect properties and `url()` only to this design's own SVGs. `logo/grain-field.svg` is a sample mark with no letters; `graphics/grain.svg` is the cover's grain, and its grain stays in the tile's top-right corner, right of x 1180 and above y 170, never under a word.
- Never load a font, image or stylesheet from another site; ship every file in the bundle, with its licence.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why. Nothing confidential belongs in these files: every reader of the design reads them.
