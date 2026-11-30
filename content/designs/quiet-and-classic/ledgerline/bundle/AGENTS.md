<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Ledgerline, a design system for monthly statements, invoices, payroll summaries and year-end packs: grey-green paper ruled in faint green, with the red double rule of a money column at a cover's edge, a book serif (Spectral, renamed) for titles over a plain sans (Public Sans, renamed) for the rows and totals, figures in tabular columns, and covers in ledger green.

## Who reads it

People choosing a design for a statement, an invoice or a pack of accounts, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--rule-weight`, `--rule-style`, `--logo`), never a literal colour, family or size.
- Set every column of figures in tabular figures, right-aligned, with cents; set a lone figure, such as the amount due, lining and proportional.
- Keep the ledger leaf (`--surface-raised`) grey-green and the ruling (the outline colour) green, so every sheet and every row reads as an account book's; keep the rules themselves fine and solid, as a table of forty rows needs. Keep the pattern's drawing in its tile's outer quarter, so it never runs under a cover's words.
- Keep red to links, one action, the tick, a figure set apart and the money column; write a negative figure in brackets as well as any colour.
- Keep every vocabulary pair at AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings. Nothing moves.
- Keep `effects.css` to its grammar: effect properties and `url()` only to this design's own SVGs. `logo/ledgerline.svg` is a sample tally mark with no letters; replace it, `graphics/ledgerline-dark.svg` and `graphics/ledgerline-on-primary.svg` with the practice's own.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
