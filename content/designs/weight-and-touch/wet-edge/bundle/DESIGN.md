---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Wet Edge
description: A paint maker's lilac board and thick cobalt enamel, for color cards, room sheets and mixing cards. The poster's cover is paint poured over itself in glossy folds beside the design's own name, and a thread of it can be pulled out until it snaps. For anybody who sells color and has to say how much of it to buy.
colors:
  primary: "#040b9b"
  on-primary: "#ffffff"
  secondary: "#86208e"
  on-secondary: "#ffffff"
  tertiary: "#7d4300"
  neutral: "#5e526d"
  surface: "#f2eaf7"
  on-surface: "#1c1a22"
  surface-variant: "#e2d0ee"
  on-surface-variant: "#463856"
  outline: "#756586"
  error: "#a00d29"
  band: "#c98be0"
  on-band: "#1c0b3e"
  dark:
    primary: "#c9a2e6"
    on-primary: "#34074a"
    secondary: "#a7b2f0"
    on-secondary: "#0b1160"
    tertiary: "#f0b266"
    neutral: "#a99abb"
    surface: "#231930"
    on-surface: "#f1ebf6"
    surface-variant: "#372a48"
    on-surface-variant: "#cfc0de"
    outline: "#9a8aac"
    error: "#ffa1a8"
    band: "#7d3d99"
    on-band: "#ffffff"
typography:
  display-lg:
    fontFamily: Bikeshed Wet Edge Display, sans-serif
    fontSize: 42px
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: -0.02em
  display-md:
    fontFamily: Bikeshed Wet Edge Display, sans-serif
    fontSize: 35px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.015em
  display-sm:
    fontFamily: Bikeshed Wet Edge Display, sans-serif
    fontSize: 29px
    fontWeight: 400
    lineHeight: 1.12
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Wet Edge Display, sans-serif
    fontSize: 29px
    fontWeight: 400
    lineHeight: 1.15
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Bikeshed Wet Edge Display, sans-serif
    fontSize: 24px
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Bikeshed Wet Edge Display, sans-serif
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.25
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Wet Edge Text, sans-serif
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Wet Edge Text, sans-serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Wet Edge Text, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.45
    letterSpacing: 0em
  body-lg:
    fontFamily: Bikeshed Wet Edge Text, sans-serif
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Wet Edge Text, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Wet Edge Text, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Wet Edge Text, sans-serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  label-md:
    fontFamily: Bikeshed Wet Edge Text, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  label-sm:
    fontFamily: Bikeshed Wet Edge Text, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
rounded:
  sm: 6px
  md: 12px
  lg: 20px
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
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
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
    height: 48px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 16px
    height: 48px
  link:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.body-md}"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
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
  caption:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.body-sm}"
  badge:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.primary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.sm}"
    padding: 8px
  status-done:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
    typography: "{typography.label-md}"
  highlight:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.tertiary}"
    typography: "{typography.title-md}"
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

**Purpose.** Colour is sold by the can and judged on the wall, a week later, by somebody who has forgotten what it was called. Wet Edge makes the papers that go home with the paint: what each colour is good for, how much a room takes, what went into the can. The reader should be able to buy once and buy the same again.

**Temperament.** Density 3, tempo 3, motion 3. Two strong colours, wide soft letters, plenty of flat lilac between them. The paint on the poster stretches when it is pulled and runs back by itself; everything else holds still.

**Stance.** Bold: covers, title slides, mastheads and social cards are a board painted lilac, with near-black plum type and cobalt enamel coming in over the edge. Inside, papers are nearly white on the palest lilac, and deep cobalt is kept for what you can press.

**Calling card.** Thick cobalt enamel folding on itself. On the poster it is poured in from above, sharp in the last fold and melted flat in the first, with veins of lilac drawn out along it. In a document it lies in the top-right corner of the cover in `--pattern`, and one stroke of the brush, dry where it lifts, runs under a title in `--ornament`.

A wet edge is the last few inches of a wall that has just been painted. While it is wet the next stroke melts into it; once it dries, the join shows for good. The poster's paint keeps to the same rule: the older a fold is, the more it has run into the one below.

Headings are in Bikeshed Wet Edge Display, a renamed subset of Chango, one fat weight, wide and soft at every corner, as if it had been poured. The text is Bikeshed Wet Edge Text, a renamed subset of DM Sans, low and plain, with figures that line up in a column.

The sample logo is two strokes of the brush, the second laid into the first while it is wet. It names nobody, so a shop can wear it until it has a mark of its own.

## Colors

The colours are one paint on one board: cobalt on lilac, with a plum dark enough to read.

- **Band, lilac `#c98be0`, and on-band `#1c0b3e`:** every cover, title slide, masthead and social card; 7.1:1. By night `#7d3d99`, the same board with the lamps down, with white type at 7.0:1.
- **Primary, deep cobalt `#040b9b`:** links, the one action, how much to buy; 11.7:1 on the surface. By night the lilac of the board, `#c9a2e6`.
- **Secondary, violet `#86208e`:** a second action, a chart's second series. By night a pale cobalt, `#a7b2f0`.
- **Tertiary, varnish brown `#7d4300`:** a chart's third series, and the thing to do today. By night `#f0b266`.
- **Outline `#756586`:** rules in a table and field edges, 4.5:1. By night `#9a8aac`.
- **Neutral `#5e526d`:** list markers, chart axes and icons. By night `#a99abb`.
- **Surface `#f2eaf7` and on-surface `#1c1a22`:** the palest lilac, and a violet-black ink. By night `#231930` and `#f1ebf6`.
- **Surface-variant `#e2d0ee` and on-surface-variant `#463856`:** table heads, quiet panels and secondary text. By night `#372a48` and `#cfc0de`.
- **Error `#a00d29`:** errors, always with the word. By night `#ffa1a8`.

The bright cobalt of the enamel is `#1f35d6`. It is drawn, never typed: the type is a deeper blue. The colours on a color card are goods, not part of the palette. For charts, use cobalt, violet and brown, then the neutral, then hatching, and label the parts directly. A quantity is a ramp from the pale panel to cobalt.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 14.7:1 | 14.3:1 |
| on-surface-variant on surface | 9.1:1 | 9.8:1 |
| primary on surface (links) | 11.7:1 | 7.8:1 |
| on-primary on primary | 13.8:1 | 7.7:1 |
| on-band on band | 7.1:1 | 7.0:1 |
| error on surface | 6.9:1 | 8.7:1 |

## Typography

Scale ratio 1.2 from a 17 px body: 20, 24, 29, 35 and 42 px, with 14 and 13 px below.

- **Display, 42, 35 and 29 px:** a cover's title, the name of a colour, how much to buy.
- **Headline, 29, 24 and 20 px:** a section, a price.
- **Title, 20, 17 and 14 px at 700:** in the text face, for a name on a card or a line of a sum.
- **Body, 20, 17 and 14 px at 400:** 17 px at 1.55 is the reading size; 20 px for a lede; 14 px for notes.
- **Label, 17, 14 and 13 px at 700:** buttons, table heads and a badge.

The display face is very wide, so the scale climbs slowly and a heading should be six words or fewer. It has one weight, 400, which is already very heavy: never ask for bold. The text face runs from 400 to 700, with an italic at 400. In print body is 10.5 pt and the smallest label 8.5 pt.

## Layout

A 12-column grid, 1120 px wide with 24 px gutters and margins of at least 24 px; one column with 16 px margins on a phone. Prose keeps to about 68 characters a line. A room sheet is one US Letter page with 0.75 in margins; a mixing card is half of one. A deck is 16:9 with one idea a slide.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 28 px, xl 48 px. A heading takes the left half and what it means takes the right. Give a colour room: a swatch is never smaller than 84 px high, because a small one lies about how strong it is. At 320 px the display sizes step down one level, and a sum goes under its drawing.

## Elevation & Depth

Papers lie close to the board: a card has `--shadow-1`, a sheet `--shadow-2`, and `--shadow-3` is for a mixing card or a dialog. All are soft and violet, the colour a shade has on lilac. The enamel is the only glossy thing here. Nothing else gets a highlight.

The **surface** is one flat colour. A painted wall has no gradient in it.

## Shapes

Corners are sm 6 px, md 12 px for buttons and panels, and lg 20 px for a sheet or a card, soft as the letters are. The bar on a mixing card is round at both ends. A swatch has no corners at all, because a brush leaves none.

The **pattern** is a stream of enamel lying in folds, in a cover's top-right corner, inside the last 208 px of its 1600 px tile both ways. It is drawn for the lilac; on a pale page use the ornament. The **ornament** is one brush stroke, and it goes under a title once a page.

## Motion & Micro-interaction

A section slides 8 px from the left and stops in 300 ms, once; `--motion-ambient` is `none`.

The poster's enamel can be pulled. Press on it and move, and the folds are pushed about; pull past their edge and a thread comes away, thinner the farther it goes; past its length it snaps, a drop is left behind, and both run back into the folds. Let go early and the same happens by itself. It is still within three seconds of the last touch. From the keyboard, Space or Enter pulls a thread and the left and right arrows choose the side, where the picture is wide enough to show both. At rest nothing is running. With reduced motion, without a script or on a slow device the paint is a picture of itself, and print shows the same.

Everything else uses the motion tokens: 140 ms for a state change, 300 ms for something arriving, 200 ms for it leaving.

## Voice & Content Strategy

Wet Edge writes as the person at the paint counter talks while the machine shakes your can. `VOICE.md` holds the detail:

- **Tone:** quick, frank, a little amused.
- **Colours:** a name from a street or a kitchen, then the room it is good in.
- **Quantities:** what the walls come to, how many coats, what to buy, what is left.
- **Mixing:** fluid ounces and 48ths, never "a touch".
- **Prices:** each can, then the sum.
- **Never:** a feeling that a colour will give you.

## Components

- **Pour:** cobalt enamel lying in folds, for the top of a page. It is whole as a picture, and a thread can be pulled from it when its script runs: `@components/pour/pour.html`
- **Color card:** four to twelve colours brushed out, each with the room it is good in and how much light it gives back: `@components/color-card/color-card.html`
- **Room sheet:** the walls of a room laid flat, the sum and what to buy: `@components/room-sheet/room-sheet.html`
- **Mixing card:** what went into the can, for a gallon and for a quart: `@components/mixing-card/mixing-card.html`
- **Buttons:** cobalt `button-primary` and violet `button-secondary`, both with white type by day and near-black by night; label-lg, md corners, 48 px high. One primary action a page. On the lilac a button is plum with white type.
- **Link:** cobalt, underlined; lilac by night.
- **Card:** a raised near-white with `--shadow-1`, lg corners and no border.
- **Callout:** surface-variant with md corners, for a note such as "It dries a shade darker than it pours".
- **Table:** `table-header` in label-md on surface-variant; rows ruled 1 px in the outline colour; sums right-aligned.
- **Divider:** a 2 px rule, or the brush stroke between two parts of a page.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** label-sm in cobalt on surface-variant, for a status such as Mixed.
- **Status done:** label-md in violet beside Collected, always with the word.
- **Highlight:** title-md in brown, for the thing to do today.
- **Icon:** neutral, line-drawn at text size; never a roller, a bucket or a splash.
- **Error text:** the error colour, saying what is wrong and what to do.
- **Code:** the reader's monospace on surface-variant.

## Do's and Don'ts

- Do brush a colour out before you print it on a card.
- Do say what a colour is good for, and where it is not.
- Do show the sum, with the door and the windows taken off.
- Do keep one strong colour to a page. Cobalt has it already.
- Don't draw drips, splashes, rollers or rainbows. One pour is enough.
- Don't set type in the enamel's own bright cobalt, or lay a paragraph over the folds.
- Don't set the display face below 20 px or in long lines. It is too wide to read fast.
- Don't write "timeless", "calming" or "a pop of color".

## Decisions

- The calling card is paint that has just been poured, because nobody who has watched it fold has ever looked away (Purpose, D-05, D-10).
- The name stands clear of the paint, so every letter can be read and a pulled thread still reaches it.
- The stream comes in over the top edge, and most folds turn out of sight on the right, so it is a corner of a big pour and not a small one on a plate (D-51, D-77).
- The band is lilac, `#c98be0`. A paint maker could choose any colour, and cobalt looks bluest on this one (D-17).
- The poster's own cover stays lilac by night, because its picture was lit for it. A document's cover goes down to `#7d3d99`.
- Old folds are blurred and new ones are sharp. That is what makes it thick paint and not a rope.
- The veins are thin and only two. A third colour made it look like a sweet.
- A thread is pulled, not poked. Paint gives way sideways, and a finger that moves up or down still scrolls the page (D-43).
- A thread snaps at a little over half the height of the picture. Shorter felt like rubber, longer never felt like letting go.
- It ends exactly where the picture has it, so the picture can take over without a jump (D-43, Temperament).
- A swatch is brushed out with a ragged end. A square chip shows the colour and hides how it goes on.
- The walls of a room are drawn end to end and to scale. A plan from above would leave out their height, which is half the sum.
- The mixing card counts in fluid ounces and 48ths, as many tinting machines in the United States do, and every gallon figure divides by four so the quart is exact (D-56).
- Cobalt is the accent by day and lilac by night, because each is the colour that stands out against its own ground (D-14, D-67).
- The ground is `#f2eaf7`, the board's own colour with most of the pigment out (D-13, D-83).
- Chango over DM Sans: one looks poured, and the other keeps out of its way (D-21).
- The scale ratio is 1.2 from a 17 px body, because the headings are half as wide again as most (D-24).
- The pour is `--pattern` and the stroke is `--ornament`: a cover gets the can, a page gets the brush (D-39).
- Shadows are violet and soft. `--surface-raised` is nearly white, so a card needs no line (D-35, D-41).
- `--initial-letter` is `normal`: a formula has no drop cap. `--motion-enter` is 8 px from the left, once (D-42).
- Farrow Lane Color, its paints, prices and customers are invented. The room's sum is worked out from the measurements on the sheet, at 380 square feet to the gallon (D-56).
- Rejected: a fan of every colour in the shop on the cover. Next to seven others, cobalt is only one of eight.
- Rejected: folds that get narrower toward the top. It was ice cream.
- Rejected: a dripping edge along the top of each page. It belongs to a haunted house.
