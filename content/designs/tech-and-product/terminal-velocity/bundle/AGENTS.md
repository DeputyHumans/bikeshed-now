<!-- SPDX-License-Identifier: Apache-2.0 -->
## What this is

Terminal Velocity, a design system for changelogs, command-line references and READMEs: a terminal's letters everywhere, Bikeshed Terminal Velocity Text (Iosevka Charon, quasi-proportional) for headings and running text, Bikeshed Terminal Velocity Mono (Iosevka Charon Mono) for commands, tags, labels and code, and Bikeshed Terminal Velocity Display (Martian Mono, narrow) for cover titles, big figures and section numbers; a near-black phosphor screen for covers and code, green-black ink on pale mint for pages, and a block cursor waiting under each section's heading and in the mark.

## Who reads it

People choosing a design for a changelog, a reference or a README, and agents styling those documents. A document copies the compiled files (`_design/`) and keeps its look until someone restyles it, so a new version here reaches only the documents restyled afterwards.

## Rules

- Style documents only through the vocabulary (`--color-*`, `--type-*`, `--spacing-*`, `--radius-*`, `--ornament`, `--color-band`), never a literal colour, family or size.
- Keep every vocabulary pair at AA (4.5:1) in light and dark; the checks stay at 0 errors and 0 warnings.
- Keep the screen (the band) for covers, title slides and code; a printed page is mint paper and ink.
- Keep the cursor still: nothing blinks, loops or glitches. The one redraw is the only motion.
- Keep the humour in names and asides, never in a command, a version or a figure.
- Keep `effects.css` to its grammar: effect properties, `bs-` keyframes, `url()` only to this design's own SVGs. `logo/terminal-velocity.svg` is a sample mark with no letters; replace it and its two variants in `graphics/` with the team's own.
- Write any text in this design as `VOICE.md` says.

## When you change it

Publish a new version with a one-line note saying what changed and why, and give the change a line in the Decisions of `DESIGN.md`. Nothing confidential belongs here: every reader of the design reads these files.
