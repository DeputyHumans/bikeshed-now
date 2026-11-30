---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Spec Sheet
description: An industrial datasheet. Steel-grey paper, graphite ink, blued-steel covers with a caution-yellow hazard stripe along their top, a yellow edge on every panel, condensed headings and dense tables of part numbers. For datasheets, delivery notes, quotes and inspection reports from a trade that makes or ships hardware.
colors:
  primary: "#013e52"
  on-primary: "#f5c518"
  secondary: "#161b21"
  on-secondary: "#ffffff"
  tertiary: "#9a6e00"
  neutral: "#76808b"
  surface: "#e7ecf1"
  on-surface: "#1a1f26"
  surface-variant: "#dce2e8"
  on-surface-variant: "#465260"
  outline: "#7f8894"
  error: "#b42318"
  band: "#274c65"
  on-band: "#f2f3f1"
  dark:
    primary: "#ffd76a"
    on-primary: "#121a24"
    secondary: "#9cc3e0"
    on-secondary: "#121a24"
    tertiary: "#a37a28"
    neutral: "#7d858e"
    surface: "#121a24"
    on-surface: "#e6e8e6"
    surface-variant: "#1b2530"
    on-surface-variant: "#a7b1bc"
    outline: "#5f6873"
    error: "#f28b82"
    band: "#22445a"
    on-band: "#e9eae6"
typography:
  display-lg:
    fontFamily: Bikeshed Spec Sheet Display, Arial, sans-serif
    fontSize: 57px
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: -0.01em
  display-md:
    fontFamily: Bikeshed Spec Sheet Display, Arial, sans-serif
    fontSize: 48px
    fontWeight: 800
    lineHeight: 1.06
    letterSpacing: -0.01em
  display-sm:
    fontFamily: Bikeshed Spec Sheet Display, Arial, sans-serif
    fontSize: 40px
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Spec Sheet Display, Arial, sans-serif
    fontSize: 33px
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: 0.01em
  headline-md:
    fontFamily: Bikeshed Spec Sheet Display, Arial, sans-serif
    fontSize: 28px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: 0.01em
  headline-sm:
    fontFamily: Bikeshed Spec Sheet Display, Arial, sans-serif
    fontSize: 23px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: 0.015em
  title-lg:
    fontFamily: Bikeshed Spec Sheet Text, Arial, sans-serif
    fontSize: 19px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Spec Sheet Text, Arial, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Spec Sheet Text, Arial, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.02em
  body-lg:
    fontFamily: Bikeshed Spec Sheet Text, Arial, sans-serif
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Spec Sheet Text, Arial, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Spec Sheet Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Spec Sheet Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: 0.04em
  label-md:
    fontFamily: Bikeshed Spec Sheet Text, Arial, sans-serif
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: 0.06em
  label-sm:
    fontFamily: Bikeshed Spec Sheet Text, Arial, sans-serif
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: 0.08em
rounded:
  sm: 1px
  md: 2px
  lg: 3px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 24px
  xl: 40px
motion:
  state-change:
    duration: 0ms
    timingFunction: linear
  surface-enter:
    duration: 0ms
    timingFunction: linear
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 12px
    height: 44px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 12px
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
    rounded: "{rounded.sm}"
    padding: 12px
  masthead:
    backgroundColor: "{colors.band}"
    textColor: "{colors.on-band}"
    typography: "{typography.headline-md}"
    padding: 24px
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
    textColor: "{colors.primary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.sm}"
    padding: 4px
  status-done:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
    typography: "{typography.label-md}"
  highlight:
    backgroundColor: "{colors.band}"
    textColor: "{colors.on-band}"
    typography: "{typography.label-md}"
    rounded: "{rounded.sm}"
    padding: 4px
  icon:
    textColor: "{colors.neutral}"
  error-text:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
    typography: "{typography.body-md}"
  code:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    typography: "{typography.label-md}"
    rounded: "{rounded.sm}"
    padding: 4px
---

## Overview

**Purpose.** For the engineers, buyers and site foremen who read a fastener maker's datasheets, delivery notes and inspection reports, at a workbench, in a site cabin or on a phone between deliveries. In the first second they should feel they are holding a proper datasheet: dense, exact, and in no doubt about which number matters.

**Temperament.** Density 3, tempo 2, motion 0. A page holds a full table of part numbers, sizes and torques; the eye goes from a condensed heading to the figure it came for at a steady pace; nothing moves at all.

**Stance.** Marked: colour sits in a few blocks, the blued-steel cover with its hazard stripe and the yellow edge of each panel, and the page itself is steel-grey paper and graphite ink.

**Calling card.** Caution yellow on steel, carried by `--gradient-brand` and `--shadow-2`: a 12 px hazard stripe of yellow and graphite at 45° along the top of every cover, band and title slide, and a 6 px caution-yellow top edge on every framed panel and sheet, as on a stores bin.

Spec Sheet is the datasheet that comes in the box with the parts. It is built from the things on a workshop wall: steel-grey paper, graphite print, part numbers in tidy columns, sheets of blued steel, and the yellow and black stripes that mark a forklift lane or the edge of a step. The yellow is the one decoration. Everything else is a table, a heading or a figure.

Use it for documents read to find one number fast: a datasheet, a delivery note, a quote, a method statement, an inspection report. It is the wrong choice for a letter of condolence or a launch party; Classic and Broadside suit those.

Two faces share the work. Bikeshed Spec Sheet Display, a renamed subset of Big Shoulders Display, sets headings in condensed letters at 700 and 800, the lettering on a stencilled crate. Bikeshed Spec Sheet Text, a renamed subset of Red Hat Text, sets everything read, with a true italic, tabular figures and a slashed zero for any part number that asks for one, so KF-M12-080 never confuses a 0 with an O.

The sample logo is a hex nut seen from above, yellow with a graphite edge. It has no letters, so it never contradicts the name a document carries; a firm replaces it with its own mark.

## Colors

Steel, graphite and one caution yellow, the colours of a stores cage.

- **Primary, blued steel `#013e52`:** links, the main action and a stat's figure, the colour of a heat-treated bolt. 9.8:1 on the page, and far enough from the graphite ink that a link reads as a link. By night the roles swap: primary becomes a pale caution yellow `#ffd76a`.
- **On-primary, caution yellow `#f5c518`:** the lettering on a steel button, 7.1:1. By night the graphite `#121a24` on the yellow.
- **Caution yellow `#f5c518`:** the hazard stripe and the top edge of every panel. A block and an edge, never text on the page.
- **Secondary, graphite `#161b21`:** a second action, a badge, the second series of a chart. By night a light steel `#9cc3e0`.
- **Tertiary, brass `#9a6e00`:** the third series of a chart, never text. By night `#a37a28`.
- **Neutral `#76808b`:** list markers, chart axes and icons.
- **Surface `#e7ecf1` and on-surface `#1a1f26`:** steel-grey paper, tinted faintly blue, and graphite ink. By night a blued graphite page `#121a24` and a light steel ink `#e6e8e6`.
- **Surface-variant `#dce2e8` and on-surface-variant `#465260`:** table headers, a spec box, code; captions, notes and units. By night `#1b2530` and `#a7b1bc`.
- **Outline `#7f8894`:** table rules and input edges, at 3:1 against the page, because a datasheet's rules are read, not just felt. By night `#5f6873`.
- **Error `#b42318`:** a failed check or a discontinued part, always with the word. By night `#f28b82`.
- **Band `#274c65` and on-band `#f2f3f1`:** blued steel, the sheet a cover, a masthead or a title slide is drawn on, with the hazard stripe along its top. By night it is a deeper blued steel `#22445a`, a step above the page, so a cover stays dark.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 13.9:1 | 14.2:1 |
| on-surface-variant on surface | 6.7:1 | 8.1:1 |
| primary on surface (links) | 9.8:1 | 12.7:1 |
| on-primary on primary | 7.1:1 | 12.7:1 |
| on-band on band | 8.2:1 | 8.5:1 |
| on-secondary on secondary | 17.3:1 | 9.4:1 |
| error on surface | 5.5:1 | 7.3:1 |

Text over the band's steel sheen keeps at least 7.1:1 at its lightest stop by day and 7.9:1 by night. The stripe's yellow keeps 9.5:1 against the graphite it alternates with.

**Charts** take blued steel, graphite and brass, in that order, each at least 3.8:1 on the page and a clear step apart in lightness, so a greyscale photocopy still tells them apart; the caution yellow is kept for the one bar a reader must see, outlined in graphite. A quantity is a ramp from the outline grey to the steel.

## Typography

Scale ratio 1.2, from a 16 px body: 13, 16, 19, 23, 28, 33, 40, 48 and 57 px. A minor third keeps the steps close, because a dense page needs many heading levels that are each clearly smaller than the last without any of them shouting.

- **Display, 57, 48 and 40 px:** the condensed face at 800 and 700, leading 1.05 to 1.08, tracked in by 0.01 em. A datasheet's part name, a cover, a slide's one figure, set heavy so a figure is plainly the focal point. Its figures are lining and proportional, so a lone 1 sits tight to its neighbours.
- **Headline, 33, 28 and 23 px:** the condensed face at 700, tracked out a hair (0.01 to 0.015 em). Section heads and slide titles, in the case they are typed in, so a sentence-length title reads as a sentence.
- **Title, 19, 16 and 13 px:** the text face at 700, for a table's caption, a part's name in a list, a column head.
- **Body, 18, 16 and 14 px at 400:** 16 px at 1.5 for reading, untracked; 18 px for a lede or a slide's body; 14 px for notes, footnotes and the densest tables.
- **Label, 14, 13 and 12 px at 500:** tracked 0.04 to 0.08 em, for table headers, units, field names and the part number above a heading.

The text face's tabular figures do the datasheet's real work: every column of sizes, torques and prices lines up digit under digit. A part number set with `font-variant-numeric: slashed-zero` takes the slashed zero, so no 0 reads as an O. In print, body is 10.5 pt and the smallest label 8 pt.

## Layout

A 12-column grid, 1120 px wide with 16 px gutters and 24 px margins; prose keeps to about 70 characters (eight columns), and tables may take all twelve. A datasheet page is two zones: a narrow column of the part's drawing and key figures, four columns wide, beside eight columns of tables. A sheet for paper is US Letter with 0.6 in margins, its size held in one pair of size properties beside its `@page` rule.

Spacing is tight, as a datasheet's is: xs 4 px, sm 8 px, md 12 px, lg 24 px, xl 40 px. A table row is xs above and below its text; a section opens with lg above its heading and sm below. Group by space first, then by the hairline rule; a box only for the one caution note.

On a phone at 320 px the two zones stack, figures first, and a wide table scrolls inside its own frame rather than shrinking its type.

## Elevation & Depth

Panels are framed, not floated. A raised panel is `--surface-raised`, a near-white `#f6f8fa`, edged by `--shadow-2`: a graphite hairline at 22 % with the faintest contact shade under it, and inside it a 6 px caution-yellow top edge. The hairline is the panel's only border; the yellow edge is the mark every panel, sheet and invoice carries. `--shadow-1` is the same with a 4 px edge, for a slide or a summary box, and `--shadow-3` the hairline with a short fall below, for a dialog.

By night a panel is lifted by lightness, `#1d2732` on the `#121a24` page, with a hairline of the ink at 16 % and a softer yellow edge `#e6bd3c`; there is no drop shadow. There is no glow, no glass and no blur. Print drops every shadow and keeps the hairlines.

## Shapes

Machined corners: sm 1 px for badges and code, md 2 px for buttons and inputs, lg 3 px for panels and slides; full only for an avatar. Rules are 1 px solid (`--rule-weight`), because the density lives in the tables and a heavier rule would clot them.

The hazard stripe is drawn in the band itself, as its first 12 px: yellow and graphite at 45°, 10 px each, so every cover, title slide and masthead is crowned with it at full strength and nothing is ever printed under it. There is no pattern and no ornament: a title has its own weight, and the stripe belongs to covers.

## Motion & Micro-interaction

None. Nothing enters, fades or slides (`--motion-enter` and `--motion-ambient` are `none`), and the interface's state changes take 0 ms. A datasheet is consulted, not watched.

## Voice & Content Strategy

Spec Sheet writes like a good datasheet: the number, its unit and its tolerance, then the condition it holds under. `VOICE.md` has the detail:

- **Tone:** exact and plain. Short sentences in the imperative where a step is meant.
- **Numbers:** always with units, a thin space before mm only where the house style asks; ranges with an en dash, 40–160 mm.
- **Part numbers:** as the catalogue writes them, KF-M12-080, never reworded.
- **Headings:** a part's name and grade, typed in sentence case; units belong to the table.
- **Warnings:** what will go wrong and what to do instead, in one sentence each.
- **Dates and money:** April 14, 2027; $2,041.40.

## Components

- **Buttons:** blued-steel `button-primary` with yellow lettering and graphite `button-secondary`, label-lg, md corners, 44 px high. One primary action a page.
- **Link:** blued steel in the body size, underlined. Pale yellow by night, still underlined.
- **Card:** a framed panel on `--surface-raised` with the `--shadow-2` hairline and its yellow top edge, lg corners.
- **Callout:** surface-variant with sm corners for a note; the caution note is the one callout that carries the hazard stripe along its top.
- **Masthead:** the blued-steel band with the stripe across its top and the part name in the condensed face.
- **Table:** `table-header` in label-md on surface-variant, hairline rows in the outline grey, tabular figures right-aligned with their units in a column of their own.
- **Divider:** the outline hairline.
- **Caption:** body-sm in on-surface-variant, for a drawing's scale or a test's standard.
- **Badge:** label-sm in blued steel on surface-variant, sm corners, for a grade such as 10.9.
- **Status done:** label-md in graphite beside a filled square, for In stock.
- **Highlight:** label-md on the band, sm corners, a tag for New size.
- **Icon:** neutral, line-drawn, square-ended, at text size.
- **Error text:** error colour with what failed and the limit it failed.
- **Code:** the text face's tabular figures on surface-variant, for a part number or a setting.

## Do's and Don'ts

- Do give every figure its unit and every column its header.
- Do keep the hazard stripe to the top of a cover and the one caution note on a page, and the yellow edge to panels.
- Do set part numbers, sizes and prices in tabular figures, right-aligned.
- Do check a long table in print: header rows repeat and no row splits across pages.
- Do check the dark scheme, where links and the main action turn pale yellow.
- Don't put the stripe under text, round a corner past 3 px or add a drop shadow.
- Don't set body text, captions or anything longer than a line in the condensed face.
- Don't use yellow as text on the light page; it is a stripe and an edge, never ink.
- Don't animate anything.
- Don't round figures that the drawing gives to a tolerance.

## Decisions

- Ground: steel-grey paper `#e7ecf1` with graphite ink `#1a1f26`, both tinted faintly blue, because the readers are in workshops and site cabins and the Purpose is a printed datasheet, which is never bright white.
- Type pair: Big Shoulders Display for headings and Red Hat Text for reading. The condensed face carries a part name at size without wasting a column (density 3), and Red Hat Text brings tabular figures and a slashed zero on request, so part numbers and torques line up and read without doubt (D-28).
- Accent: blued steel `#013e52` for links, the main action and figures, because a datasheet's own colour is the metal it describes, and caution yellow for the stripe and the panel edges; yellow cannot be read as text on a light page, so it is never ink by day, and by night, when it can, it becomes the link colour.
- Calling card: caution yellow on steel, in `--gradient-brand` and `--shadow-2`, because the stripe and the yellow edge are what a workshop wall is made of, they read in greyscale, and between them they reach every cover, every deck title slide and every invoice sheet at full strength.
- `--gradient-brand` and `--gradient-accent`: a 12 px hazard stripe drawn as the band's first layer, then blued steel in one hue's own range with the sheen of a rolled sheet; 12 px stays inside the smallest padding a band is given, so the stripe never meets words.
- `--shadow-1` and `--shadow-2`: a graphite hairline as each panel's only border and an inset yellow top edge of 4 and 6 px, from one light; `--shadow-3` the hairline with a short neutral fall for a dialog. By night a light hairline, a softer yellow and lightness instead of a shadow.
- `--surface-raised`: a near-white panel by day and a lifted blued graphite by night, so a framed table separates from the page without a second edge.
- `--rule-weight: 1px` and `--rule-style: solid`: the tables carry the density, and a heavier rule would clot a 40-row table.
- `--display-case: none`: slide titles and section heads are sentences, and the condensed face reads them best in the case they are typed in.
- No `--pattern` and no `--ornament`: the stripe lives in the band and the edge in the frame, so nothing is drawn twice.
- `--logo`, `--logo-on-primary` and `--logo-dark`: the hex nut in yellow with a graphite edge on the page, and in yellow alone on the steel band and the dark page.
- `--motion-enter` and `--motion-ambient` are `none`: motion 0, because a datasheet is consulted, not watched.
- The dark scheme keeps a blued graphite page and a deeper steel cover, and lets the yellow become the link colour, because by night yellow reads as text and the cover must stay the darkest block on the screen.
- Scale ratio 1.2 from a 16 px body, because density 3 needs many heading levels close together, and condensed display type reaches presence at 57 px without a larger step.
- Rejected: a blueprint, white lines on engineering blue with a monospaced face throughout. It is the look of drawings rather than of the datasheet, it prints as slabs of toner, and the drawing grid belongs to the drawing office.
- Rejected: a catalogue page, white ground, a rounded sans and photographs of each part in a grid of cards. It is what every trade website looks like, and the photographs are what a datasheet leaves out.
