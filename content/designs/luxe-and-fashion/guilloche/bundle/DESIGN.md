---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Guilloché
description: An independent watchmaker's bench. Every cover is a salmon watch dial engraved in a fine diamond lattice, with the minute track of a dial in its corner and a blued steel hand for a mark; the pages are warm white paper with a Bodoni for figures. For service quotations, timing certificates, restoration reports and invoices from a watch workshop.
colors:
  primary: "#3b5984"
  on-primary: "#ffffff"
  secondary: "#b37458"
  on-secondary: "#1c1310"
  tertiary: "#4a3329"
  neutral: "#8a786f"
  surface: "#f8eae2"
  on-surface: "#241a17"
  surface-variant: "#efdfd5"
  on-surface-variant: "#67524a"
  outline: "#dec8bc"
  error: "#b3261e"
  band: "#d59c7f"
  on-band: "#1f120c"
  dark:
    primary: "#e4b5a4"
    on-primary: "#170c05"
    secondary: "#9893d8"
    on-secondary: "#170c05"
    tertiary: "#a07a4c"
    neutral: "#8d7b72"
    surface: "#170c05"
    on-surface: "#f0e5df"
    surface-variant: "#24170f"
    on-surface-variant: "#c9b4aa"
    outline: "#3e2c23"
    error: "#ff9d90"
    band: "#3b2219"
    on-band: "#f6e4da"
typography:
  display-lg:
    fontFamily: Bikeshed Guilloche Display, Georgia, serif
    fontSize: 51px
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: -0.02em
  display-md:
    fontFamily: Bikeshed Guilloche Display, Georgia, serif
    fontSize: 42px
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.015em
  display-sm:
    fontFamily: Bikeshed Guilloche Display, Georgia, serif
    fontSize: 35px
    fontWeight: 500
    lineHeight: 1.12
    letterSpacing: -0.012em
  headline-lg:
    fontFamily: Bikeshed Guilloche Display, Georgia, serif
    fontSize: 29px
    fontWeight: 500
    lineHeight: 1.18
    letterSpacing: -0.008em
  headline-md:
    fontFamily: Bikeshed Guilloche Display, Georgia, serif
    fontSize: 24px
    fontWeight: 500
    lineHeight: 1.22
    letterSpacing: -0.005em
  headline-sm:
    fontFamily: Bikeshed Guilloche Display, Georgia, serif
    fontSize: 20px
    fontWeight: 500
    lineHeight: 1.28
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Guilloche Display, Georgia, serif
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Guilloche Text, Trebuchet MS, sans-serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.005em
  title-sm:
    fontFamily: Bikeshed Guilloche Text, Trebuchet MS, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Guilloche Text, Trebuchet MS, sans-serif
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Guilloche Text, Trebuchet MS, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0.005em
  body-sm:
    fontFamily: Bikeshed Guilloche Text, Trebuchet MS, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0.01em
  label-lg:
    fontFamily: Bikeshed Guilloche Text, Trebuchet MS, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.04em
  label-md:
    fontFamily: Bikeshed Guilloche Text, Trebuchet MS, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.05em
  label-sm:
    fontFamily: Bikeshed Guilloche Text, Trebuchet MS, sans-serif
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: 0.08em
rounded:
  sm: 2px
  md: 4px
  lg: 8px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 32px
  xl: 56px
motion:
  state-change:
    duration: 140ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 360ms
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
    padding: 32px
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
    backgroundColor: "{colors.surface}"
    textColor: "{colors.tertiary}"
    typography: "{typography.label-md}"
  chart-second:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
  icon:
    textColor: "{colors.neutral}"
  error-text:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
    typography: "{typography.body-md}"
  band:
    backgroundColor: "{colors.band}"
    textColor: "{colors.on-band}"
    typography: "{typography.display-lg}"
---

## Overview

**Purpose.** For the owners of mechanical watches and the watchmaker who services them: the service quotation a customer reads before saying yes, the timing certificate with its daily rate in five positions, the restoration report with what was replaced and why, and the invoice on collection. The case back comes off under a bench lamp, and there they are: a salmon dial, a blued hand, and every figure measured.

**Temperament.** Density 1, tempo 1, motion 1. A page holds little and holds it still: wide margins, a slow step from a figure to the words under it, and one short fade as a section arrives.

**Stance.** Marked: the salmon dial carries every cover, title slide, masthead and social card, in both schemes; inside a document colour comes back only as the blued steel of links, figures and one action, on warm white paper.

**Calling card.** The engine-turned dial: a hobnail lattice of lines crossing at 45° over salmon `#d59c7f`, carried by `--gradient-brand` on every cover and by `--gradient-surface`, fainter, on the bench under every sheet and slide; with a quarter of a dial's railway minute track, its batons at every fifth minute, centred on each cover's top-right corner in `--pattern`.

Guilloché is drawn from the bench of a small watch workshop: the salmon dial that has come back into fashion with collectors, the heat-blued steel of a hand and a screw, the ink-black printing of a minute track, and the warm white of the card a timing certificate is printed on. The lattice is the pattern an engine turns into a dial, small pyramids in rows, drawn here as two sets of fine lines: the darker set is the shadow side of each facet, the paler set its lit side, so the dial looks cut rather than printed.

Two faces share the work. Bikeshed Guilloche Display, a renamed subset of Libre Bodoni, sets titles and every figure that stands alone: a Didone, upright and high in contrast, the face of a dial's numerals. Bikeshed Guilloche Text, a renamed subset of Alegreya Sans, sets everything read: a humanist sans with a calligraphic hand in it, small and warm, with a true italic, and its figures made lining by default so a rate of +3 s/d never reads as old-style.

The sample logo is a Breguet hand in blued steel: a blade from a round pivot, a hollow moon just past its middle, a long needle beyond it and a short counterweight tail, pointing to one o'clock. It carries no letters, so it never contradicts the workshop a document names; a workshop replaces it with its own mark.

## Colors

Three materials make the palette: the salmon of the dial, the blued steel of a hand, and the ink of a dial's printing, on warm white paper.

- **Band, salmon dial `#d59c7f`, and on-band, dial ink `#1f120c`:** every cover, title slide, masthead and social card, with the lattice drawn over it. Dial ink holds 7.7:1 on the flat band and 6.0:1 on its darkest facet. By night the band is a fumé dial, `#3b2219` at its centre darkening to its rim, with pale salmon `#f6e4da` on it at 11.9:1.
- **Primary, blued steel `#3b5984`:** links, the one action, a figure that stands alone, the first series of a chart. It is the colour steel turns when it is heated for a hand or a screw, a slate blue as it looks under a bench lamp, 6.1:1 on the paper. By night it becomes pale salmon `#e4b5a4`, since steel reads as light only on a pale dial.
- **On-primary:** white by day; the night ink `#170c05` by night.
- **Secondary, dial copper `#b37458`:** a chart's second series and a second action, with dial ink on it. By night a steel lavender `#9893d8`.
- **Tertiary, dial ink `#4a3329`:** a chart's third series and a short highlight such as Overdue. By night a gilt brown `#a07a4c`.
- **Neutral `#8a786f`:** list markers, chart axes and icons.
- **Surface `#f8eae2` and on-surface `#241a17`:** the warm white of a certificate card, with a breath of the dial's salmon in it, and a brown-black ink. By night the fumé brown `#170c05` and a pale `#f0e5df`, kept short of white.
- **Surface-variant `#efdfd5` and on-surface-variant `#67524a`:** table heads, quiet panels and the bench under a sheet; captions, units and secondary text. By night `#24170f` and `#c9b4aa`.
- **Outline `#dec8bc`:** hairlines. By night `#3e2c23`.
- **Error `#b3261e`:** errors and refused items, always with the word. By night `#ff9d90`.

For charts, use blued steel, dial copper and dial ink, then the neutral, then hatching for a fifth series. By day they sit at three lightnesses, steel in the middle, copper lightest and ink darkest, so bars side by side stay apart on a greyscale printout and without colour vision; by night salmon is lightest, lavender next and gilt darkest. A quantity is a ramp of blued steel from the outline colour to the primary. Each holds 3:1 or more on the paper.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 14.4:1 | 15.6:1 |
| on-surface-variant on surface | 6.2:1 | 9.7:1 |
| primary on surface (links) | 6.1:1 | 10.5:1 |
| on-primary on primary | 7.1:1 | 10.5:1 |
| on-band on band | 7.7:1 | 11.9:1 |
| error on surface | 5.5:1 | 9.6:1 |

The lattice only nudges the dial a step lighter or darker: dial ink holds 6.0:1 on the darkest facet over the darkest part of the sheen, and pale salmon holds at least 8:1 by night.

## Typography

Scale ratio 1.2, from a body size of 17 px: 14, 17, 20, 24, 29, 35, 42 and 51 px. A minor third keeps the steps calm, as the Temperament asks, and still leaves a dial's numerals room to stand apart from the text under them.

- **Display, 51, 42 and 35 px:** a cover's title in the Didone at 400, tracked in by 0.02 em, leading 1.08; every figure that stands alone, a rate, a total, the amount due, at 42 px and 700, so a figure wins by weight beside a heading; a section's title at 35 px and 500.
- **Headline, 29, 24 and 20 px at 500:** a slide's or a section's heading, in the Didone, sentence case.
- **Title, 20 px in the Didone at 700, then 17 and 14 px in the text face at 700:** a card's heading, a movement's name, a table's caption.
- **Body, 20, 17 and 14 px at 400:** 17 px at 1.55 is the reading size, because Alegreya Sans is small on its body; 20 px for a lede and a slide's text; 14 px for notes and dense tables. Running text is tracked open by 0.005 em, as a small face needs at reading size.
- **Label, 14 and 13 px at 700, tracked 0.04 to 0.05 em, and 12 px at 400 tracked 0.08 em:** buttons, table heads and field names.

Figures are set for their job. The text face's figures are lining by default and tabular on request, so a column of rates or prices lines up digit under digit; the Didone's figures are lining and proportional, so a lone 1 leaves no gap and a 0 never reads as an O. In print body is 11.5 pt and the smallest label 8 pt.

## Layout

A 12-column grid, 1080 px wide with 24 px gutters; prose keeps to about 62 characters a line (seven columns). A certificate or an invoice is a US Letter sheet with 0.8 in margins, its size in one pair of properties beside its `@page` rule. A deck is 16:9, one idea a slide.

Spacing is generous, as a density of 1 asks: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 56 px. A section opens with its heading and then lg; a figure sits over its label with xs between; a timing table's rows take sm above and below. On a phone at 320 px the margins fall to md and the display sizes step down one level.

## Elevation & Depth

The bench is lit from above. By day a sheet casts a short contact shade and a soft fall in brown-black at low opacity, and a card a little less; by night nothing casts a shadow, a sheet is lifted a step in lightness from the fumé desk, and a hairline of pale salmon marks its edge. Print drops every shadow.

The **surface gradient** is the bench itself: the paper's own shade engraved with the same hobnail lattice as the dial, faint enough to read as texture beside a sheet, so an invoice or a deck carries the dial even where no cover is drawn. By night the lattice darkens the fumé desk instead.

## Shapes

Small, precise corners: sm 2 px for badges and code, md 4 px for buttons and callouts, lg 8 px for cards and slides, full only for an avatar. A watch case is turned, not rounded off, so nothing is soft.

The **pattern** is a quarter of a dial's railway minute track, centred on a cover's top-right corner as if the dial's centre sat there: two opaque rails 5 px wide, a 4 px tick every minute and an 8 by 40 px baton every five, with the dial's hour batons inside it, 12 px wide, 90 to 140 px from the corner, so the corner itself carries the dial where a phone shows only the corner; all of it within x 1360 to 1600 and y 0 to 240 of its 1600 px tile, so on a landing tile it stays 40 px clear of a headline's last word. It is opaque so it holds at the deck's half strength and on a thumbnail, and it stays clear of a cover's title and lede. There is no **ornament**: the dial and its track are the design's whole decoration, and a line under a title would be one more mark on a dial that has enough.

## Motion & Micro-interaction

One quiet arrival: a section, card or slide fades in and lifts 6 px in 360 ms, easing out, the way a dial comes up into the light under a loupe. Nothing moves after that; `--motion-ambient` is `none`. Interface feedback uses the motion tokens: 140 ms for a state change, 360 ms for a surface entering, 200 ms for one leaving. Reduced motion and print show every page at rest.

## Voice & Content Strategy

Guilloché writes like a watchmaker who has had the watch open on the bench: what was found, what was done, what it costs and how it now runs. `VOICE.md` holds the detail:

- **Tone:** patient and exact. Respect for the watch, never reverence.
- **Figures:** a rate is signed and has its unit, +3 s/d; a price is a price, $650.00.
- **Parts:** by their names, mainspring, balance staff, crown tube, and once in plain words for a customer who does not know them.
- **Headlines:** sentence case, short, a fact rather than a promise.
- **Dates:** May 9, 2026; times as 10:30 am.

## Components

- **Buttons:** blued steel `button-primary` with white type, and dial copper `button-secondary` with dial ink; label-lg, md corners, 44 px high. One primary action a page.
- **Link:** blued steel, underlined; pale salmon by night.
- **Card:** the raised paper with `--shadow-2`, lg corners; by night a hairline edge only.
- **Callout:** surface-variant with md corners, for a note such as "Water resistance is tested after every service".
- **Table:** `table-header` in label-md on surface-variant, hairline rows, figures tabular and right-aligned. A timing table gives each of the five positions a row and the daily rate a signed figure.
- **Divider:** the outline hairline between parts of a page.
- **Caption:** body-sm in on-surface-variant, under a photograph of a movement or a chart.
- **Badge:** label-sm in blued steel on surface-variant, sm corners, for a calibre number or a status such as Awaiting parts.
- **Status done:** label-md in blued steel beside Serviced or Collected.
- **Highlight:** label-md in dial ink, for Overdue or Parts on order.
- **Band:** the salmon dial with its lattice, for a cover or a masthead only.
- **Icon:** neutral, drawn with fine strokes at text size.
- **Error text:** the error colour, saying what failed and what to do.

## Do's and Don'ts

- Do keep the dial for covers, title slides, mastheads, social cards and the bench under a sheet; inside a document, paper and ink.
- Do set every figure that stands alone in the Didone, and every column of figures in the text face's tabular figures.
- Do give a timing result its sign and its unit, +3 s/d, and name the five positions it was measured in.
- Do keep the minute track in a cover's corner, clear of the title and the lede.
- Don't put the lattice behind running text inside a document; it belongs to the dial and the bench.
- Don't draw a whole clock face anywhere: a hand and a track are enough.
- Don't use the dial copper for text on the paper; it is for chart bars and a second action with dial ink on it.
- Don't add a second accent, a glow or a gradient on text.
- Don't write "timeless", "heritage", "crafted with passion" or "luxury".

## Decisions

- The ground is warm white paper with a breath of salmon in it: a timing certificate and an invoice are printed and kept with the watch's box and papers (Purpose), so the page is a card that prints clean.
- The band is the salmon dial `#d59c7f`, soft and beige rather than coral, in both schemes as a material: the dial is what a collector's watch is recognised by, and a cover made of it says watch before a word is read (Purpose).
- By night the band is a fumé dial, `#3b2219` darkening to its rim, because a light salmon slab would be the brightest thing on a dark screen, and a fumé dial is the night form of the same object (D-17).
- The calling card is the hobnail lattice in `--gradient-brand`: two repeating lines at 45° and −45°, 2 px every 18 px, the darker set a facet's shadow at 0.2 and the paler set its light at 0.22, over a sheen in the salmon's own range, so no two stops are more than a few degrees of hue apart (D-15). The period is coarse enough that the lattice still reads on a cover shown 400 px wide. It is diagonal only, never a square grid, rays or rings.
- The lattice is tone on tone and only a step off the dial, and the dial ink is deepened to `#1f120c`, so it keeps 6.0:1 on the darkest facet over the darkest part of the sheen; the lines are the dial's surface, not a pattern laid over words (D-51, D-67).
- `--gradient-surface` engraves the same lattice, faint, into the bench under every sheet and slide, so an invoice, which reads only the desk, the rule and the shadows, still carries the dial (Purpose).
- `--pattern` is a quarter of the railway minute track centred on the corner, opaque dial ink by day and pale salmon by night, with 5 px rails, 4 px ticks and 8 by 40 px batons, so it survives the deck's half strength and a thumbnail; it lies in the corner, clear of a cover's words (D-51).
- `--ornament` is `none`: the card is the dial and its track, and a mark under every title would be one more thing on a quiet page (Temperament).
- Blued steel `#3b5984` is the one accent, for links, a figure and one action: it is the colour of the hands and screws on a salmon dial, the pairing every watchmaker knows, a slate steel blue at hue 257 rather than a violet, and it holds 6.1:1 on the paper (D-14). Two other designs in this family are blue, Topstitch's indigo cloth and Concierge's navy, and no free hue in the family clears the catalogue's spacing on this ground, so Guilloché shares the blue: it reads apart from both at a glance by its salmon dial, its lattice and its Didone, and it is the one blue here drawn from a metal rather than a cloth or an ink.
- By night the accent turns to pale salmon `#e4b5a4` on the fumé ground, since a steel blue lightened enough to read on dark would be a lavender with nothing of the watch in it.
- Blued steel, dial copper and dial ink sit at three lightnesses by day, and salmon, lavender and gilt by night, so a chart's first three series stay apart on a greyscale printout (D-19).
- Libre Bodoni over Alegreya Sans: a Didone is the face of a dial's numerals, so a rate or a total set in it at 42 px and 700 reads as the dial reads, and wins by weight on a slide (D-28). Alegreya Sans is small, warm and calligraphic, with a true italic, so a long restoration report reads easily and emphasis is never faked (D-20, D-29).
- Alegreya Sans draws old-style figures by default, so its subset makes lining figures the default and keeps tabular figures on request: a timing certificate is all figures, and a +3 must sit at the height of the capitals beside it (D-28).
- Display at 400 for a cover's title and 700 for a figure: the hairlines of a light Didone at 51 px are the dial's printing; a figure needs the weight to be the focal point of a slide.
- Small corners, 2 to 8 px: a watch case is turned and cut, and a soft round corner would make the page an app (D-38).
- `--shadow-1` to `--shadow-3` come from one light above, in brown-black at low opacity, and by night are hairlines only, because a dark page lifts by lightness (D-17, D-41).
- `--surface-raised` is a sheet a touch lighter than the paper by day and a step lighter than the fumé desk by night, so a card is separated by one edge.
- `--motion-enter` is a 360 ms fade and 6 px lift, once, and `--motion-ambient` is `none`: a page that holds still suits a watchmaker's bench, and nothing a document cannot pause may move (D-42, D-43).
- `--logo`, `--logo-on-primary` and `--logo-dark` give the Breguet hand in blued steel on the paper, a deeper blued steel on the salmon dial, and pale salmon on the night page and the fumé band. The moon sits just past the middle of the blade with a needle beyond it longer than the moon is wide, and a counterweight tail behind the pivot, so it reads as a watch hand and not a magnifier or a key; every stroke holds 2 px at 24 px (D-45).
- Rejected: a black-and-gold dress watch, a black ground with gilt numerals and a thin serif. Expensive at a glance, but it is every luxury page, it prints as a slab of toner, and it says nothing about servicing a watch.
- Rejected: a technical chronograph, a white ground, a grotesque and red second-hand accents with tachymeter scales. Clear for figures, but it belongs to sports watches and their makers, not to the bench where a salmon dial is cleaned and timed.
