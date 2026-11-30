---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Assay
description: A contract testing lab's reports. Covers are crystal violet with the corner of a 96-well plate stepping from deep stain to clear, the same dilution runs in twelve steps along the top of every page, and figures are set with a scientist's care. For assay reports, study quotations, sample submission forms and invoices.
colors:
  primary: "#6f1fa7"
  on-primary: "#ffffff"
  secondary: "#262b40"
  on-secondary: "#ffffff"
  tertiary: "#cc5674"
  neutral: "#7c7d8c"
  surface: "#eff0f7"
  on-surface: "#1c1b24"
  surface-variant: "#e4e5ef"
  on-surface-variant: "#535464"
  outline: "#cdcedb"
  error: "#b3261e"
  band: "#8e4ecd"
  on-band: "#ffffff"
  dark:
    primary: "#d89bf6"
    on-primary: "#070b17"
    secondary: "#d4d8e8"
    on-secondary: "#070b17"
    tertiary: "#d96f8a"
    neutral: "#7f8296"
    surface: "#070b17"
    on-surface: "#e9e9f1"
    surface-variant: "#121624"
    on-surface-variant: "#aeb0c4"
    outline: "#262a3b"
    error: "#ff9d90"
    band: "#33175a"
    on-band: "#f3ecfb"
typography:
  display-lg:
    fontFamily: Bikeshed Assay Display, Arial, sans-serif
    fontSize: 51px
    fontWeight: 600
    lineHeight: 1.08
    letterSpacing: -0.025em
  display-md:
    fontFamily: Bikeshed Assay Display, Arial, sans-serif
    fontSize: 42px
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.02em
  display-sm:
    fontFamily: Bikeshed Assay Display, Arial, sans-serif
    fontSize: 35px
    fontWeight: 600
    lineHeight: 1.12
    letterSpacing: -0.015em
  headline-lg:
    fontFamily: Bikeshed Assay Display, Arial, sans-serif
    fontSize: 29px
    fontWeight: 600
    lineHeight: 1.16
    letterSpacing: -0.012em
  headline-md:
    fontFamily: Bikeshed Assay Display, Arial, sans-serif
    fontSize: 24px
    fontWeight: 600
    lineHeight: 1.22
    letterSpacing: -0.008em
  headline-sm:
    fontFamily: Bikeshed Assay Display, Arial, sans-serif
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: -0.004em
  title-lg:
    fontFamily: Bikeshed Assay Display, Arial, sans-serif
    fontSize: 20px
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Assay Text, Arial, sans-serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Assay Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Assay Text, Arial, sans-serif
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Assay Text, Arial, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Assay Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Assay Display, Arial, sans-serif
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: 0.02em
  label-md:
    fontFamily: Bikeshed Assay Display, Arial, sans-serif
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: 0.03em
  label-sm:
    fontFamily: Bikeshed Assay Display, Arial, sans-serif
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: 0.05em
rounded:
  sm: 2px
  md: 4px
  lg: 8px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 24px
  xl: 40px
motion:
  state-change:
    duration: 120ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 280ms
    timingFunction: cubic-bezier(0.2, 0.7, 0.2, 1)
  surface-exit:
    duration: 180ms
    timingFunction: cubic-bezier(0.4, 0, 1, 1)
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
    padding: 12px
  table-header:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.label-md}"
    padding: 8px
  divider:
    backgroundColor: "{colors.outline}"
  caption:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.body-sm}"
  badge:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.primary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.sm}"
    padding: 4px
  status-done:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
    typography: "{typography.label-md}"
  highlight:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.label-md}"
  chart-third:
    backgroundColor: "{colors.tertiary}"
  icon:
    textColor: "{colors.neutral}"
  error-text:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
    typography: "{typography.body-md}"
  code:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.sm}"
    padding: 4px
---

## Overview

**Purpose.** For the scientists who send samples to a contract testing lab: the assay report with its plate map and dose curve, the study quotation they get signed off, the sample submission form that travels with the box, and the invoice. To a scientist, a report should be a stained plate held up to the light: a dilution stepping from deep violet to clear, and every figure exact.

**Temperament.** Density 3, tempo 1, motion 1. A page holds a full plate map, a results table and its notes; the eye moves steadily down it rather than leaping; a section rises in once.

**Stance.** Marked: crystal violet carries every cover, title slide, masthead and social card; inside a document colour is kept for the stain's violet in links, the first series of a curve and one action, and for the dilution strip along the top of the page.

**Calling card.** A dilution series: on every cover the corner of a 96-well plate, three rows of wells stepping from deep crystal violet at the corner to clear, carried by `--pattern`; and along the top edge of the desk under every sheet and slide the same series as twelve hard steps, one for each column of a plate, carried by `--gradient-surface`.

Assay is drawn from the bench of a contract lab: crystal violet, the stain that turns cells purple so a reader can count them; the clear plastic of a 96-well plate with its chamfered corner; a serial dilution running across its twelve columns from deep to clear; and the plate reader's printout, all figures, read by people who check every one. The design is precise without being cold: the stain is a lovely colour, and the plate's grid of wells is a pattern everyone in the trade knows at a glance.

Two faces share the work. Bikeshed Assay Display, a renamed subset of Geologica with its cursive, sharpness and slant pinned at 0, sets headings, figures and labels: a squarish, even sans whose figures are lining, with tabular figures kept for a plate map's coordinates and a results column. Bikeshed Assay Text, a renamed subset of Be Vietnam Pro, sets everything read: open and steady, with a true italic for species names and a bold that holds in a dense table.

The sample logo is a dose-response curve: a sigmoid that lies flat, climbs and levels off above a short baseline, with five readings on it stepping from pale at the lowest dose to deep crystal violet at the highest. The plate is the cover's; the curve is what a report draws from it. It carries no letters, so it never contradicts the lab a document names; a lab replaces it with its own mark.

## Colors

The palette is the stain and the plastic.

- **Band, crystal violet `#8e4ecd`, and on-band white:** every cover, title slide, masthead and social card, a shade deeper toward its foot as a solution sits in a well; white holds 4.9:1 at its lightest. By night a deep violet `#33175a` with `#f3ecfb` on it at 12.9:1.
- **Primary, stain violet `#6f1fa7`:** links, the one action, a figure that stands alone and the first series of a curve; 7.6:1 on the page. By night a pale violet `#d89bf6`.
- **On-primary:** white by day, the night ink `#070b17` by night.
- **Secondary, reader slate `#262b40`:** a curve's second series and a second action, the near-black of a plate reader's casing. By night a pale slate `#d4d8e8`.
- **Tertiary, safranin `#cc5674`:** a curve's third series only, the counterstain's pink. By night `#d96f8a`.
- **Neutral `#7c7d8c`:** list markers, chart axes, gridlines and icons.
- **Surface `#eff0f7` and on-surface `#1c1b24`:** a cool lab white with a breath of violet, and a violet-black ink. By night `#070b17` and a pale `#e9e9f1`, short of white.
- **Surface-variant `#e4e5ef` and on-surface-variant `#535464`:** table heads, a plate map's empty wells, quiet panels and the bench under a sheet; captions, units and notes. By night `#121624` and `#aeb0c4`.
- **Outline `#cdcedb`:** hairlines and a plate map's grid. By night `#262a3b`.
- **Error `#b3261e`:** a failed control or a missing sample, always with the word. By night `#ff9d90`.

For charts, use stain violet, reader slate and safranin, then the neutral, then dashed lines. They sit at three lightnesses by day (slate darkest, violet between, safranin lightest) and by night (safranin, violet and slate step up the same way), so curves and bars stay apart on a greyscale printout and without colour vision. A concentration is the dilution ramp itself, from deep violet to the page. Each series holds 3:1 or more on its page.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 15.0:1 | 16.3:1 |
| on-surface-variant on surface | 6.6:1 | 9.2:1 |
| primary on surface (links) | 7.6:1 | 9.3:1 |
| on-primary on primary | 8.6:1 | 9.3:1 |
| on-band on band | 5.1:1 | 12.9:1 |
| error on surface | 5.8:1 | 9.8:1 |

## Typography

Scale ratio 1.2, from a body size of 17 px: 14, 17, 20, 24, 29, 35, 42 and 51 px. A minor third keeps a dense report orderly, with headings that are clearly headings and never shout, as a tempo of 1 asks.

- **Display, 51, 42 and 35 px:** a cover's title at 600, tracked in by 0.025 em, leading 1.08; a figure that stands alone, an IC50, a total, at 42 px and 700 so it wins by weight; a section's title at 35 px.
- **Headline, 29, 24 and 20 px at 600:** a slide's or a section's heading, sentence case.
- **Title, 20 px in the display face at 500, then 17 and 14 px in the text face at 700:** a compound's name, a plate's label, a table's caption.
- **Body, 20, 17 and 14 px at 400:** 17 px at 1.55 is the reading size, because Be Vietnam Pro is wide and a wide face set small cramps a party's address into two lines; 20 px for a lede and a slide's text; 14 px for notes and dense tables.
- **Label, 14, 13 and 12 px in the display face at 500, tracked 0.02 to 0.05 em:** table heads, field names on a submission form and a plate map's row and column keys, where Geologica's tabular figures keep coordinates in line.

Lone figures are lining and proportional in the display face, so an IC50 of 1.14 µM leaves no gap after its 1. In print body is 11.5 pt and the smallest label 8 pt.

## Layout

A 12-column grid, 1120 px wide with 20 px gutters; prose keeps to about 70 characters a line. A plate map is a strict grid of twelve columns and eight rows, each well a circle in a square cell, with the dilution in its fill. A report is a US Letter sheet with 0.7 in margins, its size in one pair of properties beside its `@page` rule, every sheet numbered `2 / 6` in its footer. A deck is 16:9 with one result a slide.

Spacing is tight, as a density of 3 asks: xs 4 px, sm 8 px, md 12 px, lg 24 px, xl 40 px. A results table takes sm above and below each row; a section opens with its heading and then lg. On a phone at 320 px a plate map scrolls sideways inside its own frame rather than shrinking its wells below legibility.

## Elevation & Depth

Light from above the bench. By day a sheet casts a crisp, short shadow and a card a little less; by night nothing casts a shadow, a sheet is lifted a step in lightness and a hairline marks its edge. Print drops every shadow.

The **surface gradient** is the bench: the desk's own grey-violet, with a dilution series of twelve hard steps along its top edge, deep crystal violet at the left to clear at the right, so every invoice and every slide sits under the series even where no cover is drawn. By night the series runs from the stain's bright violet down into the dark.

## Shapes

Lab plastic corners: sm 2 px, md 4 px, lg 8 px, full only for an avatar and a plate map's wells. Rules are hairlines of the outline colour.

The **pattern** is the corner of a 96-well plate: three rows of replicate wells on a 33 px pitch in the top-right corner of a cover, the right-hand column deep with stain and each column to its left holding less, down to wells that are only their walls. It lies from x 1170 and above y 95 of its 1600 px tile and fades in from the left, so it never runs under a title or the figure card. The wells are crisp and gridded, never blotted. There is no **ornament**.

## Motion & Micro-interaction

One short arrival: a section, card or slide rises 6 px and fades in over 280 ms, easing out. Nothing moves after that; `--motion-ambient` is `none`. Interface feedback uses the motion tokens: 120 ms for a state change, 280 ms for a surface entering, 180 ms for one leaving. Reduced motion and print show every page at rest.

## Voice & Content Strategy

Assay writes like a good study director: exact, plain and candid about what the data can and cannot say. `VOICE.md` holds the detail:

- **Tone:** precise and calm. Results first, then their limits.
- **Figures:** a value, its unit and its uncertainty: IC50 1.14 µM (95% CI 0.92 to 1.41).
- **Methods:** named once in full, then by a short name the reader can find again.
- **Headlines:** sentence case, the finding rather than the topic.
- **Dates:** April 30, 2026; sample ids as the client wrote them.

## Components

- **Buttons:** violet `button-primary` with white type and slate `button-secondary`; label-lg, md corners, 44 px high. One primary action a page.
- **Link:** violet, underlined; pale violet by night.
- **Card:** the raised page with `--shadow-2`, lg corners; by night a hairline edge.
- **Callout:** surface-variant with md corners, for a note such as "Plate 3 was rerun: the positive control failed".
- **Table:** `table-header` in label-md on surface-variant, hairline rows, figures right-aligned, each value with its unit in the header.
- **Plate map:** twelve columns and eight rows of wells on surface-variant, each well's fill a step of the dilution, its row letter and column number in label-sm beside the grid.
- **Divider:** the outline hairline.
- **Caption:** body-sm in on-surface-variant, for a curve's method and n.
- **Badge:** label-sm in violet on surface-variant, sm corners, for a study id or a status such as In progress.
- **Status done:** label-md in slate beside Reported.
- **Highlight:** label-md in violet, for Rerun.
- **Icon:** neutral, line-drawn at text size.
- **Error text:** the error colour, saying what failed and what happens next.
- **Code:** the text face on surface-variant with sm corners, for a sample id or a file name.

## Do's and Don'ts

- Do give every value its unit and, where there is one, its uncertainty.
- Do keep the plate corner in a cover's corner and the dilution strip along the desk's top edge, never under a table or a curve.
- Do draw a plate map's wells as a strict grid, the dilution in their fill.
- Do say when a control failed and what was rerun.
- Don't blot, blur or scatter the wells; they are crisp plastic.
- Don't add row letters or column numbers to the cover's plate; they belong in a document's plate map.
- Don't use safranin for text; it is a curve's third colour.
- Don't write "cutting-edge", "world-class" or "breakthrough", or round a result to make it look better.

## Decisions

- The calling card is a dilution series, drawn twice: the corner of a 96-well plate in `--pattern` on every cover, and twelve hard steps along the desk's top edge in `--gradient-surface`, so a cover, an invoice and a slide all carry the stain stepping from deep to clear (Purpose).
- The plate corner's wells are crisp rings on a strict 33 px grid, three rows of replicates, with no row letters or column numbers on a cover, and they stay above the hero's figure card and fade in from the left (D-51).
- Every step of both series keeps crystal violet's hue and only loses chroma and gains lightness, so no saturated stop is more than a few degrees from another (D-15).
- The band is crystal violet `#8e4ecd`, a shade deeper toward its foot, so white keeps 4.9:1 at the lightest point; by night a deep violet `#33175a`, so a cover is never a bright slab on a dark page (D-17).
- The ground is a cool lab white `#eff0f7` with a breath of violet, and the ink a violet-black, so the page reads as a lab's printout and prints clean (D-13, D-18).
- Stain violet `#6f1fa7` is the one accent: links, a figure and one action, 7.6:1 on the page (D-14). It is deeper than the band, as stain is deeper in a full well.
- Stain violet, reader slate and safranin sit at three lightnesses in both schemes, so a dose curve's series stay apart on a greyscale printout (D-19).
- Geologica over Be Vietnam Pro: Geologica's even, squarish forms set headings, figures and labels like a plate reader's display, with tabular figures for coordinates and results; Be Vietnam Pro is open and steady for long methods sections, with a true italic for species names (D-20, D-29). Geologica's cursive and sharpness axes stay at 0, because a report wants its plainest forms.
- Be Vietnam Pro's hyphen is 0.61 em, nearly an en dash, so its subsets leave the hyphen out and the fallback face draws it: a sample id or an invoice number such as INV-2026-013 reads as one id, not three words.
- Labels are in the display face so a plate map's keys and a form's fields use Geologica's tabular figures.
- Tight spacing, md 12 px and lg 24 px, because a report holds a plate map, a table and its notes on one page (Temperament); the body is 17 px all the same, because Be Vietnam Pro is a wide face and an address or a compound's name should keep to one line (D-23).
- Small corners, 2 to 8 px: lab plastic is moulded square at the edges (D-38).
- `--shadow-1` to `--shadow-3` are crisp and low from one light by day, and hairlines by night (D-17, D-41). `--surface-raised` is a sheet a step lighter than the page.
- `--ornament` is `none`: the plate and the strip carry the card, and a mark under every heading would crowd a dense report.
- `--motion-enter` is one 280 ms rise, and `--motion-ambient` is `none` (D-42, D-43).
- `--logo`, `--logo-on-primary` and `--logo-dark` give the dose-response curve in ink on the page, in white on the violet band with its highest readings darker than the band, and in pale ink by night (D-45). The cover's pattern is the plate, so the mark is the other object of the trade, the curve fitted to it, and the two never read as one strip on a phone.
- Waives D-28 for tables only: Be Vietnam Pro draws no figures of one width, so a results column aligns on its right edge and decimal point, every value to the same number of places, rather than digit by digit; labels and plate keys use the display face's tabular figures, and lone figures are lining and proportional as the rule asks.
- Rejected: a clinical white report, a blue accent and a neutral grotesque. Safe, but it is every lab portal and hospital form, and it throws away the stain that makes a cell assay visible.
- Rejected: a dark data dashboard, a black ground, neon curves and a monospace. Striking on a screen, but a study report is printed, signed and filed, and a black page fails on paper.
