---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Spinnaker
description: A sail loft's pale sky, orange and white cloth and navy tape, for measurement sheets, repair tickets and price lists. The poster's cover is one striped sail full of wind above the design's own name, and the pointer is the wind that moves it. For anybody who makes a thing to measure and stands behind it when it comes back.
colors:
  primary: "#0d0f6b"
  on-primary: "#ffffff"
  secondary: "#a63208"
  tertiary: "#6b5200"
  neutral: "#4a5e72"
  surface: "#e4eff8"
  on-surface: "#181e27"
  surface-variant: "#cbe2f4"
  on-surface-variant: "#33465a"
  outline: "#5f7488"
  error: "#a80f1b"
  band: "#bfe3ff"
  on-band: "#0d2060"
  on-secondary: "#ffffff"
  dark:
    primary: "#ff8f4f"
    on-primary: "#3a1300"
    secondary: "#a9c6ff"
    on-secondary: "#0a1c4a"
    tertiary: "#ecc55f"
    neutral: "#8ea3b8"
    surface: "#0f2032"
    on-surface: "#e6f0fa"
    surface-variant: "#20374f"
    on-surface-variant: "#b9cde0"
    outline: "#7d95ad"
    error: "#ffa39b"
    band: "#2a6fa8"
    on-band: "#ffffff"
typography:
  display-lg:
    fontFamily: Bikeshed Spinnaker Display, sans-serif
    fontSize: 52px
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: -0.015em
  display-md:
    fontFamily: Bikeshed Spinnaker Display, sans-serif
    fontSize: 42px
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: -0.01em
  display-sm:
    fontFamily: Bikeshed Spinnaker Display, sans-serif
    fontSize: 33px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Spinnaker Display, sans-serif
    fontSize: 33px
    fontWeight: 400
    lineHeight: 1.15
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Bikeshed Spinnaker Display, sans-serif
    fontSize: 27px
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Bikeshed Spinnaker Display, sans-serif
    fontSize: 21px
    fontWeight: 400
    lineHeight: 1.25
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Spinnaker Text, sans-serif
    fontSize: 21px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Spinnaker Text, sans-serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Spinnaker Text, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.45
    letterSpacing: 0em
  body-lg:
    fontFamily: Bikeshed Spinnaker Text, sans-serif
    fontSize: 21px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Spinnaker Text, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Spinnaker Text, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Spinnaker Text, sans-serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  label-md:
    fontFamily: Bikeshed Spinnaker Text, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  label-sm:
    fontFamily: Bikeshed Spinnaker Text, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
rounded:
  sm: 4px
  md: 10px
  lg: 18px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 28px
  xl: 44px
motion:
  state-change:
    duration: 140ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 320ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 220ms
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

**Purpose.** A sail is ordered by letter, cut on a floor and judged in the first good breeze, by someone who cannot see how it was made. Spinnaker makes the papers that go with it: what was measured, what was mended, what it costs. The reader should be able to check the maker's work with a tape.

**Temperament.** Density 2, tempo 3, motion 3. Open sky, a few strong shapes, plain words. The sail on the poster fills and flaps when the pointer blows on it, and settles by itself; everything else holds still.

**Stance.** Bold: covers, title slides, mastheads and social cards are a pale sky with navy type leaning into it and the corner of an orange sail. Inside, papers are cloth white on a paler sky, and navy is kept for what you can press.

**Calling card.** One orange and white sail, with a single yellow stripe. On the poster it hangs full of wind across the top of the page, held by two steel rings, and light comes through it. In a document its corner is in the top-right of the cover in `--pattern`, sewn layer on layer down to the ring, and the zigzag seam that joins its cloths runs under a title in `--ornament`.

A spinnaker is the big light sail that goes up in front when the wind is behind the boat. It is cut from narrow strips called gores, each wider in the middle than a flat sheet would need, and that is where the belly comes from. The poster's sail is cut the same way: its cloth is a net of points a little too wide for the gap it hangs in, and wind does the rest.

Headings are in Bikeshed Spinnaker Display, a renamed subset of Fugaz One, one heavy slanted weight that leans the way a boat does. The text is Bikeshed Spinnaker Text, a renamed subset of Source Sans 3, plain and open, with figures that line up in a column.

The sample logo is a full sail in three gores. It names nobody, so a loft can wear it until it has a mark of its own.

## Colors

The colours are a sail against the sky: blue, orange, and the navy of the tape along its edge.

- **Band, sky `#bfe3ff`, and on-band `#0d2060`:** every cover, title slide, masthead and social card; 11.2:1. By night `#2a6fa8`, the sky after sunset, with white type at 5.3:1.
- **Primary, tape navy `#0d0f6b`:** links, the one action, a length on a price list; 13.9:1 on the surface. By night the orange of the sail, `#ff8f4f`.
- **Secondary, sail orange `#a63208`:** a second action, a number on a repair, a chart's second series. By night `#a9c6ff`.
- **Tertiary, stripe yellow `#6b5200`, dark enough to read:** a chart's third series, and the thing to do today. By night `#ecc55f`.
- **Outline `#5f7488`:** rules in a list and field edges, 4.1:1. By night `#7d95ad`.
- **Neutral `#4a5e72`:** list markers, chart axes and icons. By night `#8ea3b8`.
- **Surface `#e4eff8` and on-surface `#181e27`:** a paler sky, and a blue-black ink. By night `#0f2032` and `#e6f0fa`.
- **Surface-variant `#cbe2f4` and on-surface-variant `#33465a`:** table heads, quiet panels and secondary text. By night `#20374f` and `#b9cde0`.
- **Error `#a80f1b`:** errors, always with the word. By night `#ffa39b`.

The bright orange, the white and the yellow of the cloth are drawn, never typed. For charts, use navy, sail orange and dark yellow, then the neutral, then hatching, and label the parts directly. A quantity is a ramp from the pale panel to navy.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 14.4:1 | 14.3:1 |
| on-surface-variant on surface | 8.3:1 | 10.1:1 |
| primary on surface (links) | 13.9:1 | 7.3:1 |
| on-primary on primary | 16.2:1 | 7.3:1 |
| on-band on band | 11.2:1 | 5.3:1 |
| error on surface | 6.5:1 | 8.6:1 |

## Typography

Scale ratio 1.25 from a 17 px body: 21, 27, 33, 42 and 52 px, with 14 and 13 px below.

- **Display, 52, 42 and 33 px:** a cover's title, a boat's name, an area or a total.
- **Headline, 33, 27 and 21 px:** a section, a letter on a drawing, a length of boat.
- **Title, 21, 17 and 14 px at 700:** in the text face, for a name, a measurement or a price.
- **Body, 21, 17 and 14 px at 400:** 17 px at 1.55 is the reading size; 21 px for a lede; 14 px for notes.
- **Label, 17, 14 and 13 px at 700:** buttons, table heads and a badge.

The display face has one weight and is slanted by nature: never ask for bold or italic, and never set it upright. Sentence case only, because its capitals fall over each other. The text face runs from 400 to 700, with an italic at 400. In print body is 10.5 pt and the smallest label 8.5 pt.

## Layout

A 12-column grid, 1120 px wide with 24 px gutters and margins of at least 24 px; one column with 16 px margins on a phone. Prose keeps to about 68 characters a line. A sail sheet and a price list are each one US Letter page with 0.75 in margins; a ticket is a third of one. A deck is 16:9 with one idea a slide.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 28 px, xl 44 px. Leave more air than you think you need: the sail is large because the page round it is empty. A drawing goes on the left with its measurements to the right of it. At 320 px the display sizes step down one level, and a drawing goes above its table.

## Elevation & Depth

Papers float a little: a card has `--shadow-1`, a sheet `--shadow-2`, and `--shadow-3` is for a ticket or a dialog. All are soft and blue, as shade is out of doors. The sail carries its own light, from a sun behind it and to the right, so nothing in front of it needs a shadow. Give a thing a line round it or a shade under it, not both.

The **surface gradient** behind every sheet is one pale sky, a little lighter toward its foot.

## Shapes

Corners are sm 4 px, md 10 px for buttons and panels, and lg 18 px for a sheet or a ticket: cloth is never cut to a sharp corner. The edges of the sail and its seams are curves with a purpose. Don't borrow them for boxes.

The **pattern** is the corner of a sail, in a cover's top-right corner, inside the last 208 px of its 1600 px tile both ways. It is drawn for the sky; on a pale page use the ornament. The **ornament** is two edges of cloth with a zigzag stitch between them, and it goes under a title once a page.

## Motion & Micro-interaction

A section comes down 8 px and settles in 320 ms, once; `--motion-ambient` is `none`.

The poster's sail answers the wind, and the pointer is the wind. Move it across the cloth and a gust goes with it; press, and the gust comes from behind; the button sends one along the whole sail. The cloth luffs, folds, shows light through two thicknesses, then fills again, and it is still about three seconds after the last touch. From the keyboard, Space or Enter does the same and the left and right arrows blow along it. At rest nothing is running. With reduced motion, without a script or on a slow device the sail is a picture of itself in a steady breeze, and print shows the same.

Everything else uses the motion tokens: 140 ms for a state change, 320 ms for something arriving, 220 ms for it leaving.

## Voice & Content Strategy

Spinnaker writes as a sailmaker talks across the counter: exact about inches, easy about everything else. `VOICE.md` holds the detail:

- **Tone:** calm, practical, a little dry.
- **Measurements:** feet and inches, 35 ft 11 in, and what was asked for beside what was cut.
- **Faults:** say it, say whether it matters, say what we do about it.
- **Boats:** by name, without "the": Wren, Kittiwake.
- **Prices:** what each costs and how much of it, then the sum: 22 feet at $2.50 a foot, $55.
- **Never:** a promise about the weather.

## Components

- **Sail:** an orange and white sail in a steady breeze, for the top of a page. It is whole as a picture, and can be blown about when its script runs: `@components/sail/sail.html`
- **Sail sheet:** the sail laid flat, a letter on each measurement, and what was asked for beside what was cut: `@components/sail-sheet/sail-sheet.html`
- **Repair ticket:** a tag with one to six numbered jobs and where each is on the sail: `@components/repair-ticket/repair-ticket.html`
- **Price list:** three things by the length of the boat, then the winter's work and when to order: `@components/price-list/price-list.html`
- **Buttons:** navy `button-primary` and orange `button-secondary`, both with white type by day and near-black by night; label-lg, md corners, 48 px high. One primary action a page. On the sky a button is the navy one.
- **Link:** navy, underlined; orange by night.
- **Card:** a raised cloth white with `--shadow-1`, lg corners and no border.
- **Callout:** surface-variant with md corners, for a note such as "Hoist it once in light air".
- **Table:** `table-header` in label-md on surface-variant; rows ruled 1 px in the outline colour; sums right-aligned.
- **Divider:** a 2 px rule, or the zigzag seam between two parts of a page.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** label-sm in navy on surface-variant, for a status such as Ready.
- **Status done:** label-md in orange beside Collected, always with the word.
- **Highlight:** title-md in dark yellow, for the thing to do today.
- **Icon:** neutral, line-drawn at text size; never an anchor, a wheel or a lighthouse.
- **Error text:** the error colour, saying what is wrong and what to do.
- **Code:** the reader's monospace on surface-variant.

## Do's and Don'ts

- Do put what was asked for beside what was made.
- Do letter a drawing, and use the same letters in the table.
- Do leave the sky empty.
- Do say when a thing will be ready, with the day.
- Don't use rope borders, knots, flags or stripes as decoration. One sail is enough.
- Don't set type in the bright orange, the white or the yellow of the cloth. They are materials here.
- Don't set the display face in capitals or below 20 px.
- Don't write "smooth sailing", "all hands" or any other phrase that has been to sea too often.

## Decisions

- The calling card is one sail, seen from in front with the sun behind it, because light through cloth is what people remember of it (Purpose, D-05, D-10).
- The sail is larger than the page. Its head is out of sight and both its lower corners are in it, so the page seems to hang from the sail and not the sail from the page (D-51, D-77).
- The band is a pale sky, `#bfe3ff`. Nautical design is usually navy with white; here the navy is the tape along an edge, and the sky has the room (D-17).
- The poster's own cover keeps its day by night, because its picture has the sun behind it. A document's cover goes down to `#2a6fa8`.
- Orange and white are the cloth, with one yellow gore off the middle. Without it the stripes are an awning.
- Navy is the accent by day and orange by night, because each is the colour that stands out against its own sky (D-14, D-67).
- The pointer needs no press, since wind has none. A finger blows by moving sideways, and up and down still scroll the page (D-43).
- A gust dies in under a second and the breeze takes three to put the sail back. It ends exactly where the picture has it, so the picture can take over without a jump (D-43, Temperament).
- The cloth lets light through as many times as it lies over itself, so a fold is darker than a face. That is what makes it nylon and not paper.
- A repair is a number on a drawing and the same number in a list. The owner can find the place on the real sail before paying for it.
- The ground is `#e4eff8`, a paler part of the same sky (D-13, D-83).
- Fugaz One over Source Sans 3: one leans and the other stands up straight. The first is a name on a hull, and the second has to be read off a card by somebody with wet hands (D-21).
- The scale ratio is 1.25 from a 17 px body, a size up from usual, because these papers are read at arm's length on a cutting floor (D-24).
- The sail's corner is `--pattern` and the seam is `--ornament`: a cover gets the cloth, a page gets the stitch (D-39).
- Shadows are blue and soft. `--surface-raised` is nearly white, so a card needs no line (D-35, D-41).
- `--initial-letter` is `normal`: a repair ticket has no drop cap. `--motion-enter` is 8 px downward, once (D-42).
- Pell and Ostrom, their customers, boats and prices are invented. The area is worked out by the usual rule for a spinnaker, from the lengths on the sheet (D-56).
- Rejected: a blue sea along the foot of the cover. The sail has the sky to itself.
- Rejected: hoops, ropes and a ship's wheel for the drawings. They belong to a restaurant by the harbor.
