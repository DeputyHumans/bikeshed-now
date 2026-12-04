---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Market Stall
description: A farmers' market. Chalkboard covers with brush-lettered headlines and last week's chalk in the corner, kraft-paper panels, chalk on a strip of board under a headline, and prices big enough to read from the aisle. For stall lists, price boards, market newsletters and the pitch invoices a market sends its traders.
colors:
  primary: "#1c5154"
  on-primary: "#f6f2e8"
  secondary: "#9f422b"
  on-secondary: "#ffffff"
  tertiary: "#a7701e"
  neutral: "#847967"
  surface: "#f1ebdf"
  on-surface: "#202621"
  surface-variant: "#e7d7bc"
  on-surface-variant: "#574b38"
  outline: "#d2c4a8"
  error: "#8e2346"
  band: "#004b44"
  on-band: "#f6f2e8"
  dark:
    primary: "#eedea1"
    on-primary: "#0e2120"
    secondary: "#d5725a"
    on-secondary: "#0e2120"
    tertiary: "#8ac4c0"
    neutral: "#958b7b"
    surface: "#0e2120"
    on-surface: "#eeeadf"
    surface-variant: "#18302e"
    on-surface-variant: "#c9c2b2"
    outline: "#33504c"
    error: "#ff94a8"
typography:
  display-lg:
    fontFamily: Bikeshed Market Stall Display, Trebuchet MS, cursive
    fontSize: 61px
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: -0.01em
  display-md:
    fontFamily: Bikeshed Market Stall Display, Trebuchet MS, cursive
    fontSize: 51px
    fontWeight: 400
    lineHeight: 1.06
    letterSpacing: -0.01em
  display-sm:
    fontFamily: Bikeshed Market Stall Display, Trebuchet MS, cursive
    fontSize: 42.5px
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Market Stall Display, Trebuchet MS, cursive
    fontSize: 35px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: 0em
  headline-md:
    fontFamily: Bikeshed Market Stall Display, Trebuchet MS, cursive
    fontSize: 29.5px
    fontWeight: 400
    lineHeight: 1.15
    letterSpacing: 0em
  headline-sm:
    fontFamily: Bikeshed Market Stall Text, Verdana, sans-serif
    fontSize: 20.5px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Market Stall Text, Verdana, sans-serif
    fontSize: 20.5px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Market Stall Text, Verdana, sans-serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Market Stall Text, Verdana, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Market Stall Text, Verdana, sans-serif
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Market Stall Text, Verdana, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Market Stall Text, Verdana, sans-serif
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Market Stall Text, Verdana, sans-serif
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.03em
  label-md:
    fontFamily: Bikeshed Market Stall Text, Verdana, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.04em
  label-sm:
    fontFamily: Bikeshed Market Stall Text, Verdana, sans-serif
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.06em
  code-md:
    fontFamily: ui-monospace, monospace
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
rounded:
  sm: 4px
  md: 8px
  lg: 14px
  full: 999px
spacing:
  xs: 4px
  sm: 10px
  md: 16px
  lg: 26px
  xl: 42px
motion:
  state-change:
    duration: 120ms
    timingFunction: ease-out
  surface-enter:
    duration: 300ms
    timingFunction: cubic-bezier(0.2, 0.8, 0.3, 1)
  surface-exit:
    duration: 180ms
    timingFunction: ease-in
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
    padding: 26px
  price-card:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    typography: "{typography.display-sm}"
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
    padding: 10px
  divider:
    backgroundColor: "{colors.outline}"
    textColor: "{colors.on-surface}"
    typography: "{typography.label-sm}"
  caption:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.body-sm}"
  badge:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.sm}"
    padding: 4px
  status-done:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.label-md}"
  highlight:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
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

**Purpose.** For the shoppers, stallholders and volunteers of a Saturday farmers' market, reading a stall list, a price board, a market newsletter or a pitch invoice, often on a phone in a queue or pinned to a stall. Saturday morning is the feeling, boards out and prices chalked up, and every price and time has to read from across the aisle.

**Temperament.** Density 2, tempo 2, motion 1. A page holds a market's worth of stalls without crowding; the eye moves at a stroll, from big brush-lettered headlines to plain, sturdy text; and the only motion is a board set down once.

**Stance.** Bold: colour carries whole sections, as chalkboard covers, board-green mastheads and kraft-paper panels, while the pages between are pale butcher paper and a dark board-green ink.

**Calling card.** Chalk on board: a stroke of white chalk dragged across a short strip of darker chalkboard in a kraft-wood frame and lifted off in a flick, carried by `--ornament` under a headline and under every section heading of a deck, so the chalk is always on its board, on paper as on a cover; the chalkboard itself, with last week's half-wiped chalk in its corner, carries it on every cover through `--gradient-brand` and `--pattern`, and the logo, a crate of produce with a chalk price card, at the head of every sheet and invoice.

Market Stall is the school yard on a Saturday: trestle tables, crates, a chalkboard sign at every stall, prices on kraft tags tied to baskets. It is cheerful and outdoorsy and a little rough at the edges, as chalk is, but it is built to be read at a distance and in a hurry: the headlines are big, the prices bigger, and the text plain and sturdy. Its materials are the market's own: the board-green of a chalkboard, the white of chalk dust, the brown of kraft paper and string, the tomato red and marigold of what is on the tables.

Use it for what a market, a farm shop, a community garden or a food co-op sends: a stall list and map key, a price board, a weekly newsletter, a season's pitch invoice, a volunteer rota, a "what's in season" sheet. For a formal letter or a long report, Ceramics or Plain suit better.

Two faces. Bikeshed Market Stall Display, a renamed subset of Caveat Brush, sets display and headline roles: brush lettering with the loose, confident stroke of someone who writes a board every week. Bikeshed Market Stall Text, a renamed subset of Cabin, sets everything read: a sturdy humanist sans, regular, semibold and bold with their italics, that holds up at 15 px on a phone in the sun.

The sample logo is a kraft-wood crate heaped with tomatoes and squash, with a small chalkboard price card on a stake behind it, a stroke of chalk on its face. It has no letters, so it never contradicts the market's name a document carries; a market replaces it with its own.

## Colors

The market's own materials: the board, the chalk, the kraft paper and what is on the tables.

- **Primary, board green `#1c5154`:** links, the main action, a badge, the price that matters. A blue-green as a painted chalkboard is, deep enough to read as type. By night the yellow of chalk under a lamp, `#eedea1`, because a market at night reads its boards by lamplight.
- **On-primary, chalk `#f6f2e8`:** text on a board-green button. By night the dark board `#0e2120` on the yellow.
- **Secondary, tomato `#9f422b`:** a second action, "today only" and a chart's second series. By night `#d5725a`.
- **Tertiary, marigold `#a7701e`:** a chart's third series and a "new this week" dot, never words on paper. By night a chalk teal `#8ac4c0`.
- **Neutral `#847967`:** list markers, icons, chart axes.
- **Surface `#f1ebdf` and on-surface `#202621`:** pale butcher paper and a dark board-green ink. By night a market after dark, the near-black of a board `#0e2120`, and a chalk white `#eeeadf`.
- **Surface-variant `#e7d7bc` and on-surface-variant `#574b38`:** kraft paper for a panel, a price card, a table header and the backdrop behind a sheet; captions, stall numbers and times in a string brown. By night `#18302e` and `#c9c2b2`.
- **Outline `#d2c4a8`:** rules between rows and the edge of a card. By night `#33504c`.
- **Error `#8e2346`:** a missing payment or a closed stall, in a beet red apart from the tomato, always with the word. By night `#ff94a8`.
- **Band `#004b44` and on-band `#f6f2e8`:** a chalkboard's teal for covers, title slides and mastheads, with chalk-white words. By night the same board, so a cover stays deep in a dim room.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 13.00:1 | 13.90:1 |
| on-surface-variant on surface | 7.17:1 | 9.42:1 |
| primary on surface (links) | 7.51:1 | 12.41:1 |
| primary on surface-variant | 6.30:1 | 10.39:1 |
| on-primary on primary | 7.98:1 | 12.41:1 |
| on-secondary on secondary | 6.39:1 | 5.08:1 |
| on-band on band | 8.99:1 | 8.99:1 |
| error on surface | 7.14:1 | 8.00:1 |

The chalkboard cover runs from `#004b44` to `#003d37`, with two lighter wipes of `#0a5c55` where an eraser has passed, and the chalk words keep at least 7.02:1 on its lightest part.

**Charts** take board green, tomato and marigold, then the neutral and a hatched green. They step in lightness (OKLCH 0.40, 0.50 and 0.59) as well as hue, so bars side by side stay apart for a colour-blind reader and in greyscale; by night they spread to 0.66, 0.78 and 0.90 on the dark board. Label each bar directly all the same. Quantities use a ramp of board green from the kraft.

## Typography

Scale ratio 1.2, a minor third, from a 17 px body: 14, 17, 20.5, 29.5, 35, 42.5, 51 and 61 px. Many steps, so a price board has room for a headline, a stall's name, a price and its small print, each a clear size apart; the top size is 61 px, because brush lettering has a small body and a headline has to be read from the gate.

- **Display, 61, 51 and 42.5 px:** Caveat Brush at its one weight, leading 1.05 to 1.08, tracked in by 0.01 em. A newsletter's title, a cover, the price on a board.
- **Headline, 35 and 29.5 px:** the same brush for section heads ("Vegetables", "Bread and cheese", "This week").
- **Headline small and titles, 20.5, 17 and 14 px:** Cabin at 700, for a stall's name, a product, a line item.
- **Body, 20, 17 and 15 px at 400:** 17 px at 1.6 is the reading size, untracked; 20 px for an introduction; 15 px for times, terms and notes.
- **Label, 15, 14 and 12 px at 600, tracked 0.03 to 0.06 em:** table headers, buttons, stall numbers and badges such as "Organic" or "Last week of the season".

Figures: Caveat Brush's figures are lining and proportional, so a lone price on a board sits tight and its 1 never drifts from its 0. Cabin's figures are proportional only: a price column is set right-aligned with every amount to two decimals, so the decimal points line up. Use the italic for a variety's name or a note in passing. Three weights of Cabin (400, 600 and 700) and one of Caveat Brush. In print, body is 11 pt and the smallest label 8 pt.

## Layout

A twelve-column grid with 26 px (lg) gutters and margins of at least lg on screen; covers break it. Spacing is easy: xs 4 px, sm 10 px, md 16 px, lg 26 px, xl 42 px. A newsletter opens on the chalkboard with its title and the date, then xl before the first section; a stall list runs in two columns on a wide screen, each stall a name, a number and what it sells, with sm between stalls.

Keep body text to about 64 characters a line. A page-like document sits as a sheet on kraft paper on screen, with its margins as padding, and prints as a Letter sheet with margins of at least 0.6 in, the board kept to the cover so a printout is mostly paper. On a phone at 320 px, margins fall to md, columns stack and the display sizes step down a level.

## Elevation & Depth

Paper pinned to a board: a little lift, from one light above. `--shadow-1` is a close, soft shade for a kraft tag or a card; `--shadow-2` lifts a sheet or a panel further; `--shadow-3` is for the one floating element. All three in the board-green of the ink at low strength, never coloured. By night every shadow becomes a hairline a shade lighter than the dark board, and panels are lifted by lightness.

There is no glow. Print drops every shadow; the chalkboard, the chalk strip and the old chalk print as drawn, on covers only.

## Shapes

Rough-friendly: sm 4 px for badges, tags and code, md 8 px for buttons, inputs and callouts, lg 14 px for cards, images and slides, and a pill only for an avatar. Rules are 1.5 px, solid, in the outline colour.

The **ornament** is the calling card: a 300 by 40 strip of chalkboard a shade darker than the cover's, cut a little out of true, in a 3 px kraft-wood frame, with a stroke of chalk dragged across it and lifted off in a flick at its end, as a stallholder underlines a price, thick in the middle and breaking into dust at its ends, drawn as many short overlapping strokes so it has chalk's grain. It is its own small board, darker than the band, so it stands apart from a cover it sits on and the chalk reads the same on butcher paper, on a cover and on the dark ground, and at 22 px tall it is 165 px wide. The **pattern** is the board's own history: a price circled, an underline and a tick in half-wiped chalk with an eraser's smudge and a little dust, all in the top right of a 1600 by 1000 tile and above its y 100, where a cover's corner is, so no stroke runs down to a cover's figure card; nothing crosses an edge, and no word on a cover, a title slide or a post sits on it.

## Motion & Micro-interaction

Motion is a board set down. A section, a card or a slide arrives with `--motion-enter`: from a few pixels below and transparent to its place in 320 ms, settling without a bounce. Then nothing moves; there is no ambient motion (`--motion-ambient: none`).

Interface feedback uses the tokens: 120 ms for a state change, 300 ms for something opening, 180 ms for something closing. All of it is screen only: print is still, and a reader who asks for reduced motion sees nothing move.

## Voice & Content Strategy

Market Stall writes like the market manager's Friday email: friendly, practical and specific about times, pitches and prices. `VOICE.md` has the detail:

- **Tone:** neighbourly and brisk; cheerful without being twee.
- **Times:** opening, setting up and packing away, each with its clock time.
- **Pitches and stalls:** a number and a place ("pitch 14, by the gate").
- **Prices:** exact, with currency, per unit where it is sold by weight.
- **Seasons:** what is in and what is over, said plainly.

## Components

- **Buttons:** board-green `button-primary` and tomato `button-secondary`, label-lg, md corners, 44 px high.
- **Link:** board green in the body size, underlined.
- **Card:** paper with lg corners and `--shadow-2` as its only edge, for a stall, a rota slot or a week's highlights.
- **Price card:** a price in the display brush on kraft with sm corners, as a tag on a basket.
- **Callout:** kraft with md corners, for setting-up times, rules for traders or a weather note.
- **Table:** `table-header` in label-md on kraft, outline rules, prices right-aligned to two decimals.
- **Divider:** the outline rule, or the chalk stroke between a document's main parts.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** label-sm in chalk on board green, sm corners: "Organic", "Pitch 14", "Card payments".
- **Status done:** label-md in board green, beside "Paid" or "Booked".
- **Highlight:** label-md in tomato, for "Today only".
- **Icon:** neutral, rounded line icons.
- **Error text:** beet red with what is missing and by when.
- **Code:** the reader's monospace on kraft, rarely needed.

## Do's and Don'ts

- Do give every stall its number and place, and every price its unit.
- Do keep the chalkboard for covers, mastheads and price boards; let the pages be paper.
- Do use the chalk strip under a headline, once a section at most.
- Do write prices big: a price on a board is a display figure, not body text.
- Do replace the sample sign with the market's own mark before a document goes out.
- Don't put body text on the chalkboard or last week's chalk; a headline, a date or a price at most.
- Don't add illustrations of vegetables, bunting, emoji or a second ornament.
- Don't use tomato or marigold for links, and never set words in marigold on paper.
- Don't add a glow, or motion that keeps going.
- Don't let the cheer blur a time, a fee or a deadline.

## Decisions

- Ground: pale butcher paper `#f1ebdf`, because the Purpose is a market's paperwork and the board's own colour belongs to covers; the paper is light enough to print, and kraft is kept for panels where it reads as tags and wrapping.
- Waives D-83: the ground is pale butcher paper, the wrapping on a market stall's counter, so its warmth is the paper's; the board green and the chalk carry the colour.
- Type pair: Caveat Brush for display and Cabin for text, because the Purpose is boards read from the aisle: brush lettering is what a stallholder writes on a board, and Cabin is a sturdy, open sans that holds at 15 px on a phone in the sun.
- Accent: board green `#1c5154`, the one colour with jobs (links, the main action, badges and the price that matters), because the chalkboard is the market's sign; a blue-green as painted boards are, deep enough to read as type and apart from the moss and forest greens of the family's other designs.
- Second colour: tomato `#9f422b`, for a second action and "today only", because it is the red on every market table; it sits apart from the board in hue and lightness so a chart's bars stay apart.
- Third colour: marigold `#a7701e`, held to a chart's third series and a dot, never to words on paper, because it reads at 3.55:1 and no more.
- Calling card: chalk on board, because a stroke of chalk on a slate is what a market board is remembered by. `--ornament` draws it as its own small framed board, so it is never just a line under a title, and it reaches every break and deck section; `--gradient-brand` and `--pattern` make every cover the board, with last week's chalk in its corner; and the logo, a crate of produce with a chalk price card, carries it to the head of every sheet and invoice.
- `--gradient-brand`: a chalkboard's teal `#004b44`, with two lighter wipes where an eraser has passed, all in one hue's own range (D-15), the look of a real board; the chalk words keep 7.02:1 on its lightest part.
- `--gradient-accent`: tomato, deep to bright, for a "today only" post or a second cover.
- `--gradient-surface`: kraft, flat, so a sheet sits on brown paper as a list sits on a stall. It stays kraft rather than the board, because the same gradient paints a Markdown table's header row, and a board-green desk would set those headers dark under dark ink; the brush lettering carries the card to an invoice instead, its title and its amount due drawn on screen in the same strokes as the chalk on every board.
- `--pattern`: half-wiped chalk marks in the top right of a 1600 by 1000 tile, kept above y 100 so they end before a cover's figure card, drawn with chalk's grain rather than as a haze, because covers, title slides and posts show a pattern in their corner and no word sits there (D-51).
- `--shadow-1` to `--shadow-3`: soft and low, from one light above, in the board-green ink, as paper pinned to a board casts it (D-41); by night a hairline and lift by lightness (D-17).
- `--surface-raised`: the paper, and by night the surface-variant, so a raised panel is lifted by lightness in the dark.
- `--glow: none`: chalk has no glow, and it would muddy a price on paper (D-16).
- `--rule-weight: 1.5px` and `--rule-style: solid`: sturdy rules, as a stall list is ruled with a marker.
- `--display-case: none`: brush lettering is written in mixed case, as a board is.
- `--logo`, `--logo-on-primary` and `--logo-dark`: a kraft-wood crate heaped with produce, a small chalk price card on a stake behind it, in board green, kraft and the table's reds on paper, in chalk on the chalkboard cover, and in lifted tones on the dark ground; at 16 px the crate and its fruit fill the lower two thirds of the mark, so it reads as a market stall, not as a screen on a stand.
- `--motion-enter`: one 320 ms settle, because motion 1 allows one arrival; `--motion-ambient: none`, because nothing on a stall list should keep moving (D-43).
- Scale ratio 1.2 from a 17 px body, because tempo 2 asks for clear steps and a price board needs many sizes, up to a 61 px headline in a brush face with a small body.
- Waives D-28: Cabin has no tabular figures, so price columns align on their right edge and decimal point, every amount to two decimals, rather than digit by digit; its sturdy, open figures are what keep a price legible at a distance, which the Purpose ranks above a ledger's alignment.
- Waives D-14: the cover is a whole chalkboard, more than a tenth of a first screen, because the Stance is bold and a market's cover is its board; away from covers, board green is only links, the main action, badges and one price.
- Rejected: a whole page of chalkboard with white chalk type throughout, like a café menu board, because a dark page prints as toner, chalk text tires the eye over a stall list, and a board read at length loses its punch.
- Rejected: a white page with a hand-drawn vegetable illustration in every corner and a rounded sans, like a recipe card, because illustrations are decoration with no job and the look is a template, not a market.
