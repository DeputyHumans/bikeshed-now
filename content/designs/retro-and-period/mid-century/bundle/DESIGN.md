---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Mid-Century
description: The atomic-age showroom, for a shop that restores mid-century furniture. Every cover is atomic teal with boomerangs and an atom thrown into its corner, a post is walnut veneer, harlequin diamonds of teal and mustard cross the desk under every sheet, and headlines stand tall and condensed over a round, geometric text. For provenance cards, restoration quotes, delivery bookings and invoices.
colors:
  primary: "#5e3a1c"
  on-primary: "#ffffff"
  secondary: "#00696c"
  on-secondary: "#ffffff"
  tertiary: "#a8811a"
  neutral: "#8a7f70"
  surface: "#fbf5e8"
  on-surface: "#2a221c"
  surface-variant: "#f3ead6"
  on-surface-variant: "#5a4e40"
  outline: "#ddd0b5"
  error: "#b0281a"
  band: "#0a7e81"
  on-band: "#ffffff"
  dark:
    primary: "#e8bd4a"
    on-primary: "#0c2321"
    secondary: "#4fc7c2"
    on-secondary: "#0c2321"
    tertiary: "#c98a5c"
    neutral: "#8fa29f"
    surface: "#0c2321"
    on-surface: "#efe7d6"
    surface-variant: "#12302d"
    on-surface-variant: "#bccbc6"
    outline: "#2a4a46"
    error: "#ff9b8a"
    band: "#0f3e3d"
    on-band: "#fff6e3"
typography:
  display-lg:
    fontFamily: Bikeshed Mid-Century Display, Arial, sans-serif
    fontSize: 52px
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: -0.01em
  display-md:
    fontFamily: Bikeshed Mid-Century Display, Arial, sans-serif
    fontSize: 42px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.01em
  display-sm:
    fontFamily: Bikeshed Mid-Century Display, Arial, sans-serif
    fontSize: 33px
    fontWeight: 400
    lineHeight: 1.12
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Mid-Century Display, Arial, sans-serif
    fontSize: 27px
    fontWeight: 400
    lineHeight: 1.18
    letterSpacing: 0em
  headline-md:
    fontFamily: Bikeshed Mid-Century Display, Arial, sans-serif
    fontSize: 21px
    fontWeight: 400
    lineHeight: 1.25
    letterSpacing: 0.005em
  headline-sm:
    fontFamily: Bikeshed Mid-Century Text, Trebuchet MS, sans-serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Mid-Century Text, Trebuchet MS, sans-serif
    fontSize: 21px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Mid-Century Text, Trebuchet MS, sans-serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Mid-Century Text, Trebuchet MS, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Mid-Century Text, Trebuchet MS, sans-serif
    fontSize: 21px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Mid-Century Text, Trebuchet MS, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0.005em
  body-sm:
    fontFamily: Bikeshed Mid-Century Text, Trebuchet MS, sans-serif
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0.01em
  label-lg:
    fontFamily: Bikeshed Mid-Century Text, Trebuchet MS, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.04em
  label-md:
    fontFamily: Bikeshed Mid-Century Text, Trebuchet MS, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.05em
  label-sm:
    fontFamily: Bikeshed Mid-Century Text, Trebuchet MS, sans-serif
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.08em
  code-md:
    fontFamily: ui-monospace, monospace
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  code-sm:
    fontFamily: ui-monospace, monospace
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
rounded:
  sm: 4px
  md: 8px
  lg: 16px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 32px
  xl: 48px
motion:
  state-change:
    duration: 120ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 300ms
    timingFunction: cubic-bezier(0.2, 0.8, 0.2, 1)
  surface-exit:
    duration: 180ms
    timingFunction: cubic-bezier(0.4, 0, 1, 1)
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.full}"
    padding: 16px
    height: 44px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.full}"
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
    textColor: "{colors.secondary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: 4px
  status-done:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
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

**Purpose.** For the people buying a restored piece from a shop that brings mid-century furniture back to life, and who keep its papers with it: the provenance card that says where the piece was made and what was done to it, the restoration quote, the delivery booking and the invoice, read at home with the piece already in the room or on a phone on the shop floor. A buyer gets the lift of a 1950s showroom from them, teal walls and a boomerang tabletop, alongside exactly what the shop restored and what it costs.

**Temperament.** Density 2, tempo 2, motion 1. A provenance card holds a story and a list of work done; headlines stand tall without shouting, and a card swings once into place.

**Stance.** Bold: covers, title slides and mastheads are atomic teal from edge to edge, by day and by night; inside a page colour returns as walnut for links and figures and teal for a second action, on a warm cream.

**Calling card.** The atomic-age laminate. Every cover is atomic teal with boomerangs in cream and a pale butter yellow and one atom thrown into its top-right corner, as on a 1950s tabletop, carried by `--pattern`; and under every sheet the desk carries harlequin diamonds, two translucent bands of teal and mustard crossing at 60 degrees, as on the period's upholstery, carried by `--gradient-surface`, so the invoice arrives in the same room.

Mid-Century is the shop's design, not a costume. The furniture it sells was made to look forward, and its papers do the same: bright teal, confident condensed headlines and a little play in the corner, then plain facts about timber, finish, dimensions and money.

Two faces share the work. Bikeshed Mid-Century Display, a renamed subset of Fjalla One, sets the headlines: tall, condensed and heavy, like the lettering on a showroom's sign. Bikeshed Mid-Century Text, a renamed subset of Josefin Sans, sets everything read: a round, geometric sans of the same period, with a true italic and bold, set a size up because its lower case is small.

The sample logo is a long, low sideboard on four splayed, tapered legs, its two sliding doors in teal and mustard in a walnut case. It carries no letters, so it never contradicts the name on a provenance card; a shop replaces it with its own.

## Colors

The palette is the showroom's: atomic teal on the walls, walnut in the furniture, and cream and mustard in the laminate.

- **Band, atomic teal `#0a7e81`, and on-band white:** every cover, title slide and masthead, at 4.9:1 on the band and 4.56:1 on the cover gradient's lightest stop, `#0e8386`. By night a deep teal `#0f3e3d` with warm white words, so a cover does not glare at night.
- **Primary, walnut `#5e3a1c`:** links, the main button, a figure, the first series of a chart: the wood of the pieces the shop restores, at 9.2:1 on the cream. By night mustard `#e8bd4a`, the light of a brass lamp.
- **On-primary, white:** words on a walnut button. By night the deep teal `#0c2321`.
- **Secondary, deep teal `#00696c`:** a second button, "Delivered" and "Paid" marks, the second series of a chart. By night `#4fc7c2`.
- **Tertiary, mustard `#a8811a`:** the third series of a chart only, at 3.3:1. By night a coral-brown `#c98a5c`.
- **Neutral `#8a7f70`:** list markers, chart axes and icons.
- **Surface `#fbf5e8` and on-surface `#2a221c`:** a warm cream and a walnut-black ink. By night `#0c2321` and `#efe7d6`.
- **Surface-variant `#f3ead6` and on-surface-variant `#5a4e40`:** table headers, callouts and the desk under the diamonds; dimensions, dates and small print. By night `#12302d` and `#bccbc6`.
- **Outline `#ddd0b5`:** rules between lines of work and round a field. By night `#2a4a46`.
- **Error `#b0281a`:** a date that cannot be kept or a part that cannot be found, always with the words. By night `#ff9b8a`.

For charts, use walnut, teal and mustard in that order, then the neutral. By day they sit at three lightnesses, walnut darkest, teal between and mustard lightest, and by night coral lowest, teal between and mustard highest, so bars side by side stay apart without colour vision and on a greyscale printout. A quantity is a ramp of teal from the outline to the secondary.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 14.4:1 | 13.4:1 |
| on-surface-variant on surface | 7.4:1 | 9.8:1 |
| primary on surface (links) | 9.2:1 | 9.2:1 |
| on-primary on primary | 10.0:1 | 9.2:1 |
| on-band on band | 4.9:1 | 11.0:1 |
| on-secondary on secondary | 6.5:1 | 8.0:1 |
| error on surface | 6.1:1 | 8.1:1 |

## Typography

Scale ratio 1.25, from a body size of 17 px: 14, 17, 21, 27, 33, 42 and 52 px. A major third gives a showroom's headline its height and a list of work its calm. The body is set at 17 px, because Josefin Sans's lower case is small for its size.

- **Display, 52, 42 and 33 px:** a cover's title, a price, a year of make. Fjalla One, condensed and heavy as drawn and scaled to 90% of the size asked for, because its ascenders and descenders span 1.11 em and the lines of a two-line slide title would touch; leading 1.08 to 1.12, tracked in by 0.01 em; a figure in it is plainly the focal point of a slide.
- **Headline, 27 and 21 px in Fjalla One, 17 px in Josefin Sans at 700:** a slide's or a section's heading, sentence case.
- **Title, 21, 17 and 14 px:** Josefin Sans at 700, for a piece's name, a table's caption.
- **Body, 21, 17 and 15 px:** Josefin Sans at 400, tracked out by 0.005 to 0.01 em because its round letters close up at small sizes. 17 px at 1.6 is the reading size; 21 px for a slide's body; 15 px for notes and dense tables.
- **Label, 14, 13 and 12 px:** Josefin Sans at 600, tracked 0.04 to 0.08 em: field names on a provenance card, "Maker", "Year", "Timber".
- **Code, 14 and 13 px:** the reader's own monospace, for a stock number.

Fjalla One draws its hyphen as long as a dash beside its narrow letters, so its subset leaves the hyphen out and an id such as INV-2026-013 in a heading takes a plain hyphen from the fallback face. Fjalla One's figures are lining; a lone figure stays proportional. Josefin Sans draws no tabular figures, so amounts in a table are right-aligned, where every total ends in its cents under the one above. In print, body is 11 pt and the smallest label 8 pt.

## Layout

A 12-column grid, 1120 px wide with 24 px gutters; prose keeps to about 64 characters a line. A provenance card opens with the piece's name, maker and year, then a photograph, then the work done, line by line. A sheet for paper is US Letter with 0.75 in margins, set in one pair of size properties beside its `@page` rule.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 48 px. Fields sit sm apart, lines of work md apart, sections lg apart. On a phone at 320 px, margins fall to md and the display sizes step down one level.

## Elevation & Depth

By day, depth is a soft shadow from one light above, in the walnut ink: a contact shade under a card and a longer, fainter fall below it. By night nothing casts a shadow; a panel is lifted a step in lightness, with a hairline of cream at its edge.

The **desk** behind an invoice or a deck is the surface-variant crossed by harlequin diamonds: a translucent band of teal running up at 60 degrees and one of mustard running down at 60 degrees, each 24 px wide on a 128 px period, so the cream diamonds between them lead and the crossings make the harlequin of the period's upholstery. By night the same bands, fainter, on the dark. Print drops the shadows and the desk.

## Shapes

Soft corners, like a moulded plywood seat: sm 4 px for code and tags, md 8 px for callouts and fields, lg 16 px for cards and slides, and full for buttons and badges, round as a drawer pull. Rules are 1 px hairlines in the outline colour.

The **pattern** is the laminate: seven boomerangs in cream and a pale butter yellow and one atom in cream, at a slant in the top-right corner of a 1600 px tile, thickest above where a cover's figure card begins, and nothing under words. There are no starbursts. There is no **ornament**: a boomerang under every title would be one more underline.

## Motion & Micro-interaction

Motion is one swing. A card, section or slide comes up 6 px from a degree and a half askew to rest in 300 ms, as a sign on a showroom wall settles. Nothing loops (`--motion-ambient` is `none`).

Interface feedback uses the motion tokens: state changes in 120 ms, a surface entering in 300 ms, one leaving in 180 ms. Print shows the page at rest, and a reader who asks for reduced motion sees none.

## Voice & Content Strategy

Mid-Century writes like a restorer who knows every piece in the shop: warm about the design, exact about timber, finish, dimensions and price. `VOICE.md` holds the detail:

- **Facts first:** maker, year, timber, dimensions, what was done.
- **Dimensions:** inches, width by depth by height: 72 by 18 by 31 inches.
- **Work done:** a verb and a material: stripped, filled with matched walnut, finished in oil.
- **Enthusiasm:** for the piece, in one sentence, never in superlatives.

## Components

- **Buttons:** walnut `button-primary` and teal `button-secondary`, label-lg, full corners, 44 px high. One primary action a page: "Book a delivery date".
- **Link:** walnut, underlined. Mustard by night.
- **Card:** the cream with `--shadow-2` and lg corners, for one piece or one line of work.
- **Callout:** surface-variant with md corners, for care instructions or a delivery note.
- **Table:** `table-header` in label-md on surface-variant, hairline rows, amounts right-aligned: a quote, an invoice, a list of work.
- **Divider:** the outline hairline between lines of work.
- **Caption:** body-sm in on-surface-variant, under a photograph: before or after, and what changed.
- **Badge:** label-sm in teal on surface-variant, full corners, for "Original finish" or "Restored".
- **Status done:** label-md in teal, beside "Delivered" or "Paid".
- **Highlight:** label-md in white on the cover's teal, for "New in".
- **Icon:** neutral, line-drawn, at text size.
- **Error text:** red with what went wrong and what happens next.
- **Code:** the reader's monospace on surface-variant.

## Do's and Don'ts

- Do keep the teal and the boomerangs for covers, title slides, mastheads and posts, and the diamonds for the desk.
- Do give every piece its maker, year, timber and dimensions.
- Do say what was done to a piece, and what was left as it was.
- Do keep Fjalla One for headlines and figures.
- Don't add starbursts, rays or a sunburst clock; the boomerang and the atom are enough.
- Don't put a boomerang under a heading or behind a paragraph.
- Don't set body text in Fjalla One; it is too narrow and dark to read at length.
- Don't call a piece iconic, timeless or a design classic; say what it is.

## Decisions

- Atomic teal `#0a7e81` as the band: the colour of a 1950s showroom wall, brighter than the deep teals of other designs, so a buyer knows the era of the piece from the cover before reading its name (Purpose).
- By night the band deepens to `#0f3e3d` with warm white words, because a mid-teal slab would glare on a phone in the evening (D-17); the boomerangs carry the cover by night.
- The calling card is the period's laminate and upholstery: boomerangs and an atom in `--pattern` on every cover, and harlequin diamonds in `--gradient-surface` under every sheet, because a quote and an invoice read the desk and not the pattern, and a card that stopped at the cover would miss the bill.
- The boomerangs are drawn as the laminate drew them, a sharp elbow and two arms tapering to points, one longer than the other, in opaque cream and a pale butter yellow so they hold on teal at a slide's half strength. They sit in the cover's top-right corner, thickest above the figure card and never under words (D-51); there are no starbursts, which belong to a sale sign, not a showroom.
- The diamonds are two separate translucent bands crossing at 60 and -60 degrees, teal one way and mustard the other, the period's harlequin rather than a check or a fine engraving.
- Walnut `#5e3a1c` is the one accent, for links, the main button, a figure and the first series of a chart: the wood of the pieces themselves, at 9.2:1 on the cream. Mustard stays a supporting colour by day and becomes the accent by night, the light of a brass lamp.
- Walnut `#5e3a1c`, teal `#00696c` and mustard `#a8811a` sit at three lightnesses by day, and `#c98a5c`, `#4fc7c2` and `#e8bd4a` by night, so a chart of the year's sales reads without colour vision and on a greyscale printout (D-19).
- Fjalla One for headlines: tall, condensed and heavy like a showroom's sign, and narrow enough that a slide's title fits. Josefin Sans for text: a round geometric sans of the period, with a true italic and bold so emphasis is never faked (D-20, D-29), set at 17 px and tracked out slightly because its lower case is small.
- The reader's own monospace stands in for code: a shop's papers hold a stock number at most (D-20).
- `--shadow-1` to `--shadow-3` are soft shadows from one light by day and hairlines by night, never coloured (D-41).
- `--gradient-accent` is walnut veneer, so a post in a feed has its own ground, with the boomerangs on it and white words at 9:1.
- `--ornament` is `none`: the card lives in the cover's corner and on the desk.
- `--logo`, `--logo-on-primary` and `--logo-dark` give the sideboard in walnut with teal and mustard doors on paper, and in cream with teal and mustard doors on the cover and by night. A sideboard on splayed legs is the piece such a shop sells most (D-45).
- `--motion-enter` is one 300 ms swing (motion 1), ending at rest; `--motion-ambient` is `none` (D-43, D-44).
- Waives D-15: `--gradient-surface` lays a band of teal and a band of mustard across each other at 60 degrees. They are two separate translucent bands, each a single colour, and the harlequin is where they cross; no stop blends one hue into the other.
- Waives D-28: Josefin Sans draws no tabular figures. Amounts on a quote or an invoice are right-aligned and always carry their cents, so each total's last digits sit under the ones above; a lone figure in Fjalla One is lining and proportional. Fjalla One's zero is close to its capital O, a narrow rounded oblong like it; it sets figures, years and prices, where a zero sits among other figures and reads as one, and an id in a heading, such as the invoice's INV-2026-013, sets its zeros among figures and never beside a capital O.
- Rejected: a brown-and-orange 1970s room, shag tones and rounded display type. That is the next decade, and its browns would bury the walnut of the pieces themselves.
- Rejected: a cream catalogue page with a single thin teal rule and a serif. Tasteful, but it loses the optimism the furniture was made with, and a buyer could not tell it from a gallery's price list.
