<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Pink Tape, a design system for a small law practice's papers: letters of advice, engagement letters, briefs to counsel and fee notes. Cream laid paper, numbered paragraphs, a dusky mauve ink, and faded pink tape knotted across the corner of every first page and cover and crossing the desk. Faces: Libre Baskerville and EB Garamond, renamed.

## Who reads it

People choosing a design for a practice's letters and briefs, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--rule-weight`, `--gradient-*`, `--logo`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Number the paragraphs of a letter of advice or a brief; give every fee its rate, hours and figure.
- Keep the tape's art in the tile's top-right corner, from x 1150 and above y 180, opaque and keylined, and the desk's two strands in its top-right corner; never across text.
- Keep the tape flat and tied off flat in its working knot with two square-cut ends: never a bow, a sash, a seal or a stamp. Keep the mark the brief, not the tape.
- Nothing moves.
- Keep `effects.css` to its grammar: effect properties and `url()` only to this design's own SVGs. `logo/pink-tape.svg` is a sample mark with no letters; replace it, `graphics/pink-tape-on-primary.svg` and `graphics/pink-tape-dark.svg` with the practice's own.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
