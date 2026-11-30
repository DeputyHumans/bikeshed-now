<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Office Party, a design system for what a workplace's social committee sends round: the staff newsletter, party notices, sign-up sheets and leaving collections. Bikeshed Office Party Display (Gluten) for headings and figures, Bikeshed Office Party Text (Sarabun) for everything read, a party-magenta cover with confetti in its corner, balloons tied at the top of the desk under every sheet, raspberry for links on a pale pink page.

## Who reads it

Colleagues inside one workplace, at a desk or on a phone, and agents writing or styling those notices. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--rule-weight`), never a literal colour, family or size.
- Keep every vocabulary pair at WCAG AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep the confetti in the corner: `graphics/confetti.svg` draws only in the top right of its 1600 px tile, above where a cover's figure card begins, and never under words. Keep the balloons in `--gradient-surface` at the desk's top right, beside the sheet.
- Keep `effects.css` to its grammar: effect properties and `url()` only to this design's own SVGs. `logo/office-party.svg` is a sample run of bunting with no letters; replace it with the committee's own mark.
- Put the date, time and room in the first two lines of a notice; never make a fact the joke. Write as `VOICE.md` says.
- Never load a font, image or stylesheet from another site; ship every file in the bundle, with its licence.

## When you change it

Publish a new version with a one-line note saying what changed and why. Nothing confidential belongs in these files: every reader of the design reads them.
