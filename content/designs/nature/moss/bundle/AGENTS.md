<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Moss, a design system for the papers of tree work: the quote with its method statement, the notice to neighbours, the aftercare letter and the invoice. Bikeshed Moss Display (Alike Angular) for titles and headings in sentence case, Bikeshed Moss Text (Merriweather Sans) for everything read, every column of figures and, at 700 in olive, the figure a slide is about, deep olive ink on a pale stone paper, an acorn as the sample mark, and the light of an old wood as its calling card: a canopy seen from below against the sun in a cover's top-right corner, and sunflecks in the leaf shade of the desk under every sheet.

## Who reads it

People choosing a design for a quote, a notice or a letter about trees, and agents styling those documents. Its readers are the client who pays and the neighbour over the fence, often on a phone, often on paper. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--rule-weight`), never a literal colour, family or size.
- Keep every vocabulary pair at WCAG AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep the display face at its one weight: never ask for a bold of it. Figures in a column take the text face's tabular figures.
- Keep it quiet: olive only in titles, links, figures and rules; covers, title slides and social cards are the moss band.
- Keep `effects.css` to its grammar: effect properties and `url()` only to this design's own SVGs. `graphics/canopy.svg` keeps its leaves in the tile's top-right corner, x 1140 and over and y 104 and under, so nothing runs under a word or the first screen's figure card. The sunflecks on the desk stay in its shaded top-right corner, beside the sheet, never on it.
- Never load a font, image or stylesheet from another site; ship every file in the bundle, with its licence.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why. Nothing confidential belongs in these files: every reader of the design reads them.
