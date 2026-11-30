<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Dot Matrix, a design system for what people read off a payroll bureau's printout: payslips, remittance advices, stock listings and batch run reports. Bikeshed Dot Matrix Display (Doto) for headings and figures printed in dots, Bikeshed Dot Matrix Mono (Azeret Mono) for labels and codes, Bikeshed Dot Matrix Text (Titillium Web) for everything read, green-bar stationery on every cover and the desk, feed holes down a cover's corner, plain paper inside.

## Who reads it

Employees, suppliers, storemen and operators, on paper or as a PDF, and agents writing or styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--rule-weight`), never a literal colour, family or size.
- Keep every vocabulary pair at WCAG AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep the stationery's period: the bars in `--gradient-brand` and in `graphics/tractor-feed.svg` are both 48 px on a 96 px period, starting at the top, so the pattern falls exactly on a cover's bars. Keep the feed holes in the margin strip at x 1536 to 1600, above y 400, never under a heading.
- Keep the mono to labels, codes and figures and Doto to headings of 28 px and up and figures; neither sets a paragraph or a slide's body.
- Keep `effects.css` to its grammar: effect properties and `url()` only to this design's own SVGs. `logo/dot-matrix.svg` is a sample sheet of stationery, feed holes down both margins and no letters; replace it with the bureau's own mark.
- Give every amount to the cent and every deduction in brackets. Write as `VOICE.md` says.
- Never load a font, image or stylesheet from another site; ship every file in the bundle, with its licence.

## When you change it

Publish a new version with a one-line note saying what changed and why. Nothing confidential belongs in these files: every reader of the design reads them.
