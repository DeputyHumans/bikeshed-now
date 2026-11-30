---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Terminal Velocity
description: A terminal, written up. A narrow terminal face for every line, its monospace cut for commands and tags, a squared console face for cover titles, a near-black phosphor screen for covers, green-black ink on pale mint paper for pages, and a block cursor waiting under each section's heading. For changelogs, command-line references and READMEs, written with a dry sense of humour.
colors:
  primary: "#067416"
  on-primary: "#ffffff"
  secondary: "#1f3a2b"
  on-secondary: "#ffffff"
  tertiary: "#b07d00"
  neutral: "#6c7a70"
  surface: "#eaf5ec"
  on-surface: "#15201a"
  surface-variant: "#dcebe0"
  on-surface-variant: "#45554b"
  outline: "#b4c8b9"
  error: "#b3261e"
  band: "#002001"
  on-band: "#d7f2dd"
  dark:
    primary: "#aef06c"
    on-primary: "#131914"
    secondary: "#5c8d6a"
    on-secondary: "#0c140f"
    tertiary: "#cf9426"
    neutral: "#6e8475"
    surface: "#131914"
    on-surface: "#d7f2dd"
    surface-variant: "#1a241c"
    on-surface-variant: "#9db8a5"
    outline: "#2e4033"
    error: "#ff8f87"
    band: "#001a01"
    on-band: "#d7f2dd"
typography:
  display-lg:
    fontFamily: Bikeshed Terminal Velocity Display, ui-monospace, monospace
    fontSize: 49px
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.02em
  display-md:
    fontFamily: Bikeshed Terminal Velocity Display, ui-monospace, monospace
    fontSize: 39px
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: -0.018em
  display-sm:
    fontFamily: Bikeshed Terminal Velocity Display, ui-monospace, monospace
    fontSize: 31px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: -0.015em
  headline-lg:
    fontFamily: Bikeshed Terminal Velocity Text, ui-monospace, monospace
    fontSize: 25px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.03em
  headline-md:
    fontFamily: Bikeshed Terminal Velocity Text, ui-monospace, monospace
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: -0.005em
  headline-sm:
    fontFamily: Bikeshed Terminal Velocity Text, ui-monospace, monospace
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Terminal Velocity Text, ui-monospace, monospace
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Terminal Velocity Text, ui-monospace, monospace
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.01em
  title-sm:
    fontFamily: Bikeshed Terminal Velocity Text, ui-monospace, monospace
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Terminal Velocity Text, ui-monospace, monospace
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Terminal Velocity Text, ui-monospace, monospace
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Terminal Velocity Text, ui-monospace, monospace
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Terminal Velocity Mono, ui-monospace, monospace
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.02em
  label-md:
    fontFamily: Bikeshed Terminal Velocity Mono, ui-monospace, monospace
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.02em
  label-sm:
    fontFamily: Bikeshed Terminal Velocity Mono, ui-monospace, monospace
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: 0.03em
  code-md:
    fontFamily: Bikeshed Terminal Velocity Mono, ui-monospace, monospace
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  code-sm:
    fontFamily: Bikeshed Terminal Velocity Mono, ui-monospace, monospace
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
rounded:
  sm: 0px
  md: 2px
  lg: 4px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 40px
motion:
  state-change:
    duration: 80ms
    timingFunction: steps(2, end)
  surface-enter:
    duration: 240ms
    timingFunction: steps(3, end)
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 14px
    height: 44px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 14px
    height: 44px
  link:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.body-md}"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.lg}"
    padding: 24px
  screen:
    backgroundColor: "{colors.band}"
    textColor: "{colors.on-band}"
    typography: "{typography.code-md}"
    rounded: "{rounded.lg}"
    padding: 16px
  table-header:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.label-md}"
    padding: 8px
  divider:
    backgroundColor: "{colors.outline}"
    textColor: "{colors.on-surface}"
  caption:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.body-sm}"
  tag-added:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.label-md}"
  icon:
    textColor: "{colors.neutral}"
  error-text:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
    typography: "{typography.body-md}"
  code:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    typography: "{typography.code-sm}"
    rounded: "{rounded.sm}"
    padding: 4px
---

## Overview

**Purpose.** For developers deciding whether to upgrade a tool or how to use it: reading a changelog before they bump a version, a command-line reference with a terminal open beside it, or a README on the day they first install. The first second should feel like a terminal that is already logged in: the prompt is waiting, and every line on the screen means something.

**Temperament.** Density 3, tempo 2, motion 1. A full screen of entries and tables, a clear jump from a version's heading to its changes, and one redraw as a section arrives.

**Stance.** Bold: the terminal carries whole sections. Covers, title slides and code blocks are the near-black phosphor screen with pale type; pages are green-black ink on pale mint, with the green kept for links, added entries and the cursor.

**Calling card.** A block cursor, carried by `--ornament` and by `--logo`: a prompt, a command typed as dim cells and a solid phosphor block waiting after it under each section's heading, and the same cursor at speed, its trail of decaying cells, as the mark on every letterhead, slide foot and invoice.

Terminal Velocity is a terminal with a sense of humour, written up for other people. Every letter is a terminal's. Headings and running text are set in Bikeshed Terminal Velocity Text, a renamed subset of Iosevka Charon, a narrow terminal face drawn quasi-proportional, so its letters keep a console's shapes while a line holds as much as an ordinary text face would, with a true italic and bold. Commands, tags, labels and code are set in its monospace cut, Bikeshed Terminal Velocity Mono, a renamed subset of Iosevka Charon Mono, half an em to a cell. A cover's title, a slide's big figure and a section's number are set in Bikeshed Terminal Velocity Display, a renamed subset of Martian Mono cut at its narrowest width, squared like a console's own lettering.

The furniture is the console's: a near-black screen for covers, boxes edged by a one-pixel line as a text interface draws them, a slashed zero wherever a version or a hash is read, and the cursor waiting under a heading. The sample logo is that cursor at speed, the two cells it has just left still glowing behind it as phosphor decays; it has no letters, so it never contradicts the name a document carries.

## Colors

Two grounds share one green. The screen is near-black with pale phosphor-tinted type, for covers and code; the page is pale mint with green-black ink, for reading and for paper.

- **Primary, terminal green `#067416`:** links, an added entry's tag, the cursor on a page, one figure. By night it is the P1 phosphor `#aef06c`, a yellower green that glows on the dark page.
- **On-primary, white:** text on the green button; the night page `#131914` on the phosphor.
- **Band, phosphor screen `#002001`, and on-band `#d7f2dd`:** covers, title slides, a code block set as a screen. Running text on the screen is a phosphor-tinted white, 14.6:1, so a paragraph reads without glare; the phosphor itself is kept for the cursor and the mark.
- **Secondary, deep console green `#1f3a2b`:** a second button, the darkest bar in a chart.
- **Tertiary, amber `#b07d00`:** an amber terminal's colour, for a deprecation's mark and a chart's third series. Not for text on the page.
- **Neutral `#6c7a70`:** list markers, chart axes and icons.
- **Surface `#eaf5ec` and on-surface `#15201a`:** pale mint paper and green-black ink.
- **Surface-variant `#dcebe0` and on-surface-variant `#45554b`:** inline code, table headers, a log excerpt; version numbers, dates and captions.
- **Outline `#b4c8b9`:** the one-pixel edge of a box, table rules.
- **Error `#b3261e`:** a removal or a failure, always with the word: REMOVED, BREAKING, FAILED.

The dark scheme is the terminal itself: the page becomes the screen `#131914`, the ink the same phosphor-tinted white `#d7f2dd`, kept short of pure white, and links glow in P1 phosphor `#aef06c`. The band stays a screen, a step darker than the page at `#001a01`, with the same pale type, so a cover is black glass by night as by day. Print uses the light scheme: no page of black toner.

For charts, use green, deep console green and amber, then the neutral, each at least 3:1 on the page. By day the console green is darkest, the green between and the amber lightest; by night the sage `#5c8d6a` lowest, the amber `#cf9426` between and phosphor highest, so bars side by side stay apart in greyscale and without colour vision. A quantity is a ramp of green from the outline colour to the primary.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 14.9:1 | 14.9:1 |
| on-surface-variant on surface | 7.0:1 | 8.3:1 |
| primary on surface (links) | 5.3:1 | 13.1:1 |
| on-primary on primary | 5.9:1 | 13.1:1 |
| on-band on band | 14.6:1 | 15.3:1 |
| on-secondary on secondary | 12.3:1 | 4.8:1 |
| error on surface | 5.8:1 | 8.0:1 |

## Typography

Scale ratio 1.25, from a body size of 16 px: 13, 16, 20, 25, 31, 39 and 49 px. A changelog moves the eye quickly from a version's heading to its entries, so the steps are a major third apart.

- **Display, 49, 39 and 31 px:** a cover's title, a slide's big figure, a section's number. Martian Mono at 700, cut at its narrowest, leading 1.1 to 1.15, tracked in a little.
- **Headline, 25, 20 and 16 px at 700, in the text face:** a version, a command, a section, a slide's title, the largest tracked in by 0.03 em so a slide's title takes two lines where it would take three. The cursor waits under each section's heading.
- **Title, 20, 16 and 13 px at 700, in the text face:** a box's heading, a table's caption, an amount's label.
- **Body, 18, 16 and 14 px at 400, in the text face:** 16 px at 1.6 is the reading size, untracked; 18 px for a summary; 14 px for table cells, captions and the rows of a narrow pane.
- **Label, 14 and 13 px at 700 and 12 px at 400, in the monospace cut, tracked 0.02 to 0.03 em:** buttons, table headers, tags such as ADDED and REMOVED.
- **Code, 15 and 13 px:** the monospace cut, on surface-variant inline and on the screen in a block.

Both Iosevka cuts draw every figure at one width, which lines up a version table by itself, and their slashed zero is kept for ids and hashes (`font-variant-numeric: slashed-zero`), so a 0 is never an O. In print, body is 10.5 pt and the smallest label 8 pt.

## Layout

A terminal's measure: about 80 characters (some 620 px at 16 px), the width of the terminal a README is read in, with code on cells half an em wide, and pages sit on a 12-column grid 1104 px wide with 24 px gutters for tables and side-by-side panes. A sheet for paper is US Letter with 0.75 in margins, set in one pair of size properties beside its `@page` rule.

Spacing is tight and regular: xs 4 px, sm 8 px, md 16 px, lg 24 px, xl 40 px. A version's heading sits sm above its entries; entries are sm apart; versions xl, with the cursor under each heading. On a phone at 320 px the measure falls to the screen, code blocks scroll sideways rather than wrap a command, and the display sizes step down one level.

## Elevation & Depth

None by shadow. A box is drawn as a text interface draws one, with a one-pixel line: by day in a console green at 35 % over the page, by night in phosphor at 28 %. That line is a card's only edge, and `--shadow-2` carries it. By night a card is also lifted by lightness to the surface-variant. Print keeps the line and nothing else.

## Shapes

Square, like character cells: 0 px for code and tags, 2 px for buttons and inputs, 4 px for cards, panes and slides, and fully round only for an avatar. Rules are 1 px in the outline colour.

The **ornament** is the prompt: a chevron, a command typed as dim cells, and a solid block cursor waiting after it, 200 by 22 px, phosphor with a deep green edge, so it reads on the black screen and on the mint page. There is no pattern: the screen is the cover.

## Motion & Micro-interaction

One redraw. A section or slide arrives with `--motion-enter`: from transparent to drawn in 240 ms, in three hard steps, as a terminal repaints. Nothing blinks: the cursor is still, because a blink loops and a document has no way to stop it (`--motion-ambient` is `none`). State changes take 80 ms in two steps. A reader who asks for reduced motion sees no redraw, and print shows the page at rest.

## Voice & Content Strategy

Terminal Velocity writes like the maintainer whose changelog people actually read: what changed, who it breaks, and the command to run instead, with the joke kept for the end of the paragraph. `VOICE.md` holds the detail:

- **Tone:** dry, calm and exact. The humour is in names and asides, never in a command, a version or a number.
- **Entries:** one change to a line, tagged ADDED, CHANGED, FIXED or REMOVED, with the command or flag in code.
- **Versions and dates:** `v3.1.0`, 2026-03-14 in a changelog; March 14, 2026 in prose.
- **Breaking changes:** first in the release, with the old command, the new one and the version it changed in.
- **Examples:** every command in the reference has one that runs as written.

## Components

- **Buttons:** green `button-primary` and console-green `button-secondary`, label-lg, 2 px corners, 44 px high.
- **Link:** green, underlined, in the body size.
- **Card:** the page with a one-pixel console line as its edge, 4 px corners; by night lifted to the surface-variant.
- **Screen:** the band with pale type in code-md, for a code block or a terminal session set as the real thing.
- **Tag added:** label-md in green beside the word ADDED; REMOVED and BREAKING take the error colour, DEPRECATED the amber, each with its word.
- **Table:** headers in label-md on surface-variant, 1 px rows, cells in body-sm, figures right-aligned.
- **Divider:** a 1 px rule, or the prompt between versions.
- **Caption:** body-sm in on-surface-variant, for an example's output or a version's date.
- **Code:** inline on surface-variant with 0 px corners; a block on the screen.
- **Icon:** neutral, line-drawn, at text size.
- **Error text:** the error colour, with what failed and what to run next.

## Do's and Don'ts

- Do put every command in a code block, with an example that runs.
- Do lead a release with its breaking changes, and give the command to run instead.
- Do keep the phosphor screen for covers, title slides and code.
- Do say every tag in a word as well as a colour.
- Do keep the joke out of the commands.
- Don't make the cursor blink, or animate anything after it arrives.
- Don't add a scanline, a glow or a glitch: it is a terminal, not a film's idea of one.
- Don't print the screen: a printed page is mint paper and ink.
- Don't use the amber for text on the page; it marks a deprecation beside its word.
- Don't invent a version, a download count or a quotation.

## Decisions

- A terminal's letters everywhere, and monospace wherever something is typed: the Purpose is documents developers read with a terminal open and paste from, so commands, tags, labels and code are in the monospace cut, which is the deliberate technical voice D-27 allows, and running text is in the same family's quasi-proportional cut so a page reads.
- Iosevka Charon for headings and running text, Iosevka Charon Mono for what is typed, and Martian Mono only for display: a monospace sets a sixth wider than a text face, and a slide's title and bullets, an invoice's address or a phone row cannot hold it; the quasi-proportional cut keeps the terminal's letterforms and holds a line as a text face would, with the true italic and bold the text face must ship (D-20, D-29). Martian Mono, cut at its narrowest width (75), keeps its squared console lettering for a cover's title, a big figure and a section's number, where a few characters carry the voice.
- `headline-lg` is tracked in by 0.03 em: a slide's title is measured in characters, and the tighter setting brings a long title from three lines to two, so every slide of a dense deck stays inside its padding.
- Waives D-28: every face here draws its figures at one width, so a lone display figure keeps a column figure's space after a 1; it is the character of a terminal, and the same figures line a version table up with no feature at all.
- The scale ratio is 1.25 (tempo 2): a changelog moves the eye from a version's heading to its entries quickly, and 49 px is the largest a cover needs.
- Body at 16 px with leading 1.6 (density 3): a narrow face at the bottom of the reading range, so a page holds a full release.
- Pale mint `#eaf5ec` with green-black `#15201a` by day: a terminal's own colours, turned over for paper and daylight, so print holds and the light scheme still belongs to the screen (D-18).
- Terminal green `#067416` as the one accent on the page, and P1 phosphor `#aef06c` by night: a deep green reads as ink on paper, and a yellower green reads as light on a dark screen.
- The band is the phosphor screen `#002001` in both schemes, a step darker than the page by night, with a phosphor-tinted white `#d7f2dd` for its words: covers are the screen, a screen does not turn pale at night, and running text on it is easier to read in near-white than in phosphor (D-17).
- The calling card is the block cursor, in `--ornament` under each section's heading and in `--logo` on every letterhead, slide foot and invoice: a terminal waiting for the next line is the thing a reader remembers, and the mark carries it where an ornament cannot reach. The ornament is phosphor with a deep green edge, so the one file reads on the black screen and on the mint page.
- `--logo`, `--logo-dark` and `--logo-on-primary` give the cursor built from cells: a solid block with the two cells it has just left at three fifths and a quarter of its strength, as phosphor decays, in terminal green on the page and phosphor by night and on the screen, so it reads as a cursor in motion rather than as an interface icon.
- `--gradient-brand` is the screen, near-black with a faint phosphor bloom in its top corner, one hue's own range (D-15); `--gradient-accent` is the same screen, so a social card is too.
- `--shadow-1` to `--shadow-3` are one-pixel rings, a console green by day and phosphor by night, never a drop: a text interface draws a box with a line, and the ring is a card's one edge (D-35, D-41).
- No `--pattern`: scanlines and grids are a film's idea of a terminal, and the screen alone carries the cover.
- `--motion-enter` is one redraw in three steps over 240 ms (motion 1), and `--motion-ambient` is `none`: a blinking cursor loops, and nothing in a document may loop (D-43).
- Rejected: a retro amber terminal on black, with scanlines and a glow on every line. Loud, it fails on paper, and the glow halves the contrast of everything near it.
- Rejected: a code editor's light theme, a proportional sans for text and mono only for code. Correct and calm, and it is every developer documentation site already.
