---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Velvet Rope
description: A supper club after dark. Burgundy velvet covers lit from below as if by candles, engraved capitals for names, covers and figures, champagne card for the pages, and every card and slide set in a velvet mount with a gold fillet. For menus, invitations, private-dining proposals and the bill.
colors:
  primary: "#560929"
  on-primary: "#f3e4cf"
  secondary: "#6a4c23"
  on-secondary: "#f3e4cf"
  tertiary: "#ad606a"
  neutral: "#80706e"
  surface: "#f3e4cf"
  on-surface: "#271c1c"
  surface-variant: "#ead9c2"
  on-surface-variant: "#5f4645"
  outline: "#95753c"
  error: "#9d3106"
  band: "#48071c"
  on-band: "#f3e4cf"
  dark:
    primary: "#dbb879"
    on-primary: "#240a0f"
    secondary: "#dba8ab"
    on-secondary: "#240a0f"
    tertiary: "#c37b83"
    neutral: "#806c69"
    surface: "#240a0f"
    on-surface: "#f3e5d6"
    surface-variant: "#311319"
    on-surface-variant: "#cbb6a9"
    outline: "#8d6f3a"
    error: "#f3947c"
    band: "#510c22"
    on-band: "#f3e5d6"
typography:
  display-lg:
    fontFamily: Bikeshed Velvet Rope Display, Georgia, serif
    fontSize: 55px
    fontWeight: 500
    lineHeight: 1.1
    letterSpacing: -0.01em
  display-md:
    fontFamily: Bikeshed Velvet Rope Text, Arial, sans-serif
    fontSize: 44px
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: -0.015em
  display-sm:
    fontFamily: Bikeshed Velvet Rope Display, Georgia, serif
    fontSize: 35px
    fontWeight: 500
    lineHeight: 1.15
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Velvet Rope Text, Arial, sans-serif
    fontSize: 28px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: -0.005em
  headline-md:
    fontFamily: Bikeshed Velvet Rope Text, Arial, sans-serif
    fontSize: 22.5px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0em
  headline-sm:
    fontFamily: Bikeshed Velvet Rope Text, Arial, sans-serif
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.005em
  title-lg:
    fontFamily: Bikeshed Velvet Rope Text, Arial, sans-serif
    fontSize: 22.5px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Velvet Rope Text, Arial, sans-serif
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Velvet Rope Text, Arial, sans-serif
    fontSize: 14.5px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0.02em
  body-lg:
    fontFamily: Bikeshed Velvet Rope Text, Arial, sans-serif
    fontSize: 21px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Velvet Rope Text, Arial, sans-serif
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0.005em
  body-sm:
    fontFamily: Bikeshed Velvet Rope Text, Arial, sans-serif
    fontSize: 15.5px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0.01em
  label-lg:
    fontFamily: Bikeshed Velvet Rope Text, Arial, sans-serif
    fontSize: 14.5px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.06em
  label-md:
    fontFamily: Bikeshed Velvet Rope Text, Arial, sans-serif
    fontSize: 13.5px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.08em
  label-sm:
    fontFamily: Bikeshed Velvet Rope Text, Arial, sans-serif
    fontSize: 12.5px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.1em
rounded:
  sm: 0px
  md: 2px
  lg: 4px
  full: 999px
spacing:
  xs: 6px
  sm: 12px
  md: 20px
  lg: 40px
  xl: 72px
motion:
  state-change:
    duration: 160ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 420ms
    timingFunction: cubic-bezier(0.22, 0.61, 0.36, 1)
  surface-exit:
    duration: 240ms
    timingFunction: cubic-bezier(0.4, 0, 1, 1)
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 20px
    height: 46px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 20px
    height: 46px
  link:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.body-md}"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.lg}"
    padding: 40px
  callout:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 20px
  table-header:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.label-md}"
    padding: 12px
  divider:
    backgroundColor: "{colors.outline}"
    height: 1px
  caption:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.body-sm}"
  badge:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.primary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.sm}"
    padding: 6px
  status-done:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
    typography: "{typography.label-md}"
  icon:
    textColor: "{colors.neutral}"
  error-text:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
    typography: "{typography.body-md}"
---

## Overview

**Purpose.** For the guests and members of a supper club reading its menu, an invitation, a private-dining proposal or the bill, mostly on a phone in a dim room and sometimes on a printed card at the table. Velvet, candlelight and a line of gold greet the reader, like the curtain drawn back at the door.

**Temperament.** Density 1, tempo 2, motion 1. A page holds a menu's courses or one proposal and no more; the eye is moved firmly, from engraved capitals down to small print; and the only motion is a slow arrival, like a curtain.

**Stance.** Bold: colour carries whole sections. Covers, title slides and the whole dark scheme are burgundy velvet lit from below; by day the pages are a candle-warm champagne card with burgundy ink and gold lines.

**Calling card.** The velvet mount, carried by `--shadow-2` and `--shadow-1` with `--rule-weight`: every card, slide, menu and sheet sits in a band of burgundy velvet, 6 px wide, with a single gold fillet inside it, the way a menu is mounted in the club's velvet folder; on a velvet cover the band melts into the velvet and only the gold line shows, a frame round the cover.

Velvet Rope is the card a supper club leaves on the table: champagne stock, burgundy ink, the club's name in engraved capitals, set into a folder of burgundy velvet with a fine gold fillet run round inside the edge. Its covers are the room itself, deep burgundy velvet with a warm glow rising from the foot of the page as if a candle stood just below it. By night the whole page is velvet, and the gold lines and the capitals catch the light.

Two faces. Bikeshed Velvet Rope Display, a renamed subset of Cinzel, is a face of inscriptional capitals; its lower case is small capitals, so it is kept to the largest and smallest display sizes (a club's name, a cover's title, a total), where it reads as engraving; a slide's figures and closing statement are the text face at its heaviest. Bikeshed Velvet Rope Text, a renamed subset of Sofia Sans, a slender humanist sans with a true italic and tabular figures, sets every heading that may be a sentence and every sentence: the slide titles, the menu's descriptions, the terms and the bill, clear at small sizes in low light, with columns of prices that align digit by digit.

The sample logo is a velvet tassel from a curtain's tie-back: a cord loop, a round head, a gold binding and a fringe. It has no letters, so it never contradicts the name a club prints; a club replaces it with its own.

## Colors

Burgundy and champagne, with gold for every line and a candle's warmth in the velvet.

- **Primary, burgundy `#560929`:** links, the main action, a course's name on a menu card, a chart's first series. Dark: gold `#dbb879`, because by night the velvet is the ground and the links are the gilt on it.
- **On-primary, champagne `#f3e4cf`:** words on a burgundy button. Dark: the velvet `#240a0f`.
- **Secondary, bronze `#6a4c23`:** a second action, a "confirmed" status, a chart's second series. Dark: a rose champagne `#dba8ab`.
- **Tertiary, rose `#ad606a`:** a chart's third series; never small text. Dark: `#c37b83`.
- **Neutral `#80706e`:** list markers, chart axes and icons.
- **Surface `#f3e4cf` and on-surface `#271c1c`:** champagne card and a near-black warmed with burgundy. The card is candlelight on cream stock, deeper and warmer than a page usually is, on purpose. Dark: velvet `#240a0f` and champagne `#f3e5d6`.
- **Surface-variant `#ead9c2` and on-surface-variant `#5f4645`:** a quiet panel, a menu's allergen note; times, prices per head and fine print. Dark: `#311319` and `#cbb6a9`.
- **Outline, gold `#95753c`:** the fillet, every hairline and the edge of an input, at 3.4:1 on the card. Dark: `#8d6f3a`, and the fillet itself in a brighter gold by night.
- **Error `#9d3106`:** a burnt orange kept apart from the burgundy, always with the word. Dark: `#f3947c`.
- **Band `#48071c` and on-band `#f3e4cf`:** the velvet cover, the mount round every card, and its champagne words. By night the cover is `#510c22`, a shade lighter than the room so it still reads as a curtain, never pale.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 13.2:1 | 15.1:1 |
| on-surface-variant on surface | 6.9:1 | 9.6:1 |
| primary on surface (links) | 11.5:1 | 9.9:1 |
| primary on surface-variant | 10.4:1 | 9.0:1 |
| on-primary on primary | 11.5:1 | 9.9:1 |
| on-secondary on secondary | 6.3:1 | 9.1:1 |
| on-band on band | 12.7:1 | 11.9:1 |
| error on surface | 5.8:1 | 8.3:1 |

The velvet's candle glow rises to `#7a2338` at the foot of a cover, and the champagne words keep 7.9:1 on it.

**Charts** take burgundy, bronze and rose, stepped in lightness (0.30, 0.44 and 0.58 in OKLCH), then the neutral and a dashed burgundy for a fourth and fifth series; each keeps at least 3:1 on the card and they stay apart in greyscale. A chart of twelve bars in the burgundy reads as one deep colour, as a wine list's prices do. Quantities use a ramp from the surface-variant to the burgundy.

## Typography

Scale ratio 1.25, a major third, from an 18 px body: 14.5, 18, 22.5, 28, 35, 44 and 55 px. Tempo 2 wants a firm step from a club's name to a course's description, the way a menu card moves from engraving to small print.

- **Display, 55, 44 and 35 px:** the club's name, a cover's title, a figure on a slide, the total of a bill. Cinzel's inscriptional capitals at 500 for the largest and smallest sizes, leading 1.1 to 1.15, tracked in by 0.01 em, as Cinzel is spaced generously of its own; its figures are lining and proportional, so a total never reads with a gap after a 1. The middle size, where a slide sets its figures and a closing statement, is Sofia Sans at 700, tracked in by 0.015 em, painted in the burgundy as every figure is: a figure at 44 px and 700 plainly beats a slide's title at 28 px and 600, and a statement there stays in sentence case.
- **Headline, 28, 22.5 and 18 px in Sofia Sans at 600:** a document's heading, a slide's title, a course ("Second course"), in sentence case, so no sentence is ever set in capitals; beside them Cinzel's figures and cover titles stand out as engraving.
- **Title, 22.5, 18 and 14.5 px in Sofia Sans at 600:** a dish's name, a guest's name on a place card, a table's caption.
- **Body, 21, 18 and 15.5 px at 400:** Sofia Sans at 18 px with a 1.55 leading, large enough for a dim room; 21 px for an invitation's opening; 15.5 px for allergens and terms.
- **Label, 14.5, 13.5 and 12.5 px at 600, tracked 0.06 to 0.1 em:** buttons, table headers, times, a dress code.

The text face's italic names a dish's origin or a wine ("*Côtes du Rhône, 2021*"). Its figures are lining by default and tabular on request, so a bill's prices set with `tabular-nums` align digit by digit, and an invoice number or a telephone number never bounces. In print, body is 11.75 pt and the smallest label 8.25 pt.

## Layout

A narrow grid, as a menu card is: eight columns, 960 px wide with 24 px gutters, and running text held to about 60 characters. A menu centres its courses on the card; a proposal and a bill align to a strong left edge.

Spacing: xs 6 px, sm 12 px, md 20 px, lg 40 px, xl 72 px. A card's velvet mount is 6 px and its content padded lg inside the fillet; courses are separated by lg; a dish and its description by xs. On a phone at 320 px the margins fall to md and the display sizes step down one level; the mount stays. A sheet for paper is US Letter with 0.75 in margins, set in one pair of size properties beside its `@page` rule.

## Elevation & Depth

A card is lifted by its mount, not by a shadow: `--shadow-2` paints a band of burgundy velvet 6 px wide inside the card's edge and a gold fillet inside that. `--shadow-1` is a narrower mount, 4 px, for a slide, a quote or a total; on a velvet cover the mount is the cover's own colour, so only the gold fillet shows, as a frame. `--shadow-3` adds one soft fall below, in the velvet's own dark, for a card that sits over a cover. By night the mount is the night velvet, a shade lighter than the room, and the fillet a brighter gold; a card lifts by lightness, on the surface-variant. Print drops the mount and keeps the rules.

## Shapes

Nearly square: sm 0 for badges, md 2 px for buttons and inputs, lg 4 px for cards and slides, full only for an avatar. Every rule is the gold hairline (`--rule-weight: 1px`, `--rule-style: solid`).

There is no ornament and no pattern: the mount is the frame, velvet is a colour, and the candle is in the gradient.

## Motion & Micro-interaction

Slow and single. A card, a page or a slide arrives with `--motion-enter`: from 10 px below and transparent to its place in 520 ms, on an ease that settles gently, like a curtain falling still. Nothing moves after that (`--motion-ambient` is `none`). State changes take 160 ms, a surface opening 420 ms and closing 240 ms. Print and reduced motion show every page at rest.

## Voice & Content Strategy

Velvet Rope writes as a good maître d' speaks: warm, unhurried and exact about the evening. `VOICE.md` has the detail.

- **Tone:** gracious and discreet; welcome without fuss.
- **Menus:** the dish in a few concrete words, its origin in italic, no adjectives that only mean "good".
- **Invitations:** the date, the hour, the dress and how to reply, in that order.
- **Dates and money:** Saturday, February 13, from 7 pm; $145.00 a guest.
- **Headings:** the club's name, a cover's title and a figure in the display face's capitals; every heading in sentence case in the text face.

## Components

- **Buttons:** burgundy `button-primary` and bronze `button-secondary`, label-lg tracked open, md corners, 46 px high. One a page.
- **Link:** burgundy, underlined; gold by night.
- **Card:** champagne in its velvet mount and gold fillet (`--shadow-2`), lg corners, 40 px padding: a menu, an invitation, a booking.
- **Callout:** the surface-variant with md corners, for a dress code, an allergen note or the hour coats are returned.
- **Table:** `table-header` in label-md over a gold hairline, gold hairline rows, prices right-aligned in tabular figures.
- **Divider:** the gold hairline, between courses.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** label-sm in burgundy on the surface-variant, square, for Members or Private room.
- **Status done:** label-md in bronze beside the word, for Confirmed.
- **Icon:** neutral, hairline, rarely used.
- **Error text:** burnt orange with what went wrong and what to do.

## Do's and Don'ts

- Do mount every card and slide in the velvet with its gold fillet, and nothing twice.
- Do keep covers velvet, lit from their foot.
- Do set the club's name, a cover's title and its figures in the display face's capitals, and every heading in the text face.
- Do give every invitation its date, hour, dress and how to reply.
- Do print a menu card to check it: champagne, burgundy and gold lines, and nothing that needs the screen.
- Don't double the fillet, thicken it or fill it with gold: the line is the luxury.
- Don't set a sentence in the display face; its capitals are for names, titles and figures.
- Don't add an ornament under a title, a pattern, a photograph behind words, or a glow round a card or behind a heading.
- Don't put a shadow under a mounted card as well; the mount is its edge.
- Don't say "exclusive", "elevated" or "unforgettable".

## Decisions

- Ground: a candle-warm champagne card `#f3e4cf` by day and burgundy velvet `#240a0f` by night, because the Purpose is a supper club's room and the card on its tables: the card is cream stock in candlelight, never office white, and the light scheme stays a light card so a menu or a bill prints on paper without a slab of toner (D-18).
- Waives D-83: the champagne card is cream stock by candlelight, the material the Purpose names, as the D-13 waiver says; burgundy and gold carry the colour.
- Stance bold: the velvet covers and the mounts carry whole blocks of burgundy, and by night the page is velvet; the light scheme is a card for reading and printing.
- Waives D-13: the champagne card is deeper and warmer than the paper range (lightness 0.925, chroma 0.032), because candlelight on cream stock is the material the Purpose names; the ink stays inside its range, at 13:1.
- Waives D-14: covers and mounts are blocks of the burgundy by design, so the colour fills more than a tenth of a first screen; inside a document the burgundy is links, one action and the thin mount round a card.
- Ink: a near-black warmed toward burgundy, `#271c1c`, held to the ink's range (D-13), so long menus read as text and not as colour.
- Type pair: Cinzel over Sofia Sans. Inscriptional capitals are what an engraved menu card and a club's door plate look like, and a slender humanist sans with a modest x-height stays clear at 18 px in a dim room, with a true italic for a wine's name and tabular figures for the bill (D-20, D-28).
- Cinzel is kept to the largest and smallest display sizes; every headline and title is the text face at 600, because Cinzel's lower case is small capitals and a slide's title, a landing page's line and a document's heading are sentences. One headline then has one voice, on a landing page and on a post alike.
- `display-md` is Sofia Sans at 700, the size a slide sets its figures and its closing statement in, so a figure is the slide's focal point and a statement is never a sentence in capitals; Cinzel keeps `display-lg` and `display-sm`. Sofia Sans then runs at 400, 600 and 700, three weights (D-20).
- Accent: burgundy by day and gold by night, the two halves of "gold on burgundy": burgundy is the one colour a light card can carry links in, and by night the velvet is the ground and gold is the light on it.
- Calling card: the velvet mount, a band of burgundy with a gold fillet inside it, carried by `--shadow-2` and `--shadow-1`, with the 1 px `--rule-weight` in the same gold for every rule, because a menu set in the club's velvet folder is the thing a guest keeps from a supper club; it reaches every card, every slide (the cover among them, where only the fillet shows) and the invoice's sheet on screen. It is a single gold line set inside a velvet band, which keeps it apart from a frame of plain hairlines.
- `--shadow-2`: a 6 px band of the velvet inside the card's edge, then a gold fillet of 1.5 px, so the frame sits inset as a mount does; one edge to a card, never a mount and a shadow (D-35). By night the band is the night velvet and the fillet a brighter gold.
- `--shadow-1`: the same mount at 4 px, for slides, quotes and totals.
- `--shadow-3`: the mount and one soft fall in the velvet's own dark, low in chroma, for a card over a cover (D-16, D-41).
- `--gradient-brand`: burgundy velvet lit from below, a radial glow of `#7a2338` rising from the foot over `#3d0a1a` falling to the band, one hue's own range, the look of a real material (D-15).
- `--gradient-accent`: a deeper velvet for a social post or a second cover.
- `--gradient-surface`: the surface-variant, flat, so a card sits on slightly deeper stock.
- `--surface-raised`: the card by day and the surface-variant by night, so a night card lifts by lightness (D-17).
- `--ornament: none`, `--pattern: none` and `--glow: none`: the mount is the one frame, velvet is a colour, and the candle is in the gradient; a title needs no line under it.
- `--logo`, `--logo-on-primary` and `--logo-dark`: the tassel of the curtain at the door, in burgundy with a gold binding on the card, in champagne on the velvet cover, and in rose and bright gold by night. A pair of posts with a rope between them read as a letter at small sizes, so the rope is named but not drawn.
- `--motion-enter`: one 520 ms arrival, within the 700 ms a page may take, because motion 1 allows an entrance and nothing after it; `--motion-ambient: none`.
- Scale ratio 1.25 from an 18 px body, because tempo 2 asks for a firm step from engraving to small print, and Sofia Sans reads best at 18 px.
- Rejected: black and gold with a stepped geometric frame, the nightclub version, because it is louder than a supper club and is already the look of another period in the catalogue.
- Rejected: an ivory menu with a script face for headings and a botanical border, because a script is hard to read in a dim room and a border of leaves says wedding, not supper club.
