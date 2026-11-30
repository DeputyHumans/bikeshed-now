<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Arcade Cabinet, a design system for the papers of an arcade corner: leaderboards, brackets, house rules, out-of-order notices, and the booking and invoice for a tournament night. Bikeshed Arcade Cabinet Display (Jersey 10) for titles, scores and closing lines, Bikeshed Arcade Cabinet Text (Chakra Petch) for everything read, Bikeshed Arcade Cabinet Mono (Space Mono) for labels, figures and code; a marquee-violet band for covers, pale printout paper by day, and fine scanlines on the desk behind every sheet and slide.

## Who reads it

People choosing a design for a games room's papers, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--rule-weight`), never a literal colour, family or size.
- Keep every vocabulary pair at WCAG AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep the pixel face to the display roles: a title, a name, a section number, a score or a closing line, never a paragraph. Its glyphs are enlarged by 140 % in the font file itself, as `fonts/OFL.txt` says, so rebuild it the same way, and check that every deck still fits after any change to a face or its tracking.
- Keep paper printable: the violet slab is for covers, title slides and social cards, and the scanlines live on the desk (`--gradient-surface`), never under words. Shadows are for the screen by day; by night a sheet is lifted by lightness.
- Keep `effects.css` to its grammar: effect properties and `url()` only to this design's own SVGs. `logo/arcade-cabinet.svg` is a sample sprite with no letters, and `graphics/marquee.svg` is the cover's small screen with its ranked table and scanlines, kept in the tile's top right above y 110, with no letters or figures and never the sock, which is the mark.
- The text face has no parentheses, by design; the reader's own sans draws them.
- Never load a font, image or stylesheet from another site; ship every file in the bundle, with its licence.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why. Nothing confidential belongs in these files: every reader of the design reads them.
