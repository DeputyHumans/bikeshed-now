---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Broadside
description: Huge narrow capitals, blocks of red and cobalt on newsprint, square corners and printed shadows. For festival programmes, announcements, one-pagers and anything that has to stop someone in the street.
colors:
  primary: "#be2817"
  on-primary: "#ffffff"
  secondary: "#1f3fcf"
  on-secondary: "#ffffff"
  tertiary: "#0d6b47"
  neutral: "#7a7466"
  surface: "#f5f0e6"
  on-surface: "#171411"
  surface-variant: "#ece4d3"
  on-surface-variant: "#4d4840"
  outline: "#b9b09d"
  error: "#a3241a"
  dark:
    primary: "#e45f48"
    on-primary: "#161412"
    secondary: "#6e8ff1"
    on-secondary: "#161412"
    tertiary: "#5fd3a0"
    neutral: "#8f8879"
    surface: "#181614"
    on-surface: "#f2ecdf"
    surface-variant: "#23201c"
    on-surface-variant: "#c9c1b2"
    outline: "#4a453d"
    error: "#ff8b80"
typography:
  display-lg:
    fontFamily: Bikeshed Broadside Display, sans-serif
    fontSize: 64px
    fontWeight: 900
    lineHeight: 1.05
    letterSpacing: -0.01em
  display-md:
    fontFamily: Bikeshed Broadside Display, sans-serif
    fontSize: 52px
    fontWeight: 900
    lineHeight: 1.05
    letterSpacing: -0.01em
  display-sm:
    fontFamily: Bikeshed Broadside Display, sans-serif
    fontSize: 42px
    fontWeight: 900
    lineHeight: 1.08
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Broadside Display, sans-serif
    fontSize: 33px
    fontWeight: 900
    lineHeight: 1.1
    letterSpacing: -0.005em
  headline-md:
    fontFamily: Bikeshed Broadside Text, sans-serif
    fontSize: 26.5px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Bikeshed Broadside Text, sans-serif
    fontSize: 21px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: -0.005em
  title-lg:
    fontFamily: Bikeshed Broadside Text, sans-serif
    fontSize: 21px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Broadside Text, sans-serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Broadside Text, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Broadside Text, sans-serif
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Broadside Text, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Broadside Text, sans-serif
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Broadside Text, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.06em
  label-md:
    fontFamily: Bikeshed Broadside Text, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.08em
  label-sm:
    fontFamily: Bikeshed Broadside Text, sans-serif
    fontSize: 12px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.1em
  code-md:
    fontFamily: ui-monospace, monospace
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
rounded:
  sm: 0px
  md: 0px
  lg: 0px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 32px
  xl: 56px
motion:
  state-change:
    duration: 90ms
    timingFunction: cubic-bezier(0.3, 0, 0, 1)
  surface-enter:
    duration: 240ms
    timingFunction: cubic-bezier(0.2, 0.8, 0.2, 1)
  surface-exit:
    duration: 160ms
    timingFunction: cubic-bezier(0.4, 0, 1, 1)
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.sm}"
    padding: 16px
    height: 44px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.sm}"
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
  block-red:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.display-sm}"
    padding: 32px
  block-cobalt:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.display-sm}"
    padding: 32px
  callout:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 16px
  table-header:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.label-md}"
    padding: 8px
  divider:
    backgroundColor: "{colors.on-surface}"
    textColor: "{colors.surface}"
    typography: "{typography.label-sm}"
  rule:
    backgroundColor: "{colors.outline}"
    textColor: "{colors.on-surface}"
  caption:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.body-sm}"
  badge:
    backgroundColor: "{colors.on-surface}"
    textColor: "{colors.surface}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: 4px
  status-done:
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
    typography: "{typography.code-md}"
    rounded: "{rounded.sm}"
    padding: 4px
---

## Overview

**Purpose.** For festival programmes, announcements and one-pagers read by people on their way somewhere else. In the first second they should feel the jolt of a street poster; the facts wait underneath in plain type.

**Temperament.** Density 2, tempo 3, motion 1. A page holds a fair amount; the eye is moved fast, by capitals as tall as the page allows beside small, steady text; and the only motion is a block arriving once.

**Stance.** Bold: colour carries whole sections, as red and cobalt blocks that span full columns and meet edge to edge.

**Calling card.** A hard split between two inks: a red block and a cobalt block meeting on one raked edge with nothing blended between them, carried by `--gradient-brand` on every cover, band and title slide.

Broadside is the poster pasted on the hoarding outside the hall. It is loud on purpose and orderly underneath: every element sits on a strict grid, colour comes in large flat areas rather than in many small accents, and the type does the shouting so the decoration does not have to. Its materials are a screen printer's: two inks, newsprint, a halftone and a few stars cut for a marquee.

Use it for documents that have to stop someone: a festival or season programme, an announcement, a one-pager handed out at an event, a case study with one headline number, a manifesto. It is the wrong choice for a long report, a contract or anything read for an hour; Editorial and Plain suit those.

One family at two widths carries it. Bikeshed Broadside Display is Archivo at its extra condensed width and its black weight, for display sizes and a document's title, always in capitals. Bikeshed Broadside Text is Archivo at its normal width, regular and bold with their italics, for everything that is read. Three weights in all: 400, 700 and 900. One family keeps the shouting and the explaining in the same voice.

The sample logo is a red disc over a cobalt square, printing to ink where they cross. It has no letters, so it never fights the name a document carries; a festival replaces it with its own.

## Colors

Two inks and paper, as a screen printer would mix them, with a green for good news.

- **Primary, signal red `#be2817`:** the larger block of the split, links, kickers and the headline figure. In the dark scheme it lifts to a red-orange `#e45f48`, its chroma lowered by a tenth and its lightness raised so the ink can sit on it.
- **On-primary, white:** text on red and on cobalt. On the dark scheme's lifted blocks it is the ink `#161412`.
- **Secondary, cobalt `#1f3fcf`:** the second block of the split, a secondary action, a pull quote's band. Dark: `#6e8ff1`.
- **Tertiary, racing green `#0d6b47`:** a result, a sold-out or done status, a positive figure. Dark: `#5fd3a0`.
- **Neutral `#7a7466`:** list markers and chart axes.
- **Surface `#f5f0e6` and on-surface `#171411`:** warm newsprint and a printer's black, both tinted a little warm. Dark: the black becomes the ground `#181614` and the newsprint the text `#f2ecdf`.
- **Surface-variant `#ece4d3` and on-surface-variant `#4d4840`:** a fact box, a table's band, the backdrop behind a sheet; captions, credits and dates. Dark: `#23201c` and `#c9c1b2`.
- **Outline `#b9b09d`:** light grid lines between rows. Heavy rules are drawn in the ink itself.
- **Error `#a3241a`:** errors, always with the word. Dark: `#ff8b80`.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 16.2:1 | 15.3:1 |
| on-surface-variant on surface | 8.0:1 | 10.1:1 |
| primary on surface (links) | 5.3:1 | 5.2:1 |
| primary on surface-variant | 4.7:1 | 4.7:1 |
| on-primary on primary | 6.0:1 | 5.3:1 |
| on-secondary on secondary | 7.9:1 | 6.0:1 |
| error on surface | 6.6:1 | 8.0:1 |

Text set across the split is checked against both inks: white keeps 6.0:1 on the red and 7.9:1 on the cobalt, and the dark scheme's ink keeps 5.3:1 and 6.0:1.

**Charts** take ink, red and cobalt first, then red and cobalt at half strength on the newsprint, then the neutral, each at least 3:1 on the ground. Label each series directly, so a reader without colour vision or a greyscale printer still knows which is which. Quantities use a ramp from the red.

## Typography

Scale ratio 1.25, a major third, from a 17 px body: 14, 17, 21, 26.5, 33, 42, 52 and 64 px. Seven steps above the body leave room for a poster's top size without a heading level that falls between steps.

- **Display, 64, 52 and 42 px:** the condensed face at 900, in capitals, leading 1.05 to 1.08 and tracked in by 0.01 em. A programme's cover, a case study's headline number, a section opener. Never more than six words; at 64 px a nine-letter word still fits a phone's width.
- **Headline, 33 px in the condensed face, then 26.5 and 21 px in the text face at 700:** a document's title in condensed capitals; section headings in the normal width and mixed case, so a sentence-long heading stays easy to read.
- **Title, 21, 17 and 14 px in the text face at 700:** a card's heading, an artist's name, a column head.
- **Body, 20, 17 and 15 px at 400:** 17 px at 1.55 for reading; 20 px for a standfirst or a slide's body; 15 px for captions and notes. Running text is never tracked.
- **Label, 14, 13 and 12 px at 700, tracked 0.06 to 0.1 em:** kickers, table headers and badges. Bold and spaced, the way a poster sets its small print, and typed in the case the words take.

Archivo's figures are tabular with `tabular-nums`, so a headline number and a programme's times both line up without a second face. Code, rare here, uses the reader's monospace. The display face ships with the design, so a headline keeps the narrow width it was set for on every reader's screen.

## Layout

A hard grid: twelve columns on a page and six on a slide, with 32 px (lg) gutters and margins of at least lg on screen. Blocks of colour span whole columns and meet edge to edge; nothing floats. Spacing is xs 4 px, sm 8 px, md 16 px, lg 32 px and xl 56 px. A section opener takes xl above and lg below.

Rules do structural work: a 2 px ink rule under a title and above a total, 1 px outline rules between rows. A section opener is a band: the ornament, a kicker, then a display headline in capitals. Keep running text to about 66 characters a line, even beside a full-width block.

On a phone at 320 px the columns stack, display sizes step down two levels and the bands run full width. On paper a programme or a one-pager is a Letter sheet with 0.6 in margins; the split prints as drawn on a cover, and inside pages keep colour to rules, bands and type.

## Elevation & Depth

Depth here is printed, not lit. A raised card or sheet carries a **hard shadow**: the ink itself, offset 3 px for a card (`--shadow-1`), 8 px for a page (`--shadow-2`) and 12 px for the one element that must lift off the page (`--shadow-3`), all from one light at the top left. There is no blur anywhere and no glass. In the dark scheme the offset is the newsprint at 70 %, so a block still reads as set off the page.

There is no glow. Print drops every shadow; the colour blocks, the rules and the halftone print as drawn.

## Shapes

Square. Every corner is 0, and only a badge or an avatar takes a pill (`full`). Rules are 2 px (`--rule-weight`), solid.

The **pattern** is a halftone: ink dots on a 10 px diagonal grid at low strength, and newsprint dots for the dark scheme, for the texture of a printed block. It sits behind display type on a cover and never under running text. The **ornament** is a marquee of three bold stars, red, cobalt and red, for a section opener or a divider.

## Motion & Micro-interaction

Motion is a slap, not a drift. A block, card or slide arrives with `--motion-enter`: from 24 px to the left and transparent, into place in 420 ms on a fast-out ease, the way a poster is slapped flat on a wall. Then everything is still. There is no ambient motion (`--motion-ambient: none`).

Interface feedback is quick: 90 ms for a state change, 240 ms for something opening, 160 ms for something closing. All of it is screen only: print is still, and a reader who asks for reduced motion sees no entrance at all.

## Voice & Content Strategy

Broadside writes the headline first and earns it in the line underneath. `VOICE.md` has the detail:

- **Tone:** bold, direct, warm. Short sentences. A verb in every headline.
- **Headlines:** five words or fewer on a poster or slide; one number where there is one.
- **Proof:** every big claim gets a sourced fact in the line under it.
- **Case:** capitals only through the design's display case; never typed in capitals.
- **Times and dates:** June 12, 7 pm; doors at 6:30. A weekday for an event.

## Components

- **Buttons:** red `button-primary` and cobalt `button-secondary`, label-lg, square, 44 px.
- **Link:** red, body size, underlined.
- **Card:** newsprint with a 2 px ink border, square corners and the 3 px hard shadow.
- **Colour blocks:** `block-red` and `block-cobalt`, display-sm in capitals on a full-bleed band; the opener of a programme or an announcement.
- **Callout:** surface-variant, square, for a fact box beside a story.
- **Table:** `table-header` in tracked label-md over a 2 px ink rule, 1 px outline rules between rows, tabular figures.
- **Divider:** the ink rule, 2 px, or the star ornament before a new section.
- **Caption:** body-sm in on-surface-variant, with a credit.
- **Badge:** label-sm in newsprint on an ink pill, for a category such as Theatre.
- **Status done:** label-md in green, beside the word.
- **Icon:** neutral, solid, square-ended.
- **Error text:** error colour with what went wrong.
- **Code:** the reader's monospace on surface-variant.

## Do's and Don'ts

- Do give each page or slide one display headline and let it be big.
- Do lay colour in blocks that span whole columns, and let red and cobalt meet on a hard edge.
- Do put a sourced fact directly under every big claim.
- Do keep body text in the normal-width face at 17 px or larger.
- Do check the dark scheme, where the blocks lift and the text on them turns to ink.
- Don't set body text, captions or anything longer than a line in the condensed face.
- Don't round a corner, blur a shadow or blend the two inks into each other.
- Don't put more than two colour blocks on one screen.
- Don't type words in capitals; the display case does it, and a screen reader then reads words, not letters.
- Don't animate anything that has already arrived.

## Decisions

- Ground: warm newsprint `#f5f0e6` with a warm black ink, not white and pure black, because a programme is a printed thing first and the Purpose is a poster read in the street.
- Type pair: Archivo at two widths, extra condensed at 900 for display and normal width at 400 and 700 for text, three weights in all, so the shouting and the explaining are one voice and every document downloads one family.
- Accent: the red, with links, kickers and the headline figure as its jobs. The cobalt appears only in the split and a secondary action, so the two inks stay a pair and not a rainbow.
- Calling card: the split, carried by `--gradient-brand` as two hard stops on one raked edge, because it is what a passer-by remembers of a two-ink poster and it survives a photocopier.
- `--gradient-accent`: the same split turned on its side, cobalt over red, so a social post or a second cover is a sibling of the first, not a second idea.
- `--gradient-surface`: the surface-variant, flat, so a sheet sits on a slightly darker newsprint and nothing competes with the split.
- `--shadow-1` to `--shadow-3`: solid ink offsets from one light, because a screen print has blocks set off the page, not light falling on it.
- `--glow: none`: a halo is light, and this design is ink.
- `--rule-weight: 2px` and `--rule-style: solid`: rules carry structure on a poster grid, so they are heavy enough to be seen from across a room.
- `--display-case: uppercase`: display sizes are capitals, as poster type is. It is a style, so the words stay typed in sentence case for a screen reader, and the browser applies the document's `lang` when it raises them (a dotted capital İ in Turkish).
- `--pattern`: a halftone, light and dark versions, for the texture of a printed block behind display type, never under running text.
- `--ornament`: three stars for a marquee, the one decoration a festival poster earns.
- `--logo`, `--logo-on-primary` and `--logo-dark`: the mark on newsprint, in one colour (white, or ink on the dark scheme's lifted blocks), and in lifted inks on the dark ground.
- `--motion-enter`: one slap into place in 420 ms, because motion 1 allows an arrival and nothing more; `--motion-ambient: none`, because a programme is read and nothing on it should keep moving.
- Scale ratio 1.25 from a 17 px body, because tempo 3 needs a long scale and a major third reaches 64 px with a step for every heading level.
- Waives D-15: the two stops of `--gradient-brand` and `--gradient-accent` are red and cobalt, far apart in hue, but they meet on a hard edge with nothing blended between them: two inks printed side by side, which is the calling card, not a gradient across hues.
- Waives D-41: the shadows are solid ink at full strength rather than low-opacity shade, because the Temperament's printed depth is a block set off the page; they keep one direction and three depths, and print drops them.
- Waives D-14: the stance is bold, so the red covers more than a tenth of a first screen as a block; its jobs stay links, the split and the headline figure, and no other element is red.
- Rejected: an ink-black ground with fluorescent type in a single grotesque and a free, collage-like composition, because a programme must print, and a dark ground prints as slabs of toner.
- Rejected: wood type, a slab serif in two colours on cream, centred like an old playbill, because centring breaks on a long programme and the look reads as nostalgia, not as this year's festival.
