---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Topstitch
description: A made-to-measure jeans workshop. Every rule is a seam of copper topstitching, every cover is washed indigo cloth with the white selvedge edge and its red thread down one side, and a brown-paper pattern piece is the mark. For fitting records, cloth and thread orders, repair tickets and invoices from a denim workshop.
colors:
  primary: "#2d3e77"
  on-primary: "#ffffff"
  secondary: "#b9793f"
  on-secondary: "#17161a"
  tertiary: "#1b2236"
  neutral: "#7d776f"
  surface: "#f3ebdf"
  on-surface: "#21232c"
  surface-variant: "#e9e0d1"
  on-surface-variant: "#57534c"
  outline: "#ab7444"
  error: "#b3261e"
  band: "#5272a6"
  on-band: "#ffffff"
  dark:
    primary: "#d18e35"
    on-primary: "#0b1020"
    secondary: "#6f8cc4"
    on-secondary: "#0b1020"
    tertiary: "#e7d6bb"
    neutral: "#7d8397"
    surface: "#0b1020"
    on-surface: "#e7e6e2"
    surface-variant: "#141b2e"
    on-surface-variant: "#aab1c4"
    outline: "#80593a"
    error: "#ff9d90"
    band: "#1d2c4a"
    on-band: "#f3efe6"
typography:
  display-lg:
    fontFamily: Bikeshed Topstitch Display, Arial, sans-serif
    fontSize: 61px
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: -0.02em
  display-md:
    fontFamily: Bikeshed Topstitch Display, Arial, sans-serif
    fontSize: 49px
    fontWeight: 800
    lineHeight: 1.06
    letterSpacing: -0.015em
  display-sm:
    fontFamily: Bikeshed Topstitch Display, Arial, sans-serif
    fontSize: 39px
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.012em
  headline-lg:
    fontFamily: Bikeshed Topstitch Display, Arial, sans-serif
    fontSize: 31px
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Bikeshed Topstitch Display, Arial, sans-serif
    fontSize: 25px
    fontWeight: 700
    lineHeight: 1.18
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Bikeshed Topstitch Display, Arial, sans-serif
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Topstitch Text, Arial, sans-serif
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: -0.005em
  title-md:
    fontFamily: Bikeshed Topstitch Text, Arial, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Topstitch Text, Arial, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Topstitch Text, Arial, sans-serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Topstitch Text, Arial, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Topstitch Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Topstitch Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.03em
  label-md:
    fontFamily: Bikeshed Topstitch Text, Arial, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.04em
  label-sm:
    fontFamily: Bikeshed Topstitch Text, Arial, sans-serif
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.06em
rounded:
  sm: 3px
  md: 6px
  lg: 10px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 28px
  xl: 48px
motion:
  state-change:
    duration: 120ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 300ms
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
    padding: 28px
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
    textColor: "{colors.primary}"
    typography: "{typography.label-md}"
  highlight:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.tertiary}"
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
    rounded: "{rounded.sm}"
    padding: 4px
---

## Overview

**Purpose.** For the customers of a made-to-measure jeans workshop: the fitting record with their measurements, the order that names the cloth and the thread, the repair ticket for a pair worn through at the knee, and the invoice. When a customer unfolds one, it should look like a new pair turned up at the cuff: washed indigo, the white selvedge edge with its red thread, and copper stitching along every seam.

**Temperament.** Density 2, tempo 2, motion 1. A page holds a full measurement sheet without crowding it, headings step up firmly in a condensed face, and a section arrives with one short fade.

**Stance.** Marked: the indigo cloth carries every cover, title slide, masthead and social card, in both schemes; inside a document colour comes back as copper in every rule and washed indigo in links, a figure and one action, on ecru.

**Calling card.** Copper topstitching on every rule: `--rule-style: dashed` at `--rule-weight: 2px`, with copper `#ab7444` in the outline colour, so a table's rows, a letterhead's rule, a total and a card's edge read as seams sewn in copper thread; with the white selvedge edge and its red thread down the right edge of every cover in `--gradient-brand`, and down the right of the cutting table under every sheet in `--gradient-surface`.

Topstitch is drawn from the cutting table of a small jeans workshop: the indigo of the cloth as it fades with washing, the heavy copper thread jeans are sewn with, the white selvedge edge a narrow loom weaves with a coloured thread in it, and the unbleached ecru of the cloth's back and the brown paper patterns hanging on the wall. Every seam on a pair of jeans is topstitched, so every rule in a document is too: nothing here is a plain grey line.

Two faces share the work. Bikeshed Topstitch Display, a renamed subset of Anybody pinned at a semi-condensed width, sets headings and figures: sturdy, a little square, like the printing on a workwear label. Bikeshed Topstitch Text, a renamed subset of Libre Franklin, sets everything read: an American gothic with a long working life, plain and dependable, with a true italic.

The sample logo is a brown-paper pattern piece for the front of a jeans leg, the kind that hangs in rows on a workshop's wall: the side seam one straight edge down its left, the waist across its top, the crotch curving in and out to the fork at its upper right, the inseam back down to a hem as wide as the waist, a grainline with a single arrowhead, and two notches cut into its edges. It carries no letters, so it never contradicts the workshop a document names; a workshop replaces it with its own mark.

## Colors

The palette is the cloth and its thread: indigo, copper, the white and red of the selvedge, on ecru.

- **Band, washed indigo `#5272a6`, and on-band white:** every cover, title slide, masthead and social card, its twill drawn as a faint diagonal and its edges a shade darker, with the selvedge down its right side. White holds 4.9:1 on the band and more on its darker twill and edges. By night the band is raw indigo `#1d2c4a`, with ecru `#f3efe6` on it at 12.1:1.
- **Primary, indigo `#2d3e77`:** links, the one action, a figure that stands alone, the first series of a chart; 8.6:1 on ecru. It is the cloth before washing, deeper than the band. By night copper `#d18e35`, the thread glinting on dark cloth.
- **On-primary:** white by day, the night ink `#0b1020` by night.
- **Outline, copper thread `#ab7444`:** every rule and card edge, dashed, so they read as stitching; 3.3:1 on ecru, enough for a field's edge. By night a darker copper `#80593a`.
- **Secondary, copper `#b9793f`:** a chart's second series and a second action, with dark ink on it. By night a washed indigo `#6f8cc4`.
- **Tertiary, raw indigo `#1b2236`:** a chart's third series and a highlight such as Ready to collect. By night ecru `#e7d6bb`.
- **Neutral `#7d776f`:** list markers, chart axes, icons.
- **Surface `#f3ebdf` and on-surface `#21232c`:** unbleached ecru and an indigo-black ink. By night the indigo-black `#0b1020` and a pale `#e7e6e2`, short of white.
- **Surface-variant `#e9e0d1` and on-surface-variant `#57534c`:** the cutting table, table heads and quiet panels; captions and secondary text. By night `#141b2e` and `#aab1c4`.
- **Error `#b3261e`:** errors, always with the word. By night `#ff9d90`.

For charts, use indigo, copper and raw indigo, then the neutral, then hatching. By day they sit at three lightnesses, raw indigo darkest, indigo between and copper lightest, and by night washed indigo, copper and ecru step up the same way, so bars side by side stay apart without colour vision and on a greyscale printout. A quantity is a ramp of indigo from the table's ecru to the primary.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 13.2:1 | 15.2:1 |
| on-surface-variant on surface | 6.5:1 | 8.8:1 |
| primary on surface (links) | 8.6:1 | 6.9:1 |
| on-primary on primary | 10.2:1 | 6.9:1 |
| on-band on band | 4.9:1 | 12.1:1 |
| error on surface | 5.5:1 | 9.5:1 |

## Typography

Scale ratio 1.25, from a body size of 16 px: 13, 16, 20, 25, 31, 39, 49 and 61 px. A major third gives the condensed headings a firm step up from the text, as a tempo of 2 asks, without shouting.

- **Display, 61, 49 and 39 px:** a cover's title at 800, tracked in by 0.02 em, leading 1.05; a figure that stands alone, a waist, an inseam, a total, at 49 px and 800, so it wins by weight; a section's title at 39 px and 700.
- **Headline, 31, 25 and 20 px:** a slide's or a section's heading, in the condensed display face at 700, sentence case, tracked in by 0.01 em at the two larger sizes, so the letters keep their own space.
- **Title, 20, 16 and 13 px at 700:** in the text face, for a card's heading, a garment's name and a table's caption.
- **Body, 19, 16 and 14 px at 400:** 16 px at 1.6 is the reading size; 19 px for a lede and a slide's text; 14 px for notes and dense tables.
- **Label, 14, 13 and 12 px at 600, tracked 0.03 to 0.06 em:** buttons, table heads and the field names of a measurement sheet.

Anybody is drawn on a width axis, and the display face is pinned at 75, semi-condensed, so long headings and a column of measurements stay narrow. Its subset makes the tabular figures the default, so a column of measurements in the display face lines up and the zero a slide measures its titles by is the wider tabular one; a lone figure, which every template sets proportional, switches to Anybody's proportional figures, so a 1 leaves no gap. Libre Franklin's figures are lining. In print body is 10.5 pt and the smallest label 8 pt.

## Layout

A 12-column grid, 1120 px wide with 24 px gutters; prose keeps to about 66 characters a line (eight columns). A fitting record or an invoice is a US Letter sheet with 0.75 in margins, its size in one pair of properties beside its `@page` rule. A deck is 16:9 with one idea a slide.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 28 px, xl 48 px. A measurement sheet sets each measurement on its own row with sm above and below and a stitched rule between, the figure right-aligned beside its name; a section opens with its heading and then lg. On a phone at 320 px margins fall to md and the display sizes step down one level.

## Elevation & Depth

Nothing casts a shadow. A card, a callout with an edge, and the figure card on a cover are separated by their stitched edge alone, the way a label is sewn onto cloth rather than floating over it; `--shadow-1` to `--shadow-3` are `none`. A raised sheet is a shade lighter than the cutting table under it by day and a step lighter than the indigo-black by night.

The **surface gradient** is the cutting table: ecru, with the selvedge edge of a bolt of cloth laid down its right side, indigo with its white edge and red thread. Print drops the table and keeps the stitched rules.

## Shapes

Workwear corners: sm 3 px for badges and code, md 6 px for buttons and callouts, lg 10 px for cards and slides, full only for an avatar. Every rule is 2 px and dashed, the dashes the length of a topstitch; heavier rules, under a table's head or over a total, are the same seam at double weight in the ink.

The **pattern** is a yoke seam across a cover's top-right corner: the fold of a felled seam as a 24 px band of raw indigo at 0.6, its crease an opaque 6 px line, and two rows of opaque copper stitching 6 px wide with 20/12 dashes, entering from the top edge at x 1140 and leaving the right edge by y 120 of its 1600 px tile, so it holds at the deck's half strength and never runs under a title or the figure card. There is no **ornament**: under a title the stitched rule is enough.

## Motion & Micro-interaction

One short arrival: a section, card or slide fades in and settles 4 px in 300 ms, easing out, like cloth laid on the table. Nothing moves after that; `--motion-ambient` is `none`. Interface feedback uses the motion tokens: 120 ms for a state change, 300 ms for a surface entering, 180 ms for one leaving. Reduced motion and print show every page at rest.

## Voice & Content Strategy

Topstitch writes like the person who measured you: friendly, practical and precise about cloth and fit. `VOICE.md` holds the detail:

- **Tone:** straightforward and warm. The customer is wearing these for years, so say what matters for that.
- **Measurements:** in inches to the quarter, with the name of the measurement: inseam 31¼ in.
- **Cloth:** by weight and kind, 14 oz selvedge, never "premium".
- **Headlines:** sentence case, short and concrete.
- **Dates:** June 6, 2026; times as 2:30 pm.

## Components

- **Buttons:** indigo `button-primary` with white type and copper `button-secondary` with dark ink; label-lg, md corners, 44 px high. One primary action a page.
- **Link:** indigo, underlined; copper by night.
- **Card:** the raised ecru with a stitched copper edge, lg corners, and no shadow.
- **Callout:** surface-variant with md corners, for a note such as "Raw denim shrinks about 2% at the first soak".
- **Table:** `table-header` in label-md on surface-variant over a seam at double weight; stitched rows; figures right-aligned. A measurement sheet names each measurement and gives its figure in inches.
- **Divider:** a stitched rule.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** label-sm in indigo on surface-variant, sm corners, for a cloth weight or a status such as At the machine.
- **Status done:** label-md in indigo beside Ready to collect.
- **Highlight:** label-md in raw indigo, for Second fitting due.
- **Icon:** neutral, line-drawn at text size.
- **Error text:** the error colour, saying what is wrong and what to do.
- **Code:** the text face on surface-variant with sm corners; a workshop's documents rarely need it.

## Do's and Don'ts

- Do draw every rule through `--rule-weight` and `--rule-style`, so it is stitched.
- Do keep the selvedge to the right edge of a cover and of the cutting table, never across a page.
- Do give every measurement its name and its unit, and right-align the figures.
- Do keep the yoke seam in a cover's corner, clear of the title and the figure.
- Don't draw any back-pocket stitching shape; every jeans maker's is its own mark.
- Don't add a shadow to a card; its stitched edge is its only edge.
- Don't set running text in the condensed display face.
- Don't use the copper for text on ecru; it is for rules, chart bars and a second action with dark ink on it.
- Don't write "premium", "artisanal", "iconic" or "heritage".

## Decisions

- Waives D-83: the ground is unbleached ecru, the undyed cotton the jeans are cut from, so its warmth is the cloth's; the indigo stays in the band and the ink.
- The calling card is copper topstitching on every rule, `--rule-style: dashed` at 2 px with copper in the outline colour: every seam on a pair of jeans is topstitched, so a document whose rows, totals and edges are stitched is plainly from a jeans workshop (Purpose). Dashed is the one rule style no other design uses, and at 2 px in copper it reads as thread, never as a perforation.
- The invoice and the fitting record carry the card through their rules, which they read from `--rule-weight` and `--rule-style`, and through the cutting table's selvedge in `--gradient-surface`, so a sheet is stitched even where no cover is drawn.
- The ground is unbleached ecru `#f3ebdf`, the back of the cloth and the paper patterns on the wall, so a printed fitting record looks like it came from the cutting table (Purpose).
- The band is washed indigo `#5272a6`, a faded blue rather than a navy, with a raw indigo `#1d2c4a` by night, so a cover never turns into a pale slab on a dark page (D-17).
- The selvedge on every cover is a white edge 14 px wide with a 3 px red thread in it, wide enough to survive a cover shown 400 px wide, and the deck's narrow section bar, painted with the same gradient, becomes a strip of indigo ending in that selvedge.
- The twill is a faint diagonal and the cloth darkens toward its edges, so white type keeps at least 4.9:1 everywhere on a cover; nothing is lightened under words (D-67, D-51).
- `--pattern` is a yoke seam with twin copper stitching across a cover's top-right corner, drawn opaque and wide enough to hold at the deck's half strength, and kept above the figure card (D-51). It is a yoke, a straight panel seam every pair of jeans has, not a pocket's stitching.
- `--ornament` is `none`: a stitched rule under a title would be one seam too many, and the cover's selvedge and seam carry the card.
- Deep indigo `#2d3e77` is the one accent by day, for links, a figure and one action; copper `#d18e35` takes the job by night, as thread catches the light on dark cloth (D-14, D-17). Indigo is one of three blues in this family, with Concierge's navy and Guilloché's blued steel; it is kept because the cloth is indigo, and Topstitch reads apart from both by its washed twill band, its selvedge and its copper stitched rules.
- Indigo, copper and raw indigo sit at three lightnesses by day, and washed indigo, copper and ecru by night, so a chart's first three series stay apart on a greyscale printout (D-19).
- Anybody over Libre Franklin: Anybody's width axis pinned at 75 gives headings the narrow, square stance of a workwear label, and keeps a long garment name on one line; Libre Franklin is an American gothic of the kind printed on work clothes for a century, plain at reading size, with a true italic (D-20, D-29).
- Anybody's subset makes its tabular figures the default: a slide measures its titles in the width of the zero, and Anybody's proportional zero is narrow beside its letters, so titles broke early. The tabular zero is 8% wider, a title keeps to two lines at 0.01 em of tracking, and a lone figure still switches to proportional figures where a template asks for them (D-28).
- Small, square-ish corners, 3 to 10 px: a label is cut square and sewn down (D-38).
- `--shadow-1` to `--shadow-3` are `none` and `--surface-raised` is a lighter ecru: a card is separated by its stitched edge alone, one edge and no more (D-35, D-41).
- `--motion-enter` is a 300 ms fade with a 4 px settle, once, and `--motion-ambient` is `none` (D-42, D-43).
- `--logo`, `--logo-on-primary` and `--logo-dark` give the paper pattern piece in kraft with a brown edge on ecru, in a paler kraft with a dark edge on the washed indigo band, and with a pale edge on the night page and band (D-45). A pattern piece is the workshop's own object and the thing that makes a pair made to measure; a pair of trousers would be the shop's stock icon, and the mark is a different object from the seam on the cover.
- Waives D-15: the selvedge's red thread sits beside the indigo in `--gradient-brand`, `--gradient-accent` and `--gradient-surface`, as a hard 3 px stripe of a real material and never a blend between the two hues.
- Waives D-28 for tables only: Libre Franklin draws no figures of one width, so a column of measurements or prices aligns on its right edge, every figure to the same number of places, rather than digit by digit; lone figures are lining and proportional as the rule asks.
- Rejected: a raw-denim workwear look, a near-black indigo ground, a stencil face and orange safety accents. Strong, but it belongs to factories and workwear brands, not to a workshop fitting one customer at a time, and it prints as a slab.
- Rejected: a soft tailoring look, cream paper, a fine serif and a hairline in tan. Gracious, but every tailor and bridal shop wears it, and it loses the cloth and the thread that make jeans what they are.
