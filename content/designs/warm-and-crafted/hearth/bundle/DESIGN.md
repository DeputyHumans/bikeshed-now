---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Hearth
description: A cabin in the north. Cream wool pages, bark-brown ink and pine-green links, with wool-red covers that carry a knitted band of cream stitches. For pattern leaflets, workshop invoices, shade cards and a wool shop's newsletter.
colors:
  primary: "#003f31"
  on-primary: "#f8f1e6"
  secondary: "#9e272b"
  on-secondary: "#f8f1e6"
  tertiary: "#aa7d34"
  neutral: "#84786f"
  surface: "#f7ece2"
  on-surface: "#251c18"
  surface-variant: "#ede1d4"
  on-surface-variant: "#5e4f46"
  outline: "#d0c1b3"
  error: "#833404"
  band: "#9e272b"
  on-band: "#f8f1e6"
  dark:
    primary: "#acd4b2"
    on-primary: "#21140f"
    secondary: "#e78987"
    on-secondary: "#21140f"
    tertiary: "#e1b671"
    neutral: "#84786f"
    surface: "#21140f"
    on-surface: "#f0e8dc"
    surface-variant: "#2d1f1c"
    on-surface-variant: "#bcafa0"
    outline: "#50413c"
    error: "#f09c7e"
    band: "#892124"
    on-band: "#f8f1e6"
typography:
  display-lg:
    fontFamily: Bikeshed Hearth Display, Georgia, serif
    fontSize: 51px
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: -0.02em
  display-md:
    fontFamily: Bikeshed Hearth Display, Georgia, serif
    fontSize: 42.5px
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.018em
  display-sm:
    fontFamily: Bikeshed Hearth Display, Georgia, serif
    fontSize: 35px
    fontWeight: 600
    lineHeight: 1.12
    letterSpacing: -0.014em
  headline-lg:
    fontFamily: Bikeshed Hearth Display, Georgia, serif
    fontSize: 29.5px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Bikeshed Hearth Display, Georgia, serif
    fontSize: 24.5px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: -0.006em
  headline-sm:
    fontFamily: Bikeshed Hearth Display, Georgia, serif
    fontSize: 20.5px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Hearth Display, Georgia, serif
    fontSize: 20.5px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Hearth Text, Verdana, sans-serif
    fontSize: 17px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Hearth Text, Verdana, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Hearth Text, Verdana, sans-serif
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Hearth Text, Verdana, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Hearth Text, Verdana, sans-serif
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Hearth Text, Verdana, sans-serif
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.02em
  label-md:
    fontFamily: Bikeshed Hearth Text, Verdana, sans-serif
    fontSize: 13.5px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.04em
  label-sm:
    fontFamily: Bikeshed Hearth Text, Verdana, sans-serif
    fontSize: 12.5px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.06em
rounded:
  sm: 4px
  md: 8px
  lg: 14px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 28px
  xl: 48px
motion:
  state-change:
    duration: 140ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 300ms
    timingFunction: cubic-bezier(0.2, 0.7, 0.2, 1)
  surface-exit:
    duration: 200ms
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
    textColor: "{colors.primary}"
    typography: "{typography.label-md}"
  highlight:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-md}"
    rounded: "{rounded.sm}"
  icon:
    textColor: "{colors.neutral}"
  error-text:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
    typography: "{typography.body-md}"
---


## Overview

**Purpose.** For the knitters and customers of a small wool company, reading a pattern leaflet, a workshop invoice, a shade card of the season's colourways or the newsletter, on a phone by the stove or printed for the workbasket. The first second should feel like pulling on a thick sweater in a warm cabin: plain, warm and made by hand.

**Temperament.** Density 2, tempo 1, motion 1. A page holds a full pattern or a season's shade card; the eye moves slowly, in small steps of size; and the only motion is a page settling into place.

**Stance.** Marked: colour sits in a few blocks. Covers and title slides are wool red with a knitted band across their top; inside, the page is cream wool and bark-brown ink, with pine green for links and the main action.

**Calling card.** Knitting, carried by `--pattern` and `--gradient-surface`: a Fair Isle band of cream stitches worked right across the top of every wool-red cover (a border row, three rows of small pines with a seed stitch between them, a border row), and a soft wool ribbing behind every sheet and slide, as on a sweater's cuff.

Hearth is the leaflet a small mill tucks into a parcel of yarn. The paper is the colour of undyed wool, the ink the brown of birch bark, and the covers the red that northern cabins are painted. Across the top of each cover runs a band of knitting, cream on red, drawn stitch by stitch: each stitch is the V of two leaning legs that every knitter knows, so the band reads as knitting before it reads as decoration. Inside a document, each sheet and slide lies on ribbing, the stretchy knit of a cuff, in two tones of oat.

Two faces do the work. Bikeshed Hearth Display, a renamed subset of Petrona, sets titles and headings: a sturdy serif with soft, wedge-shaped serifs, at 600 and 700, so a pattern's name sits on the page like a stamped label. Bikeshed Hearth Text, a renamed subset of Figtree, sets everything read: a friendly, open sans with a true italic for a stitch's name and tabular figures for a kit list or a stitch count.

The sample logo is a knitted mitten with a row of stitches across its back and a ribbed cuff, in wool red. On a cover it is sewn on as a woven label, cream on pine. It has no letters, so it never contradicts the name a document carries; a business replaces it with its own.

## Colors

Three yarns on undyed wool: wool red for covers and one highlight, pine for links and actions, mustard for a chart's third series.

- **Primary, pine `#003f31`:** links, the main action, a figure that matters, the woven label on a cover. A deep blue-green, dark enough for 10:1 on the cream and green enough to be seen beside the bark ink. Dark: a lichen green `#acd4b2`.
- **On-primary, cream `#f8f1e6`:** text on a pine button. Dark: the night ground `#21140f`.
- **Secondary, wool red `#9e272b`:** the band, covers and title slides, the one highlight a page may carry, the mark. Dark: a lifted wool red `#e78987` for small things; covers deepen instead.
- **Tertiary, mustard `#aa7d34`:** the third series of a chart and a swatch beside a colourway. Never text. Dark: `#e1b671`.
- **Neutral `#84786f`:** list markers, chart axes and icons.
- **Surface `#f7ece2` and on-surface `#251c18`:** undyed wool and birch-bark ink, both tinted warm. Dark: the cabin at night by the stove, `#21140f`, and a cream ink `#f0e8dc`.
- **Surface-variant `#ede1d4` and on-surface-variant `#5e4f46`:** a callout, a table header, a quiet panel; captions, dates and stitch counts. Dark: `#2d1f1c` and `#bcafa0`.
- **Outline `#d0c1b3`:** hairlines and the edges of inputs. Dark: `#50413c`.
- **Error `#833404`:** a rust, kept apart from the wool red, always with the word. Dark: `#f09c7e`.
- **Band `#9e272b` and on-band `#f8f1e6`:** the wool-red cover and its cream ink. By night the cover deepens to `#892124`, the red by firelight, and keeps its cream words; it never turns pale.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 14.3:1 | 14.7:1 |
| on-surface-variant on surface | 6.7:1 | 8.3:1 |
| primary on surface (links) | 10.3:1 | 10.9:1 |
| primary on surface-variant | 9.3:1 | 9.7:1 |
| on-primary on primary | 10.7:1 | 10.9:1 |
| on-secondary on secondary | 6.7:1 | 7.1:1 |
| on-band on band | 6.7:1 | 8.1:1 |
| error on surface | 7.3:1 | 8.3:1 |

The cover's gradient runs from `#a9302f` at its top to `#8c2329` at its foot, and the cream ink keeps at least 5.9:1 on its lightest stop; by night it runs from `#922a2e` to `#741c22`, at least 7.2:1.

**Charts** take pine, wool red and mustard, in that order, then the neutral and a dashed pine for a fifth series. They step in lightness (0.32, 0.47 and 0.62 in OKLCH) as well as hue, so bars side by side stay apart for a colour-blind reader and in a greyscale print, and each keeps at least 3:1 on the cream page. Quantities use a ramp of pine from the surface-variant to the primary.

## Typography

Scale ratio 1.2, a minor third, from a 17 px body: 14, 17, 20.5, 24.5, 29.5, 35, 42.5 and 51 px. Tempo 1 asks for small steps, and a pattern leaflet needs many levels (pattern, section, size, row) that each look like a choice.

- **Display, 51, 42.5 and 35 px:** a pattern's name, a cover's title, an amount due. Petrona at 700 and 600, leading 1.08 to 1.12, tracked in by 0.014 to 0.02 em. Its figures are lining and proportional, so a 1 sits close to its neighbours and a 0 never reads as an O; at 700 a figure on a slide is plainly heavier than the slide's heading.
- **Headline, 29.5, 24.5 and 20.5 px at 600:** a section such as "Casting on" or "Yarn and needles", in sentence case.
- **Title, 20.5 px in Petrona at 600, then 17 and 14 px in Figtree at 600:** a size in a pattern, a workshop's name, a table's caption.
- **Body, 20, 17 and 15 px at 400:** Figtree at 17 px with a 1.6 leading for reading; 20 px for a newsletter's opening; 15 px for notes and the abbreviations list. Never tracked.
- **Label, 15, 13.5 and 12.5 px at 600, tracked 0.02 to 0.06 em:** buttons, table headers, a needle size, a kicker such as "Pattern 14". Written in the case the words take.

Figtree's italic names a stitch the first time it appears ("knit two together, *k2tog*"); its bold is kept for a warning in a pattern ("**Do not cut the yarn.**"). Both faces draw lining figures by default, so an invoice number, a telephone number and a stitch count all sit on the line; tables of sizes, prices and counts use `tabular-nums`. In print, body is 11 pt and the smallest label 8 pt.

## Layout

A 12-column grid, 1080 px wide with 24 px gutters; running text takes eight columns, about 66 characters a line. A pattern leaflet keeps its materials (yarn, needles, gauge) in a four-column panel beside the instructions on a wide screen and above them on a phone.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 28 px, xl 48 px. A section opens with lg above its heading; steps in a pattern are separated by sm; a cover gives its title xl of room. A sheet for paper is US Letter with 0.75 in margins, set in one pair of size properties beside its `@page` rule; a pattern runs onto as many sheets as it needs, each numbered in its footer.

On a phone at 320 px the margins fall to md, the materials panel moves above the steps, and the display sizes step down one level.

## Elevation & Depth

Low and warm. A sheet or a slide lies on ribbing (`--gradient-surface`): soft vertical ribs every 12 px in two tones of oat, the knit of a cuff, with the sheet itself flat on top. A card sits on the page with a soft shadow from one light above, in the bark ink at 8 to 28 per cent; there is no colour in any shadow. By night the ribs are two tones of the dark wool and a panel is lifted by lightness, with a hairline of cream at its edge instead of a shadow. Print drops every shadow and the ribbing; the cover prints as drawn.

## Shapes

Soft, like wool: sm 4 px for badges and code, md 8 px for buttons, callouts and inputs, lg 14 px for cards and slides, full only for an avatar. Rules are 1 px hairlines in the outline colour; the rule above a total is the ink.

The **pattern** is the knitted band: on a 1440 by 1200 px tile, seven rows of knit stitches 18 px wide across its top (a cream border row, a row of space, three rows of small pines with a seed stitch between, space, and a border row), about 100 px deep in all, and nothing beneath. Each stitch is two leaning legs with a gap at their foot, cream at 80 per cent, so on the wool-red cover it reads as the second yarn of a two-colour knit, and on the cream page or a cream panel it all but vanishes. The band repeats every ten stitches, ends on a whole pine at its right, and runs the cover's full width from there, so a phone's corner shows a whole tree; only its first three stitches at the far left ease in. It sits across a cover's top, above the title and the figure, never behind a paragraph. By night it has its own file, a little fainter.

There is no ornament: the band and the ribbing are the knitting, and a cover's title needs nothing under it.

## Motion & Micro-interaction

One movement: a page or a card settles into place with `--motion-enter`, from 6 px below and transparent to its place in 380 ms, easing out. Nothing else moves, and nothing repeats (`--motion-ambient` is `none`).

State changes take 140 ms, a surface opening 300 ms and closing 200 ms. On paper nothing moves, and a reader who asks for reduced motion sees every page at rest.

## Voice & Content Strategy

Hearth writes like the person behind the counter of a small yarn shop: plain, warm and exact about the things that matter (yarn, needle size, gauge, dates). `VOICE.md` has the detail.

- **Tone:** friendly and practical. Encouragement comes from clear steps, never from exclamation marks.
- **Patterns:** the standard abbreviations, spelled out once in a list (k, p, k2tog, ssk); sizes in order; counts in brackets after the row they belong to.
- **Measurements:** both systems where knitters use both: 10 cm (4 in), 4.5 mm needles (US 7).
- **Dates and money:** March 14; $86.00; a workshop's time as 6:30 pm.
- **Headings:** sentence case, short, a noun or an instruction ("Cast on", "Shape the thumb").

## Components

- **Buttons:** pine `button-primary` and wool-red `button-secondary`, label-lg, md corners, 44 px high. One red button a screen at most.
- **Link:** pine in the body size, underlined; lichen green by night.
- **Card:** the surface, lg corners, `--shadow-2`, 28 px padding: a pattern's materials, a workshop's place and time.
- **Callout:** the surface-variant with md corners, for a tip, a substitution or a note on gauge.
- **Table:** `table-header` in label-md on the surface-variant, hairline rows, sizes and prices right-aligned in tabular figures.
- **Divider:** the outline hairline.
- **Caption:** body-sm in on-surface-variant, under a swatch or a photograph.
- **Badge:** label-sm in pine on the surface-variant, sm corners, for a size or a skill level such as Beginner.
- **Status done:** label-md in pine, beside the word, for a workshop that is full or an order that has shipped.
- **Highlight:** label-md in cream on wool red, sm corners, for the one thing a page wants noticed, such as New colourway.
- **Icon:** neutral, line-drawn, at text size.
- **Error text:** the rust, with what went wrong and what to do.

## Do's and Don'ts

- Do keep the knitted band on covers, title slides and a newsletter's masthead, across the top, above the title.
- Do give every pattern its materials, gauge and abbreviations before its first row.
- Do write measurements in both systems where knitters use both.
- Do keep wool red to covers, the mark and one highlight a page.
- Do print a test page: the cover prints red and the band cream, and everything else is ink on paper.
- Don't put the band behind a paragraph or a figure; it belongs to a cover's top.
- Don't colour body text, or use the mustard for words.
- Don't add a second pattern, a plaid or a photograph behind the band.
- Don't use exclamation marks to sound friendly; a clear step is friendlier.
- Don't say "seamless", "elevate" or "game-changing", and never about a seam.

## Decisions

- Ground: undyed wool `#f7ece2` and birch-bark ink `#251c18`, both warm and barely tinted, because the Purpose is a parcel of yarn and a leaflet in it, and bright white reads as an office.
- Type pair: Petrona over Figtree. Petrona's soft wedge serifs at 600 and 700 give a pattern's name the weight of a stamped label without the hardness of a slab, and Figtree's open, friendly shapes read well at 17 px on a phone by the stove; Figtree has a true italic and tabular figures, so a stitch's name and a column of counts are never faked (D-20, D-28).
- Accent: pine `#003f31` carries links and the main action, and wool red carries the covers, the mark and one highlight. Several designs nearby already lead with a red, a moss or a teal (D-08), so the pine is deep and blue-leaning to stay apart from them while still reading as green beside the bark ink; the red owns the first screen as the band.
- Calling card: knitting, in `--pattern` and `--gradient-surface`, because a strip of knit stitches is what a knitter recognises in a second; the band reaches every cover, title slide and masthead, and the ribbing reaches every sheet and slide, the invoice's and the deck's among them.
- The band's stitches are cream at 80 per cent, so the same file is a second yarn on the red and nothing on the cream; panels that wear the pattern keep their words clear (D-51).
- The band ends on a whole pine at the tile's right edge and runs the full width from there, because a cover's pattern is anchored at its top right: a phone's corner then shows a complete tree, and the desktop's figure card sits below the band's last row, about 100 px down.
- `--gradient-surface`: ribbing, two tones of oat in vertical ribs every 12 px, the knit of a cuff, so a sheet or a slide lies on wool; by night two tones of the dark wool. It is a single hue's range at low chroma (D-15) and never behind words, only around a sheet.
- Chart colours step in lightness as well as hue, pine, red and mustard at 0.32, 0.47 and 0.62, so they stay apart as bars side by side for a colour-blind reader and in greyscale (D-19).
- `--gradient-brand`: wool red falling from `#a9302f` to `#8c2329`, one hue's own range, the look of light on a knitted surface (D-15); by night a deeper red, `#922a2e` to `#741c22`, so a dark room is not lit by its cover (D-17).
- `--gradient-accent`: pine, for a social post or a second cover, so the second block is the second yarn.
- `--shadow-1` to `--shadow-3`: one light from above in the bark ink, never coloured (D-41); by night a hairline of cream and lightness instead (D-17).
- `--surface-raised`: the surface by day and the surface-variant by night, so a night panel lifts by lightness.
- `--ornament: none`: the band is on the cover and the ribbing is behind the page, so a title needs no line under it.
- `--logo`, `--logo-on-primary` and `--logo-dark`: the mitten in wool red on cream, cut from one colour; on a cover sewn on as a woven label, a cream mitten on a pine tab, so it stays whole where the band runs behind it on a small post; and in the light red by night.
- Night ground `#21140f`, a dark wool by firelight, a touch redder than the page by day, with lichen-green links, so the night scheme is its own room and not another design's (D-08, D-17).
- `--rule-weight: 1px` and `--rule-style: solid`: hairlines, because the knitting is the one texture a page needs.
- `--motion-enter`: one settle in 380 ms, because motion 1 allows an arrival and nothing more; `--motion-ambient: none`.
- Scale ratio 1.2 from a 17 px body, because tempo 1 asks for small steps and a pattern needs many levels.
- Rejected: a pine-green ground with cream type and a plaid pattern, because a dark ground prints as a slab of toner on a pattern leaflet, and a plaid is a blanket's material, not a knitter's.
- Rejected: a rough, hand-lettered display face over a typewriter text face, because a pattern is read row by row and counted, and a typewriter face says "office" where the Purpose says "cabin".
