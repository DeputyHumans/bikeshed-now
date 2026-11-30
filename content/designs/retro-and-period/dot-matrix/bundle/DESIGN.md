---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Dot Matrix
description: Continuous stationery from a line printer, for what people read off a printout. Every cover is green-bar paper with its feed holes down the corner, the desk under every sheet is the same stationery, headings are printed in round dots, and figures and labels come out in a typewriter monospace. For payslips, remittance advices, stock listings and batch run reports.
colors:
  primary: "#1e7c50"
  on-primary: "#ffffff"
  secondary: "#2b3a4a"
  on-secondary: "#ffffff"
  tertiary: "#d1603f"
  neutral: "#7b8a80"
  surface: "#f7f9f5"
  on-surface: "#18201b"
  surface-variant: "#ebf2ec"
  on-surface-variant: "#4a5a4f"
  outline: "#cfdcd2"
  error: "#b3261e"
  band: "#b7e5c4"
  on-band: "#13261b"
  dark:
    primary: "#3fbf7f"
    on-primary: "#0e2016"
    secondary: "#7a98bb"
    on-secondary: "#0e2016"
    tertiary: "#f2a58e"
    neutral: "#86988c"
    surface: "#0e2016"
    on-surface: "#e2ece5"
    surface-variant: "#15291e"
    on-surface-variant: "#b5c7ba"
    outline: "#2b4535"
    error: "#ff9b8a"
    band: "#1a4029"
    on-band: "#d8f0de"
typography:
  display-lg:
    fontFamily: Bikeshed Dot Matrix Display, Courier New, monospace
    fontSize: 48px
    fontWeight: 900
    lineHeight: 1.1
    letterSpacing: -0.01em
  display-md:
    fontFamily: Bikeshed Dot Matrix Text, Arial, sans-serif
    fontSize: 40px
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: -0.01em
  display-sm:
    fontFamily: Bikeshed Dot Matrix Display, Courier New, monospace
    fontSize: 33px
    fontWeight: 800
    lineHeight: 1.14
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Dot Matrix Display, Courier New, monospace
    fontSize: 28px
    fontWeight: 900
    lineHeight: 1.18
    letterSpacing: -0.05em
  headline-md:
    fontFamily: Bikeshed Dot Matrix Text, Arial, sans-serif
    fontSize: 23px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: 0em
  headline-sm:
    fontFamily: Bikeshed Dot Matrix Text, Arial, sans-serif
    fontSize: 19px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Dot Matrix Text, Arial, sans-serif
    fontSize: 19px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Dot Matrix Text, Arial, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Dot Matrix Text, Arial, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Dot Matrix Text, Arial, sans-serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Dot Matrix Text, Arial, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Dot Matrix Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Dot Matrix Mono, Courier New, monospace
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: 0.01em
  label-md:
    fontFamily: Bikeshed Dot Matrix Mono, Courier New, monospace
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: 0.01em
  label-sm:
    fontFamily: Bikeshed Dot Matrix Mono, Courier New, monospace
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: 0.02em
  code-md:
    fontFamily: Bikeshed Dot Matrix Mono, Courier New, monospace
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  code-sm:
    fontFamily: Bikeshed Dot Matrix Mono, Courier New, monospace
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
rounded:
  sm: 2px
  md: 3px
  lg: 4px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 48px
motion:
  state-change:
    duration: 100ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 0ms
    timingFunction: linear
  surface-exit:
    duration: 0ms
    timingFunction: linear
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 16px
    height: 44px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 16px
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
  callout:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 16px
  table-header:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.label-md}"
    padding: 8px
  divider:
    backgroundColor: "{colors.outline}"
    textColor: "{colors.on-surface}"
    typography: "{typography.label-sm}"
  caption:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.body-sm}"
  badge:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.secondary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.sm}"
    padding: 4px
  status-done:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.label-md}"
  highlight:
    backgroundColor: "{colors.band}"
    textColor: "{colors.on-band}"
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
    typography: "{typography.code-md}"
    rounded: "{rounded.sm}"
    padding: 4px
---

## Overview

**Purpose.** For the people who read what a payroll bureau's line printer puts out: the employee opening a payslip to see what reached the bank, the supplier checking a remittance advice against an invoice, the storeman reading down a stock listing and the operator signing off a batch run report. It should read like a printout just torn off the machine, its paper still warm, with every figure on it counted twice.

**Temperament.** Density 3, tempo 1, motion 0. A printout holds a lot, in columns, at one steady pace; headings step up only a little, and nothing moves, because a line printer's page is still when it lands.

**Stance.** Quiet: the page is plain paper, colour lives in the green rule under a title, the dotted headings and the links. The green-bar stationery itself fills covers, title slides, mastheads and the desk under every sheet.

**Calling card.** Continuous stationery. Every cover is green-bar paper, broad bars each three lines of type tall, carried by `--gradient-brand`; its top-right corner carries the margin strip with a feed hole every half inch, carried by `--pattern`, which also turns the corner of the paper page into a printout; and the desk under every sheet is the same stationery, paler, carried by `--gradient-surface`, so an invoice or a payslip lies on a printout.

Dot Matrix is the look of a bureau's output in the years when payroll ran overnight on a mainframe and came back in a box of fanfold paper. It keeps what made those printouts easy to read: broad bars to carry the eye across a long line, figures in a fixed pitch so a column adds up by eye, and headings printed in dots, as the machine printed everything.

Three faces share the work. Bikeshed Dot Matrix Display, a renamed subset of Doto with its dots pinned fully round, prints headings and figures, every letter made of dots as a print head makes it. Bikeshed Dot Matrix Mono, a renamed subset of Azeret Mono, sets labels, field names and code in a typewriter pitch. Bikeshed Dot Matrix Text, a renamed subset of Titillium Web, sets the running text, the notes and the addresses: the pre-printed stationery's own plain sans, narrow enough that a note fits beside a column.

The sample logo is one sheet of continuous stationery, landscape as a wide printout is, a margin strip with three feed holes down each side, two green bars across between them, and the next sheet's edge peeking above its top, joined to it by three perforation ticks where the fold is. It carries no letters, so it never contradicts the name on a payslip; a bureau replaces it with its own.

## Colors

The palette is a printout's: green-bar paper, the ribbon's ink, and the second colour of a two-colour ribbon kept for charts.

- **Band, green-bar `#b7e5c4`, and on-band `#13261b`:** the bars of every cover, alternating with a paler green-white, at 11.4:1 with the ink. By night the bars are two deep greens, `#1a4029` and `#0f2a1b`, far enough apart to read as bars, with pale `#d8f0de` words.
- **Primary, printer green `#1e7c50`:** links, the main button, the rule under a title, a figure, the first series of a chart. By night a lit green, `#3fbf7f`.
- **On-primary, white:** words on a green button. By night the deep green `#0e2016`.
- **Secondary, ribbon blue-black `#2b3a4a`:** a second button, a "posted" mark, the second series of a chart. By night `#7a98bb`.
- **Tertiary, ribbon red `#d1603f`:** the third series of a chart only, at 3.4:1. By night `#f2a58e`.
- **Neutral `#7b8a80`:** list markers, chart axes and icons.
- **Surface `#f7f9f5` and on-surface `#18201b`:** a plain printout paper with a breath of green, and the ribbon's ink. By night `#0e2016` and `#e2ece5`.
- **Surface-variant `#ebf2ec` and on-surface-variant `#4a5a4f`:** table headers, callouts; run numbers, dates and small print. By night `#15291e` and `#b5c7ba`.
- **Outline `#cfdcd2`:** rules between rows and round a field. By night `#2b4535`.
- **Error `#b3261e`:** a rejected record or a failed run, always with the word. By night `#ff9b8a`.

For charts, use blue-black, green and red in that order, then the neutral. By day they sit at three lightnesses, blue-black darkest, green between and red lightest; by night blue lowest, green between and red highest; so bars side by side stay apart without colour vision and on a greyscale printout, which is where most of these charts end up. A quantity is a ramp of green from the outline to the primary.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 15.7:1 | 14.0:1 |
| on-surface-variant on surface | 6.9:1 | 9.6:1 |
| primary on surface (links) | 4.9:1 | 7.3:1 |
| on-primary on primary | 5.2:1 | 7.3:1 |
| on-band on band | 11.4:1 | 11.3:1 |
| on-secondary on secondary | 11.6:1 | 5.7:1 |
| error on surface | 6.2:1 | 8.3:1 |

## Typography

Scale ratio 1.2, from a body size of 16 px: 13, 16, 19, 23, 28, 33, 40 and 48 px. A minor third keeps a dense printout calm, with headings a step or two above the text rather than a leap.

- **Display, 48 and 33 px in Doto, 40 px in Titillium Web at 700:** a cover's title, net pay standing alone and a section's number in Doto at 900 and 800, every letter made of dots, leading 1.1 to 1.14, tracked in by 0.01 em; Doto is a monospace, so a figure in it is tabular and lines up with the one below. The middle size carries a slide's row of figures, its statement and its closing line, in the stationery's sans at its heaviest, so a figure wins over the dotted title above it.
- **Headline, 28 px in Doto at 900, then 23 and 19 px in Titillium Web at 700:** a slide's or a report's heading printed in dots, tracked in by 0.05 em, and a section's heading in the stationery's sans, where dots that small would blur.
- **Title, 19, 16 and 13 px:** Titillium Web at 700, for a field's heading, a table's caption, an employee's name.
- **Body, 19, 16 and 14 px:** Titillium Web at 400. 16 px at 1.55 is the reading size; 19 px for a slide's body; 14 px for notes and dense tables.
- **Label, 14, 13 and 12 px:** Azeret Mono at 500, tracked 0.01 to 0.02 em, for field names and table headers in the machine's own pitch: "EMP NO", "RUN", "GROSS".
- **Code, 14 and 13 px:** Azeret Mono at 400, for a run number, a file name or a command.

Doto draws its hyphen as long as its en dash and its full stop and colon as crosses of five dots, which turn $3,604.17 into a sum, so those three are redrawn from its own middle dot: three in a row, one on the baseline and two stacked. Titillium Web draws its hyphen long beside its own n, so its subsets leave the hyphen out and Arial's sets it. Titillium Web's figures are tabular as drawn, so a column of amounts in running text lines up; Doto's are all one width. Azeret Mono is kept to labels, codes and figures: at 0.65 em a character it is too wide for a paragraph or a slide's body. In print, body is 10.5 pt and the smallest label 8 pt.

## Layout

A 12-column grid, 1120 px wide with 24 px gutters; prose keeps to about 72 characters a line, and a listing may run to 132 characters, the printer's own width. A payslip opens with a block of fields in two columns (employee, number, period, run), then earnings and deductions side by side, then net pay. A sheet for paper is US Letter with 0.6 in margins, set in one pair of size properties beside its `@page` rule.

Spacing is tight, as density 3 asks: xs 4 px, sm 8 px, md 16 px, lg 24 px, xl 48 px. Rows sit xs apart, fields sm apart, sections lg apart. On a phone at 320 px, margins fall to md and a listing scrolls sideways rather than wrapping a figure.

## Elevation & Depth

By day a sheet lies on the stack: a hairline contact shade and a soft fall below it, from one light, in the ink. By night nothing casts a shadow; a sheet is lifted a step in lightness with a pale hairline edge.

The **desk** is the same green-bar stationery as the cover, paler, so a sheet lies on a printout; by night two deep greens, `#163821` and the surface. Print drops the shadows and the desk; a cover prints its bars, as the stationery did.

## Shapes

Square, like cut paper: sm 2 px, md 3 px for buttons and fields, lg 4 px for cards and slides, full only for the odd badge. Rules are 1 px hairlines in the outline colour, and under a title the 1 px rule is in printer green.

The **pattern** is the top-right corner of the stationery, at x 1200 to 1600 and y 0 to 400 of a 1600 px tile: broad bars on the cover's own 96 px period, so on a cover they fall exactly on its bars and on the paper page they turn its corner into a printout, and down the right edge the margin strip with a feed hole every half inch, each showing the dark of the platen. The holes run down the margin only, never under a heading. There is no **ornament**.

## Motion & Micro-interaction

None. A printout arrives whole: `--motion-enter` and `--motion-ambient` are `none`, and the surface motion tokens are zero. Interface feedback changes state in 100 ms.

## Voice & Content Strategy

Dot Matrix writes like a good payroll clerk: every figure accounted for, every term the reader would use, and a little dry humour about the machine, never about the money. `VOICE.md` holds the detail:

- **Figures:** to the cent, deductions in brackets, the run number on every page.
- **Terms:** gross pay, net pay, deductions, run; never jargon the employee would not use.
- **Dates:** the pay date and the period it covers, both written out.
- **Mistakes:** what to do, by when, and who to write to.

## Components

- **Buttons:** green `button-primary` and blue-black `button-secondary`, label-lg in the mono, md corners, 44 px high. One primary action a page: "Open your payslip".
- **Link:** printer green, underlined. Lit green by night.
- **Card:** the paper with `--shadow-2` and lg corners, for one employee's totals or one run's summary.
- **Callout:** surface-variant with md corners, for what to do if a figure looks wrong.
- **Table:** `table-header` in the mono's label-md on surface-variant, hairline rows, figures right-aligned: earnings, deductions, a stock listing.
- **Divider:** the outline hairline between records.
- **Caption:** body-sm in on-surface-variant, for a run's time and operator.
- **Badge:** label-sm in blue-black on surface-variant, sm corners, for "Posted" or "Held".
- **Status done:** label-md in green, beside "Paid" or "Complete".
- **Highlight:** label-md in ink on the green-bar green, for the line that matters: "Net pay".
- **Icon:** neutral, line-drawn, at text size.
- **Error text:** red with the record, the reason and what to do.
- **Code:** the mono on surface-variant, sm corners.

## Do's and Don'ts

- Do keep the green bars for covers, title slides, mastheads and the desk; inside a page the paper is plain.
- Do keep the feed holes in the margin strip at the cover's right edge.
- Do give every payslip its period, pay date, employee number and run number.
- Do put deductions in brackets and every figure to the cent.
- Don't draw rules between rows in green, or a row of holes under a heading.
- Don't set a paragraph or a slide's body in the mono or the dots; Titillium Web reads, the others print figures and labels.
- Don't animate anything.
- Don't make a joke about anybody's pay.

## Decisions

- The cover is green-bar stationery, broad bars half an inch tall in `#b7e5c4` and a green-white: the paper a reader of these documents remembers, and the one thing that tells them, before a word, that this came off the bureau's printer (Purpose). The bars are the paper itself, not a pattern laid over it, and the ink keeps 11.4:1 on the darker bar, so words sit on them as they did on the real stationery (D-51).
- The calling card is the stationery in three carriers: the bars in `--gradient-brand`, the margin strip with its feed holes in `--pattern`, and the paler bars in `--gradient-surface`, so a cover, the paper page's corner and the desk under an invoice all show it.
- The pattern's bars run on the cover's own 96 px period, so on a cover they fall exactly on its bars, and on the quiet paper page they make the top-right corner a printout beside the title; the holes stay in the margin, never under a heading (D-51).
- By night the bars are two deep greens, `#1a4029` and `#0f2a1b`, with pale words, because a green-white slab would glare (D-17); the feed holes are black with a pale rim, so the margin strip still shows on the night cover.
- Quiet, because a payslip is read for its figures: the page is plain paper, and the green is kept to the rule under a title, the links, a figure and the stationery round the page.
- Printer green `#1e7c50` is the one accent, for links, the main button, the title's rule, a figure and the first chart series, at 4.9:1 on the paper.
- Blue-black `#2b3a4a`, green `#1e7c50` and red `#d1603f` sit at three lightnesses by day, and `#7a98bb`, `#3fbf7f` and `#f2a58e` by night, so a chart of a run's totals reads on a greyscale printout (D-19). Red is the second colour of a two-colour ribbon.
- Doto for the cover, slide titles, section numbers and a lone figure: letters made of round dots, as a print head made them, and a monospace, so a figure is tabular on its own (D-28). It stops at 28 px, because below that the dots blur, and a row of figures or a statement on a slide is Titillium Web at 700, so a figure wins over the dotted title above it.
- `headline-lg` in Doto is tracked in by 0.05 em: the dots of neighbouring letters close up as a print head's do, and a slide's title of 26 characters keeps to the slide's 24-character measure instead of breaking onto a second line.
- Titillium Web for running text: the pre-printed stationery's plain, narrow sans, with a true italic and bold (D-20, D-29), and tabular figures as drawn. Azeret Mono for labels, field names and code only, the typewriter pitch of the data (D-27); at 0.65 em a character it would push a slide's body off the slide.
- `--shadow-1` to `--shadow-3` are a sheet on a stack by day and hairlines by night, never coloured (D-41).
- `--ornament` is `none`: on the paper page the title takes the page's own green rule, and holes under a heading would be another design's device.
- `--logo`, `--logo-on-primary` and `--logo-dark` give one sheet of stationery in ink and green on the page, with darker bars on the green cover, and in deep green with pale edges by night. Feed holes down both margins and the next sheet's edge joined at the fold are what only continuous stationery has, so at a footer's size it reads as a printout, never as a notebook, a list, a crate or a film strip (D-45).
- `--motion-enter` and `--motion-ambient` are `none` (motion 0): a printout lands whole.
- Rejected: a phosphor terminal, green letters on black. It is a screen, not paper, it fails on a printer, and it would read as software rather than a payslip.
- Rejected: an all-monospace page, typewriter text throughout on plain white. Faithful to a listing, but a payslip's notes and a letter in it are slow to read, and a slide in it does not fit.
