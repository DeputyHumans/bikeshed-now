<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Pet Detective, a design system for a pet-finding agency's case papers: case reports, lost-pet posters, sightings logs and the search invoice. Bikeshed Pet Detective Display (Grandstander) for headings and figures, Bikeshed Pet Detective Text (Aleo) for everything read, a manila case folder with its tab on every cover and lying open on the desk, a paw-print trail in a cover's corner, serge blue for links on cream file paper.

## Who reads it

Owners of a lost pet and the neighbours helping, on a phone at night or on paper by a lamp post, and agents writing or styling those papers. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--rule-weight`), never a literal colour, family or size.
- Keep every vocabulary pair at WCAG AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep the folder in the gradients: the tab cut into a cover's top edge in `--gradient-brand`, the open folder on the desk in `--gradient-surface`. Keep the paw trail of `graphics/paw-trail.svg` in the tile's top right, above y 110, never under words.
- Keep `effects.css` to its grammar: effect properties and `url()` only to this design's own SVGs. `logo/pet-detective.svg` is a sample folder tab with a paw print knocked out and no letters; replace it with the agency's own mark.
- Give every sighting a time, a street and a source. Never promise to find a pet. Write as `VOICE.md` says.
- Never load a font, image or stylesheet from another site; ship every file in the bundle, with its licence.

## When you change it

Publish a new version with a one-line note saying what changed and why. Nothing confidential belongs in these files: every reader of the design reads them.
