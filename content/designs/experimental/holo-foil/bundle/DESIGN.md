---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Holo Foil
description: Every cover is a plate of iridescent foil, mint, ice blue, peach and a pale lilac turning round one catch of light, with a wide, cool display face and a plain text face everywhere else. For a trading card publisher's set checklists, release sheets, certificates and the pre-order invoices it sends hobby shops.
colors:
  primary: "#664f14"
  on-primary: "#ffffff"
  secondary: "#2b2240"
  on-secondary: "#ffffff"
  tertiary: "#2f8a80"
  neutral: "#7a7488"
  surface: "#f5f3fb"
  on-surface: "#1d1b22"
  surface-variant: "#eeeaf4"
  on-surface-variant: "#57506a"
  outline: "#d6d0e2"
  error: "#b3261e"
  band: "#dac9eb"
  on-band: "#1d1b22"
  dark:
    primary: "#e0d0a5"
    on-primary: "#1a1822"
    secondary: "#8f84ab"
    on-secondary: "#1a1822"
    tertiary: "#63c3b4"
    neutral: "#8d859e"
    surface: "#1a1822"
    on-surface: "#ece8f2"
    surface-variant: "#24212d"
    on-surface-variant: "#b6aec6"
    outline: "#3a3646"
    error: "#ff8a80"
    band: "#2b3b49"
    on-band: "#f4f0f9"
typography:
  display-lg:
    fontFamily: Bikeshed Holo Foil Display, Bikeshed Holo Foil Text, Arial, sans-serif
    fontSize: 40px
    fontWeight: 400
    lineHeight: 1.15
    letterSpacing: -0.04em
  display-md:
    fontFamily: Bikeshed Holo Foil Text, Arial, sans-serif
    fontSize: 33px
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.02em
  display-sm:
    fontFamily: Bikeshed Holo Foil Text, Arial, sans-serif
    fontSize: 28px
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: -0.015em
  headline-lg:
    fontFamily: Bikeshed Holo Foil Text, Arial, sans-serif
    fontSize: 28px
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Bikeshed Holo Foil Text, Arial, sans-serif
    fontSize: 23px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: -0.005em
  headline-sm:
    fontFamily: Bikeshed Holo Foil Text, Arial, sans-serif
    fontSize: 19px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Holo Foil Text, Arial, sans-serif
    fontSize: 19px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Holo Foil Text, Arial, sans-serif
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Holo Foil Text, Arial, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Holo Foil Text, Arial, sans-serif
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Holo Foil Text, Arial, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Holo Foil Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Holo Foil Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.04em
  label-md:
    fontFamily: Bikeshed Holo Foil Text, Arial, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.05em
  label-sm:
    fontFamily: Bikeshed Holo Foil Text, Arial, sans-serif
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.08em
rounded:
  sm: 4px
  md: 8px
  lg: 14px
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
    backgroundColor: "{colors.band}"
    textColor: "{colors.on-band}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.sm}"
    padding: 4px
  icon:
    textColor: "{colors.neutral}"
  error-text:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
    typography: "{typography.body-md}"
---

## Overview

**Purpose.** For collectors and the hobby shops that stock a trading card publisher's sets: the set's checklist that collectors tick off card by card, the release sheet a shop reads before it orders, the certificate of authenticity that goes with a numbered card, and the pre-order invoice a shop pays. Turning the cover is meant to be like tilting a foil card under a lamp, the colour moving; everything after it holds still and adds up, because a collector counts every card.

**Temperament.** Density 2, tempo 2, motion 2. A checklist is long but even, so pages are calm and regular; a release sheet has one claim and its dates; covers carry the foil, and one entrance turns the colours once.

**Stance.** Marked: colour comes in a few blocks, the foil plate on covers, title slides and mastheads and the antique gold of the figure that matters, while the pages themselves are a white faintly tinted towards the foil's opal, with near-black ink.

**Calling card.** An iridescent foil plate. Every cover is foil: four pale colours, a pale lilac `#ded1f0` and peach `#fecbaf` across the title's side, mint `#b0eed7` above the light and ice blue `#b5e2fd` below it, turning round one soft white catch of light near its top right, with two glints of light, one wide and one narrow, in its corner, leaning as they do across a tilted card. It is carried by `--gradient-brand` on every cover, title slide, closing slide and masthead, and by night as the same four colours deep in the same places under a lilac light; by `--pattern`, the two glints in the top right corner of every cover, beside the logo and never behind a word; by `--gradient-surface` as the same foil, faint, fanning from the top right corner of the desk under every sheet and slide; by `--logo`, a single card crossed by the same two glints; and by `--motion-enter`, in which a section's colours turn once as it arrives, as foil does when a card is tilted.

Holo Foil is a trading card publisher's paperwork in the material its cards are famous for. The foil is kept to covers and the corner of the desk, where it can be looked at, and every page that has to be read, a checklist of 180 cards or a pre-order invoice, is plain, pale and exact. The display face is wide and cool, the kind of lettering a set's name is stamped in; the text face is plain and round, so numbers read at a glance; and the one colour on the page is the antique gold a card's foil stamp is struck in.

Two faces share the work. Bikeshed Holo Foil Display, a renamed subset of Michroma, sets the largest display size only: a cover's title, a set's name and a section's number, wide and machined, at 40 px and tracked in by 0.04 em, so its open spacing closes up and a long title on a slide breaks into two lines rather than three. Its nought is drawn the same as its O, so its subset sets the face's own full stop in the middle of the nought, and its hyphen, as long as a dash in the upstream face, is narrowed to 0.26 em: a 0 in a title or a section number is never an O, an id's hyphen is a hyphen, and one face sets the whole line. Bikeshed Holo Foil Text, a renamed subset of Prompt, sets everything else, headings at 600, figures at 700, the text at 400 with a true italic, in round, open shapes whose 0 is an oval beside a round O.

The sample logo is a single trading card, upright and tilted a little, crossed by the cover's two glints as two parallel cuts, one wide and one narrow. It carries no letters, so it never contradicts the name a document gives its business; a publisher replaces it with its own mark.

## Colors

The foil's colours live on covers; the pages are paper, ink and one antique gold.

- **Primary, antique gold `#664f14`:** links, the main action, the figure that matters, a chart's first series. It is the gold a card's foil stamp is struck in, deep enough to read as words, and no other design in its family uses it. By night a pale gold `#e0d0a5`.
- **On-primary, white:** text on primary. By night the night ground `#1a1822`.
- **Band, opal `#dac9eb`, and on-band ink `#1d1b22`:** the ground every cover's foil is drawn over, and the colour a cover settles to where the foil is printed flat. Ink holds 11:1 on it and on every stop of the foil. By night the band is a deep slate `#2b3b49`, with pale words `#f4f0f9`, 10.2:1, and the foil keeps its four colours, deep.
- **Secondary, card-back violet `#2b2240`:** a second action, a chart's second series, the backing of a numbered parallel's badge. By night `#8f84ab`.
- **Tertiary, foil teal `#2f8a80`:** a chart's third series and a passing highlight such as a short-print mark. By night the foil's mint `#63c3b4`.
- **Neutral `#7a7488`:** list markers, chart axes and icons.
- **Surface `#f5f3fb` and on-surface `#1d1b22`:** a white tinted faintly towards the foil's opal, and an ink close to black. By night `#1a1822` and `#ece8f2`.
- **Surface-variant `#eeeaf4` and on-surface-variant `#57506a`:** the desk, table heads, code and callouts; captions, sources and card numbers in a list. By night `#24212d` and `#b6aec6`.
- **Outline `#d6d0e2`:** rules and the edge of an input. By night `#3a3646`.
- **Error `#b3261e`:** errors and sold-out lines, always with the word. By night `#ff8a80`.

For charts use the violet, the gold and the teal, then the neutral, then hatching for a fifth series. Their lightnesses are 0.28, 0.44 and 0.58 by day, and 0.64, 0.86 and 0.75 by night, so bars side by side stay apart without colour vision and on a greyscale printout. A quantity is a ramp of gold from the outline to the primary.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 15.5:1 | 14.5:1 |
| on-surface-variant on surface | 6.9:1 | 8.2:1 |
| primary on surface (links) | 7.1:1 | 11.5:1 |
| primary on surface-variant | 6.6:1 | 10.3:1 |
| on-primary on primary | 7.8:1 | 11.5:1 |
| on-band on band | 11.0:1 | 10.2:1 |
| on-secondary on secondary | 14.9:1 | 5.1:1 |
| error on surface | 5.9:1 | 7.7:1 |

## Typography

Scale ratio 1.2, from a body size of 16 px: 13, 16, 19, 23, 28, 33 and 40 px. A minor third keeps a checklist and a release sheet even, tempo 2; the wide display face gives a cover its presence at only 40 px, so nothing larger is needed.

- **Display, 40 px in the display face at 400, then 33 and 28 px in the text face at 700:** a cover's title and a section's number in the wide face, tracked in by 0.04 em, leading 1.15; a statement and a figure in the text face, tracked in by 0.015 to 0.02 em.
- **Headline, 28, 23 and 19 px at 600:** a section's or a slide's heading, sentence case: "Short prints", "Release dates".
- **Title, 19, 16 and 13 px at 600:** a card's name in a checklist, a table's caption.
- **Body, 18, 16 and 14 px at 400:** 16 px at 1.6 is the reading size, untracked; 18 px for a slide's body and a lede; 14 px for a checklist's notes.
- **Label, 14, 13 and 12 px at 600, tracked 0.04 to 0.08 em:** buttons, column heads, a card's number and rarity.

Figures are lining everywhere. In the display face they are Michroma's own, wide and square, with a centre dot in the nought; in the text face they are Prompt's, round and proportional, so a lone total has no gap after its 1 and a 0 is an oval beside a round O. Three weights of the text face in all, 400, 600 and 700, with the italic at 400. In print, body is 10.5 pt and the smallest label 8 pt.

## Layout

A 12-column grid, 1120 px wide with 24 px gutters; prose keeps to eight columns, about 68 characters a line. A checklist is a table across the full width, a card number, a name, a rarity and a tick box to a row, in two columns of rows on paper. A sheet for paper is US Letter with 0.75 in margins, set in one pair of size properties beside its `@page` rule.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 48 px. A cover's title sits xl above its first line of text; rows sit sm apart; sections lg. On a phone at 320 px a checklist becomes one column, margins fall to md, and the display sizes step down one level.

## Elevation & Depth

Low and cool. By day a card or a sheet casts a short shade from one light above, in the ink, never coloured, and sits as white card stock, `--surface-raised`, on the faintly lilac desk. By night nothing casts a shade: a card or a sheet is the surface-variant over a darker ground, edged by its hairline.

The page behind a deck's slides or an invoice's sheet is the **desk**: the surface-variant, with the foil fanning faintly from its top right corner, mint, ice blue, peach and lilac round a soft white light, fading to the plain desk within 760 px. It is the cover's foil seen at the edge of the table a card lies on, so a sheet with no cover still catches it in its first screen. Print drops the desk and every shadow; a cover prints its foil as drawn.

## Shapes

Softly rounded, like a card's die-cut corner: sm 4 px for badges and inputs, md 8 px for buttons and callouts, lg 14 px for cards, slides and the hero, full only for an avatar. Rules are 1 px hairlines in the outline colour, with a table's head and total at twice that in the ink.

The **pattern** is the plate's two glints, one wide and one narrow, leaning 28° from upright as light does across a tilted card, soft at their edges and fading out by 380 px: they sit right of x 1200 and above y 380 of a 1600 px tile, so on a cover they stay in the corner beside the logo, and the phone's amount card, which paints no pattern, keeps its words on the plain foil. There is no **ornament**: nothing is drawn under a title or a word.

## Motion & Micro-interaction

One entrance. A section, card or slide comes in with `--motion-enter`: from 10 px below and transparent, its colours turned 40° round the wheel, to its place and its own colours in 480 ms, decelerating, the way foil shifts as a card is tilted and then settles. Nothing loops (`--motion-ambient` is `none`).

Interface feedback uses the motion tokens: state changes in 120 ms, a surface entering in 300 ms, one leaving in 180 ms. Print shows the page at rest, and a reader who asks for reduced motion sees no entrance.

## Voice & Content Strategy

Holo Foil writes like a good release sheet from a publisher collectors trust: exact numbers, plain dates, no hype about rarity. `VOICE.md` holds the detail:

- **Tone:** enthusiastic about the cards and exact about the numbers.
- **Odds and counts:** stated as they are printed: "one foil per pack", "about one box in twelve".
- **Card numbers:** three digits and the set size, 112/180.
- **Dates and money:** May 16, 2026; $132.00 a box.
- **Rarity:** named as the set names it, never inflated: Common, Uncommon, Rare, Foil.

## Components

- **Buttons:** gold `button-primary` and violet `button-secondary`, label-lg, 8 px corners, 44 px high. One primary action a section: "Pre-order Series 3".
- **Link:** gold, underlined, in the body size. Pale gold by night.
- **Card:** white card stock with a short cool shade by day and a hairline by night, 14 px corners, 24 px padding.
- **Callout:** surface-variant with 8 px corners, for a release's change of date or a short print's odds.
- **Table:** `table-header` in label-md on surface-variant, hairline rows, card numbers and amounts right-aligned on their decimal point.
- **Divider:** the outline hairline between parts.
- **Caption:** body-sm in on-surface-variant, for a card's notes or a chart's source.
- **Badge:** label-sm in ink on opal, 4 px corners, for a rarity or a parallel such as Foil.
- **Icon:** neutral, line-drawn, at text size.
- **Error text:** the error colour, with what failed and what to do.

## Do's and Don'ts

- Do keep the foil to covers, title slides, mastheads and the corner of the desk; a checklist and an invoice are read on plain paper.
- Do state every odd and count as it is printed, and number cards in three digits over the set size.
- Do keep the display face to the largest display size: a title, a set's name or a section's number.
- Do keep the foil's colours pale and evenly weighted, so ink holds on all of them and no one colour leads.
- Don't set a document's running text on the foil; a title, a kicker or a short lede at most.
- Don't add hard facets, brushed lines, a horizon or a rainbow in spectral order: foil here is soft colour turning round one light.
- Don't use the display face for a heading inside a document.
- Don't call a card rare, grail or chase unless the set's own checklist does.

## Decisions

- The calling card is an iridescent foil plate in `--gradient-brand`: four pale colours of foil turning round one catch of light near the top right, with its two glints in `--pattern`, in the plate's corner. Holographic foil is a real material, the one a trading card is prized for, and its colours are drawn pale, chroma 0.07 or less, so no two saturated stops sit far apart (D-15) and the ink holds 11:1 or better on every one of them (D-67).
- The four colours are weighted so none leads: the pale lilac and peach take the cover's left side, where the title sits, mint sits above the light and ice blue below it, and the lilac is the palest of the four, so the plate reads as foil turning rather than as a violet cover. Turned this way the plate averages a pearl `#e7d3db`, 0.044 from the band token's opal and at least 0.059 from every other design's band, so the twin check measures a colour close to the one a reader sees.
- The light is caught near the top right, beside the logo and above the hero's figure card, so the brightest part of the foil is the part nobody's words or figures cover.
- By night the foil keeps its four colours in the same places, deep: teal `#1f4a44`, slate blue `#1e3a55`, rose `#4d3036` and violet `#3d2d55`, round a lilac catch of light at a quarter of its strength, on a deep slate band `#2b3b49`. A pale plate in a dark room would be its brightest thing (D-17), and keeping the day's pairing of colours is what keeps the cover itself by night; its pale words hold 5:1 or better wherever a line falls, measured under the words on every cover.
- `--gradient-surface` carries the foil, faint, from the desk's top right corner, fading to the plain desk within 760 px: an invoice has no cover, and its right margin in its first screen is where the card has to show.
- `--gradient-accent` is the same foil with its light caught low, for a social post.
- Ground: a white tinted faintly towards the foil's opal, `#f5f3fb`, and a near-black ink, because a checklist is read at length and printed, and the tint keeps the pages in the foil's family without colouring them (D-13).
- Primary: antique gold `#664f14`, the gold a card's foil stamp is struck in, used for links, one action and the figure that matters (D-14). The foil is too pale to carry a word, and the design's family already has a violet, a plum and a magenta, so the accent takes a hue none of them uses.
- Michroma for the largest display size only: a set's name stamped wide is the lettering of the subject, and at 40 px it has the presence a larger, narrower face would need 57 px for (D-24). It is tracked in by 0.04 em, the most D-25 allows, because the face is drawn with open spacing and a deck sets its title at a fixed size: tracked any looser, a title of eight words breaks into three lines and pushes the slide's byline into its foot.
- Michroma's nought is drawn the same as its O, so its subset sets the face's own full stop in the middle of the nought, and its hyphen, drawn nearly as long as a dash, is narrowed to a stroke of 0.26 em on an advance of 0.37 em; both are pen steps recorded in `fonts/OFL.txt`. A section's "01" and a title's year read as figures, "INV-2026-013" reads as an id, and one face sets the whole line rather than two (D-28).
- Prompt for everything else, at 400, 600 and 700 with a true italic: round, open and plain, so 180 card names and their numbers read at a glance, and a statement or a figure in the deck has the weight to be the focal point (D-20, D-29). Neither face is one every interface uses (D-21) or one every launch page wore (D-22).
- Waives D-28: Prompt draws no tabular figures, so a checklist's numbers and an invoice's amounts align on their right edge and decimal point, every amount to two decimals and every card number to three digits, rather than digit by digit; its round, open figures are what keep a card number legible at a glance, which the Purpose ranks above a ledger's alignment.
- Violet, gold and teal for a chart's first three series, at three lightnesses in each scheme, because a release sheet's charts are printed in grey and read without colour vision (D-19).
- Shadows from one light above, short and cool, at three depths by day; none by night, where a card is lifted by lightness and edged by its hairline (D-17, D-41). `--surface-raised` is white card stock by day, a step brighter than the desk, so a sheet with no shadow of its own still stands off it.
- Corners of 4, 8 and 14 px, a card's die-cut corner, used consistently (D-38).
- `--pattern` is the plate's two glints, drawn in the tile's top right corner, right of x 1200 and above y 380: placed as fractions of a gradient they ran under the lede on a phone and the byline on a slide, and in the pattern they stay in the corner on every cover (D-51). `--ornament` is `none`: anything drawn under a title would be a second device (D-05).
- `--logo`, `--logo-dark` and `--logo-on-primary` give one card, upright and tilted a little, crossed by the cover's two glints as two parallel cuts, one wide and one narrow: gold on the page, ink on the opal cover, pale gold on the night page and the night cover. It is drawn from the design's own device, the glints, rather than from a hand of cards, which every card game's icon already is (D-45).
- `--motion-enter` is one 480 ms entrance in which a section's colours turn 40° round the wheel and settle, within motion 2, ending at the element's own colours, position and opacity; `--motion-ambient` is `none`, because a document cannot pause anything that keeps moving (D-42, D-43, D-44).
- Rejected: an immersed black ground with rainbow holographic type and chrome bevels. Striking on one screen, but a checklist printed in it is a slab of toner, and type in a rainbow cannot be read across 180 rows.
- Rejected: a white page with a single rainbow stripe under the masthead and a rounded geometric sans throughout. Friendly, but it is any toy shop's flyer, and a stripe says nothing about foil.
