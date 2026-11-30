---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Apiary
description: A working apiary's papers. Covers are clover honey with a broken piece of honeycomb hanging in their top right, some cells capped in wax and some poured full, sheets lie on a pale honey desk, and titles are set in a heavy old seed-catalogue serif over a plain reading face. For a beekeeper's honey price card, hive inspection reports, pollination rental invoices and harvest newsletter.
colors:
  primary: "#3e1603"
  on-primary: "#ffffff"
  secondary: "#b57806"
  on-secondary: "#1d1305"
  tertiary: "#4e6b2c"
  neutral: "#7a7462"
  surface: "#f8f6e9"
  on-surface: "#23221c"
  surface-variant: "#efebd8"
  on-surface-variant: "#57523f"
  outline: "#dbd3b6"
  error: "#a12a17"
  band: "#e2b40a"
  on-band: "#2a1606"
  dark:
    primary: "#c9a020"
    on-primary: "#18130b"
    secondary: "#e0a13a"
    on-secondary: "#18130b"
    tertiary: "#a9c27a"
    neutral: "#8a836f"
    surface: "#18130b"
    on-surface: "#f1ebdc"
    surface-variant: "#231c12"
    on-surface-variant: "#c5baa3"
    outline: "#3b3326"
    error: "#ff9a85"
    band: "#2e1b0b"
    on-band: "#f6e7b8"
typography:
  display-lg:
    fontFamily: Bikeshed Apiary Display, Georgia, serif
    fontSize: 51px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.02em
  display-md:
    fontFamily: Bikeshed Apiary Display, Georgia, serif
    fontSize: 42px
    fontWeight: 400
    lineHeight: 1.12
    letterSpacing: -0.04em
  display-sm:
    fontFamily: Bikeshed Apiary Display, Georgia, serif
    fontSize: 35px
    fontWeight: 400
    lineHeight: 1.14
    letterSpacing: -0.04em
  headline-lg:
    fontFamily: Bikeshed Apiary Text, Georgia, serif
    fontSize: 29px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.005em
  headline-md:
    fontFamily: Bikeshed Apiary Text, Georgia, serif
    fontSize: 24px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: 0em
  headline-sm:
    fontFamily: Bikeshed Apiary Text, Georgia, serif
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Apiary Text, Georgia, serif
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Apiary Text, Georgia, serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Apiary Text, Georgia, serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Apiary Text, Georgia, serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Apiary Text, Georgia, serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Apiary Text, Georgia, serif
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Apiary Text, Georgia, serif
    fontSize: 15px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.01em
  label-md:
    fontFamily: Bikeshed Apiary Text, Georgia, serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.01em
  label-sm:
    fontFamily: Bikeshed Apiary Text, Georgia, serif
    fontSize: 12px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.05em
rounded:
  sm: 3px
  md: 6px
  lg: 12px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 32px
  xl: 48px
motion:
  state-change:
    duration: 140ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 380ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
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
  price-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.display-sm}"
    rounded: "{rounded.sm}"
    padding: 16px
  inspection-report:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body-md}"
    rounded: "{rounded.sm}"
    padding: 16px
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
    rounded: "{rounded.full}"
    padding: 4px
  icon:
    textColor: "{colors.neutral}"
  error-text:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
    typography: "{typography.body-md}"
---

## Overview

**Purpose.** For the people a working apiary deals with: the honey buyers who come to its farm gate, and the orchards and growers who rent its hives for pollination. They read the honey price card at the gate, the inspection report left in a grower's box after each visit, the hive-rental invoice for a bloom and the harvest newsletter. Its covers should carry the weight of a full frame drawn up out of the hive, every cell capped; inside, hive counts, bloom dates and prices are as plain as a grower checking a contract needs them.

**Temperament.** Density 2, tempo 1, motion 1. An inspection report holds a dozen hives without crowding, sizes step gently, and a sheet settles once as it arrives.

**Stance.** Marked: covers, title slides and mastheads are clover honey with a piece of comb in their top right, and the desk under every sheet is pale honey; inside a document the honey stays in those two places and in a chart's bars, and the text is ink, with links told by their underline and figures by Bevan's weight.

**Calling card.** Honeycomb, carried by --pattern: a broken piece of comb hanging from the top right of every cover, title slide and post, its walls drawn in propolis brown, its top cells capped in pale wax and others poured full of darker honey, a few left empty, with the clover honey of the cover showing through. By night the same comb is lit from behind, bright wax and amber on a dark band.

Apiary is a working beekeeper's paperwork: the hives, where they stand, what was found in them and what they earned. The cover is the gold of clover honey, the page the pale cream of beeswax and the ink a dark olive black; the comb is drawn the way a hive record would sketch it, firm brown walls and flat fills, never a glow, and never a full sheet of hexagons that would read as wire netting. Colour lives in the honey: the cover, the comb, the desk and a chart's bars. The accent, propolis, the resin bees seal their hive with, is a brown so dark it sits with the ink, so a link is known by its underline and a figure by the heavy face it is set in.

Two faces share the work. Bikeshed Apiary Display, a renamed subset of Bevan, sets a cover's title, the figures and a slide's statement: a heavy, old seed-catalogue serif with bracketed slabs, the type a hive-stand notice or a seed packet was set in. Bikeshed Apiary Text, a renamed subset of Gelasio, sets everything read and every heading below the title: a sturdy, warm serif with a true italic, a bold and tabular figures for a rental's hive counts and dates.

The sample logo is a straw skep, the old domed hive coiled from rope of straw, standing on its board with a dark arched entrance at its foot. It carries no letters and no hexagon, so it never contradicts the name an apiary gives itself and never repeats the comb; an apiary replaces it with its own mark.

## Colors

The palette is a hive opened in the sun: clover honey for the covers, beeswax for the page, propolis for the rare dark accent, a heather honey for the second voice and clover leaf for the third. By night the hive is lit by one lamp: the cover turns to the dark of the brood box, the comb glows on it, and the colours lift to their own light forms.

- **Primary, propolis `#3e1603`:** links, the main action, a figure and the first series of a chart. It is nearly as dark as the ink, so links carry an underline and figures are set in Bevan, whose weight makes them the focal point. By night a honey held to the lamp, `#c9a020`, which does stand out.
- **On-primary, white:** text on primary. By night the dark ground `#18130b`.
- **Band, clover honey `#e2b40a`, and on-band `#2a1606`:** the ground of every cover, title slide and masthead by day, with dark brown words at 8.9:1. By night the band is the dark of a hive, `#2e1b0b`, with pale wax words `#f6e7b8` at 13.3:1, and the comb on it is lit.
- **Secondary, heather honey `#b57806`:** a second action with dark words, a chart's second series, a honey's name on a price card. By night `#e0a13a`.
- **Tertiary, clover leaf `#4e6b2c`:** a chart's third series and nothing else, never text. By night `#a9c27a`.
- **Neutral `#7a7462`:** list markers, chart axes and icons.
- **Surface `#f8f6e9` and on-surface `#23221c`:** beeswax cream and an olive black ink. By night `#18130b` and `#f1ebdc`, kept short of white.
- **Surface-variant `#efebd8` and on-surface-variant `#57523f`:** table heads, callouts, notes and captions. By night `#231c12` and `#c5baa3`.
- **Outline `#dbd3b6`:** rules and the edge of a field. By night `#3b3326`.
- **Error `#a12a17`:** errors, always with the word. By night `#ff9a85`.

For charts, use the propolis, the heather honey and the clover leaf, then the neutral: by day they sit at lightnesses of 0.26, 0.62 and 0.49, so three bars side by side stay apart in grey as well as in colour, each at 3:1 or more on the page; by night 0.72, 0.75 and 0.78 at three far-apart hues. A quantity is a ramp of honey from the outline to the heather honey.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 14.7:1 | 15.5:1 |
| on-surface-variant on surface | 7.2:1 | 9.6:1 |
| primary on surface (links) | 14.6:1 | 7.5:1 |
| primary on surface-variant | 13.3:1 | 6.8:1 |
| on-primary on primary | 15.9:1 | 7.5:1 |
| on-band on band | 8.9:1 | 13.3:1 |
| on-secondary on secondary | 4.9:1 | 8.2:1 |
| error on surface | 6.8:1 | 9.0:1 |

The comb hangs in a cover's top right corner and stops above where a cover's words and its figure card begin, so dark brown words only ever sit on plain clover honey; the design page's phone card paints the band alone, with no comb.

## Typography

Scale ratio 1.2, from a body size of 17 px: 14, 17, 20, 24, 29, 35, 42 and 51 px. A minor third keeps the steps gentle, as a hive record's are; the deck sets its own sizes on top of it. The largest size stops at 51 px because Bevan is broad and heavy: an apiary's name still fits a phone's line whole.

- **Display, 51, 42 and 35 px:** a price card's honey, a figure, a cover. Bevan's one weight is heavy enough that a figure is the focal point of a slide without a colour of its own. It is tracked in by 0.02 em at its largest and 0.04 em at 42 and 35 px, because its letters are broad for their zero, and a slide's statement and quote would otherwise take a line more than a narrower face's.
- **Headline, 29, 24 and 20 px in the text face at 700:** a slide's heading, a section of the newsletter, a hive's number, an invoice's number. Gelasio's bold keeps a deck's many headings to the width of a reading face, and leaves Bevan for the one title.
- **Title, 20, 17 and 14 px at 700:** an orchard, a column's head, a grower's name.
- **Body, 19, 17 and 15 px at 400:** 17 px at 1.6 for reading; 19 px for a slide and the lede; 15 px for notes and dense tables.
- **Label, 15, 14 and 12 px at 700:** buttons, table heads, a hive number. The smallest is tracked 0.05 em because it is sometimes set in capitals.

In print, body is 11 pt and the smallest label 8 pt. Bevan's figures are lining and its zero is a narrow oval, narrower than its O, so a lone figure such as $1,140.00 never reads with an O in it. Gelasio's own figures are old-style; its subset is built with lining figures as the default (the old-style ones stay available for running text that asks for them), so a hive number, a telephone number and a price sit on their baseline, and its tabular figures line up a rental's hive counts and totals.

## Layout

A 12-column grid, 1120 px wide with 24 px gutters; prose keeps to about 64 characters (eight columns). An inspection report is one hive to a row: hive, queen seen, brood frames, stores, temper and what was done. A price card is a table: honey, flower, jar size and price. A hive-rental invoice names the orchard, the bloom, the hives and the dates they stand there. A deck is 16:9 with one idea a slide. A printed sheet is US Letter with 0.75 in margins, set in one pair of size properties beside its `@page` rule.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 48 px. A hive's number sits xs above its row; rows are separated by md; sections by xl. On a phone at 320 px margins fall to md, tables scroll within their own box, and display sizes step down one level.

## Elevation & Depth

By day a sheet is a hive record on a sunlit bench: a low, warm shadow from one light above, tinted by the propolis brown. By night it is lifted by lightness and edged by a hairline. Print drops every shadow and the desk; covers print as drawn.

The **desk** behind every sheet and slide is pale honey, carried by `--gradient-surface`: a step lighter than the cover's clover honey, so an invoice lies on honey and the cover's gold reaches every document. By night it is dark honey, `#3b2a12`, a clear step lighter than the night sheet laid on it, so an invoice read late still lies on honey.

## Shapes

Soft corners, as a hive's worn edges are: sm 3 px for badges and code, md 6 px for buttons and callouts, lg 12 px for cards and slides. Rules are 1 px of the outline colour.

The **pattern** is the comb, a file of its own (`graphics/comb.svg`, and `graphics/comb-dark.svg` by night) drawn in a 1600 by 1000 tile: pointed-top cells 44 px from centre to corner, walls 8 px of propolis brown, fills flat, in two rows hanging from the tile's top edge at x 1235 and beyond and stopping by y 110, so it hangs clear of a cover's figure card. There is no **ornament**: the comb is the card, and a cover carries no device under its title.

## Motion & Micro-interaction

A sheet, card or slide settles once with `--motion-enter`: from 8 px below and transparent to its place in 380 ms, as a frame is set back down in its box. Nothing loops, drifts or moves after that (`--motion-ambient` is `none`); bees in a document would be a distraction, and a document has no way to stop them.

Interface feedback uses the motion tokens: state changes in 140 ms, a surface entering in 380 ms, one leaving in 200 ms. Print shows the page at rest, and a reader who asks for reduced motion sees no entrance at all.

## Voice & Content Strategy

Apiary writes like a beekeeper filling in a hive record: plain, exact about hives, blooms, weights and dates, and calm. `VOICE.md` holds the detail:

- **Tone:** steady and particular. The hive, the orchard and the date come first.
- **Measures:** hives by number, honey in grams and kilograms, a rental by its bloom and its dates.
- **Headings:** sentence case, the thing first: "Hives for the apple bloom".
- **Money:** dollars and cents per hive and per jar, with what each covers.
- **Claims:** none about health or healing, and none about crop yields a grower would see; a rental promises hives, visits and dates.

## Components

- **Buttons:** propolis `button-primary` and honey `button-secondary` with dark words, label-lg, md corners, 44 px high. One primary action a sheet: book hives for a bloom, pay a rental.
- **Link:** propolis, underlined, in the body size.
- **Card:** the beeswax surface with `--shadow-2`, lg corners; at most three on a slide.
- **Inspection report:** one hive to a row in body-md, the hive number in title-md, sm corners and a 1 px rule, as a page from the hive record.
- **Price card:** a honey's name in display-sm with its flower, jar size and price below, sm corners and a 1 px rule, as a card propped by the farm gate.
- **Callout:** surface-variant with md corners, for a swarm notice or a change to a move-in date.
- **Table:** `table-header` in label-md on surface-variant, 1 px rows, hive counts and prices right-aligned in tabular figures.
- **Divider:** the outline rule between hives or orchards.
- **Caption:** body-sm in on-surface-variant, for where the hives stood and when.
- **Badge:** label-sm in propolis on surface-variant, full corners, for Booked or Sold out.
- **Icon:** neutral, line-drawn, at text size.
- **Error text:** the error colour with what went wrong and what to do.

## Do's and Don'ts

- Do keep the comb to a cover's top right corner, as a broken piece, never a full sheet of cells and never under a word.
- Do draw comb cells as hexagons with firm walls and flat fills; never circles, and never a gradient glow.
- Do give every rental its orchard, bloom, hive count and dates, and every honey its flower, harvest dates, jar weight and price.
- Do check an inspection report in both schemes and in print: it is left in a grower's box as often as it is read on a phone.
- Don't draw bees, drips or hexagons anywhere but the comb and the mark: one piece of comb is the card.
- Don't make a claim about health, healing, purity or a crop's yield.
- Don't use propolis for more than links, one action and a figure on a page, and never rely on its colour alone: a link keeps its underline.
- Don't animate anything that is not arriving, and never loop.
- Don't set running text or the headings of a deck in Bevan.

## Decisions

- Clover honey `#e2b40a` as the band, with dark brown words, because an apiary's own colour is its honey (Purpose); a light gold needs dark words, which it gets at 8.9:1.
- The Purpose is the apiary's own trade, hives and what comes out of them: honey buyers at the gate, and orchards renting hives for a bloom, served by inspection reports and a rental invoice, because those are the papers only an apiary writes; shop shelves and stockists' orders are any food maker's.
- By night the band turns to the dark of a hive, `#2e1b0b`, with pale wax words, so a newsletter read late is not a slab of gold, and its comb is drawn lit from behind, bright wax walls, amber honey and pale caps, a step lighter than by day, so at the half strength a slide lays a pattern at it is still comb and never a muddy grid (Purpose, D-17).
- The calling card is the comb, in `--pattern`: a broken piece hanging from the top right, walls 8 px of opaque propolis brown and fills flat, so it holds at the half strength the deck lays a pattern at. Cells are hexagons, the comb's own shape; a few capped, a few full, a few empty, as a frame drawn up out of a hive looks.
- The comb is two rows deep and stops by y 110 of its tile everywhere, so it hangs clear of a cover's figure card and beside the logo on a phone, and never under a title, a lede or a byline (D-51).
- On the invoice the card is the desk: a pale honey under the sheet. The comb's hexagons cannot be drawn by the gradients a desk is made of, so the desk carries the comb's honey instead, and the skep heads the letterhead.
- Bevan for the display: a heavy old seed-catalogue serif, with lining figures and a narrow zero, so a figure is the focal point of a slide by weight (D-32). It has lower case, so a statement stays in sentence case. It is broad, so it is tracked in by up to 0.04 em, and every heading below the title is set in Gelasio's bold, so a deck's titles, statements and quotes take no more lines than other designs'.
- Gelasio for the text: a sturdy, warm serif with a true italic, a bold and tabular figures, so a rental's columns line up and emphasis is never faked (D-20, D-28). Its figures are old-style upstream; the subset makes lining figures the default, so a hive number sits on its baseline.
- Propolis `#3e1603` as the accent: the resin that seals a hive. Every brown or amber that shows as a colour on a cream page sits within reach of another design's, so the accent is this near-black brown, links are told by their underline (D-70), figures by Bevan's weight, and the honey of the band, the desk and a chart's bars carries the colour. The heather honey and the clover leaf are a chart's second and third colours, at three lightnesses (D-14, D-19).
- `--gradient-brand` and `--gradient-accent` are the flat band, so nothing but the comb sits on a cover; `--gradient-surface` is the pale honey desk.
- `--shadow-1` to `--shadow-3` come from one light, warm and low by day; by night a card is lifted by lightness with a hairline edge (D-17, D-41).
- `--surface-raised` is the beeswax cream by day and the raised night surface by night; `--glow` is `none`: honey is drawn flat, never glowing (D-16).
- `--ornament` is `none`: the comb is the card, and a second device would compete with it.
- `--logo`, `--logo-dark` and `--logo-on-primary` give the skep: honey straw edged in propolis on the page, pale wax straw on the honey band, and honey straw with dark seams on the night page and the night band. A skep is a beekeeper's own object and not a hexagon, so the mark and the pattern stay two things from one world (D-45).
- `--motion-enter` is one settle of 380 ms (motion 1); `--motion-ambient` is `none` (D-43).
- Rejected: a white page with a striped black-and-yellow border and a cartoon bee. Instantly about bees, but the stripes read as a warning sign and the bee as a toy, not as a working apiary.
- Rejected: a dark wood ground with gold foil type. Rich, but it belongs to a gift shop's honey, not a beekeeper's records, and a dark ground prints as a slab of toner.
