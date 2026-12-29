---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Kingpin
description: A bowling alley's mint wall, white pins and maple, for score sheets, league tables and party bookings. The poster's cover is a rack of ten standing at the end of the design's own name, and a ball rolled at them knocks them down by their real weight. For anybody who runs a place people come to for the evening and keeps the score.
colors:
  primary: "#62081d"
  on-primary: "#ffffff"
  secondary: "#0c5846"
  on-secondary: "#ffffff"
  tertiary: "#75470a"
  neutral: "#566b62"
  surface: "#ecfaf3"
  on-surface: "#16211d"
  surface-variant: "#c9ecdb"
  on-surface-variant: "#31493f"
  outline: "#5f7d71"
  error: "#a80f1b"
  band: "#7fcfae"
  on-band: "#43101f"
  dark:
    primary: "#ff9db4"
    on-primary: "#3d0618"
    secondary: "#8fdcc0"
    on-secondary: "#04261d"
    tertiary: "#efbd76"
    neutral: "#8fa89d"
    surface: "#0e201a"
    on-surface: "#e6f5ee"
    surface-variant: "#1f3d33"
    on-surface-variant: "#b3d2c5"
    outline: "#789a8c"
    error: "#ffa39b"
    band: "#2c7259"
    on-band: "#f4fffa"
typography:
  display-lg:
    fontFamily: Bikeshed Kingpin Display, sans-serif
    fontSize: 56px
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: -0.01em
  display-md:
    fontFamily: Bikeshed Kingpin Display, sans-serif
    fontSize: 49px
    fontWeight: 400
    lineHeight: 1.06
    letterSpacing: -0.01em
  display-sm:
    fontFamily: Bikeshed Kingpin Display, sans-serif
    fontSize: 37px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Kingpin Display, sans-serif
    fontSize: 32px
    fontWeight: 400
    lineHeight: 1.12
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Bikeshed Kingpin Display, sans-serif
    fontSize: 28px
    fontWeight: 400
    lineHeight: 1.15
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Bikeshed Kingpin Display, sans-serif
    fontSize: 21px
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Kingpin Text, Verdana, sans-serif
    fontSize: 21px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Kingpin Text, Verdana, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Kingpin Text, Verdana, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.45
    letterSpacing: 0em
  body-lg:
    fontFamily: Bikeshed Kingpin Text, Verdana, sans-serif
    fontSize: 21px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Kingpin Text, Verdana, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Kingpin Text, Verdana, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Kingpin Text, Verdana, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  label-md:
    fontFamily: Bikeshed Kingpin Text, Verdana, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  label-sm:
    fontFamily: Bikeshed Kingpin Text, Verdana, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
rounded:
  sm: 2px
  md: 6px
  lg: 10px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 28px
  xl: 44px
motion:
  state-change:
    duration: 120ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 280ms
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

**Purpose.** People remember an evening at a bowling alley by a number and by who was laughing. Kingpin makes the papers for both: the score somebody takes home, the league table on the wall, the note that says a seven-year-old's shoes are waiting. The reader should want to come back on Friday.

**Temperament.** Density 2, tempo 3, motion 2. Tall narrow headings, big totals, plain tables; the pins on the poster fall when a ball is rolled at them, and nothing else in the design moves by itself.

**Stance.** Bold: covers, title slides, mastheads and social cards are the mint of the wall behind the pins, with ten pins on their spots in one corner and wine-coloured type. Inside, pages are the palest mint, and the dark red of the ball is kept for what you can press and what was won.

**Calling card.** Ten pins on their spots. On the poster they stand on polished maple at the end of the name, as if they were its last letters, and a ball knocks them down. Seen from above they are the triangle in a cover's top-right corner in `--pattern`, and the sample logo. The two red bands round a pin's neck run under a title in `--ornament`.

A pin is fifteen inches tall and weighs about three and a half pounds. It stands on a foot two inches wide, so it wants to fall, and most of a strike is pins knocking down pins. The poster lets that happen with the sizes and weights the game's rules give, and it is different every time you roll.

Headings are in Bikeshed Kingpin Display, a renamed subset of League Gothic, as tall and narrow as the pins it stands beside. The text is Bikeshed Kingpin Text, a renamed subset of Merriweather Sans, broad and friendly, with figures that line up in a column.

The sample logo is the end of a lane with the ten spots on it, the first one red. It names nobody, so an alley can wear it until it has a mark of its own.

## Colors

The colours are the hall's: a mint wall, a wine-red ball, a dark green and the brown of old maple.

- **Band, wall mint `#7fcfae`, and on-band `#43101f`:** every cover, title slide, masthead and social card; 8.6:1. By night `#2c7259`, the same wall with the hall lights down, with near-white type at 5.6:1.
- **Primary, ball red `#62081d`:** links, the one action, a strike; 12.4:1 on the surface. By night `#ff9db4`.
- **Secondary, hall green `#0c5846`:** a second action, and a chart's second series. By night `#8fdcc0`.
- **Tertiary, maple `#75470a`:** a chart's third series, and the thing to do today. By night `#efbd76`.
- **Outline `#5f7d71`:** the boxes of a score sheet, rules and field edges, 4.2:1. By night `#789a8c`.
- **Neutral `#566b62`:** list markers, chart axes and icons. By night `#8fa89d`.
- **Surface `#ecfaf3` and on-surface `#16211d`:** the palest mint, and a green-black ink. By night `#0e201a` and `#e6f5ee`.
- **Surface-variant `#c9ecdb` and on-surface-variant `#31493f`:** table heads, quiet panels and secondary text. By night `#1f3d33` and `#b3d2c5`.
- **Error `#a80f1b`:** errors, always with the word. By night `#ffa39b`.

Maple, the white of a pin and the bright red of its bands are drawn, never typed. For charts, use ball red, hall green and maple brown, then the neutral, then hatching, and label the parts directly. A quantity is a ramp from the pale panel to hall green.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 15.4:1 | 15.0:1 |
| on-surface-variant on surface | 9.1:1 | 10.4:1 |
| primary on surface (links) | 12.4:1 | 8.7:1 |
| on-primary on primary | 13.4:1 | 8.7:1 |
| on-band on band | 8.6:1 | 5.6:1 |
| error on surface | 7.1:1 | 8.8:1 |

## Typography

Scale ratio 1.15 from a 16 px body: a small step, taken two and three at a time. The display face is so narrow that it needs the size, and is set at 21, 28, 32, 37, 49 and 56 px. The text face keeps to 21, 16, 14 and 13 px.

- **Display, 56, 49 and 37 px:** a cover's title, a winner's name, a total.
- **Headline, 32, 28 and 21 px:** a sheet's title, the running score in a frame, the sum at the foot of a bill.
- **Title, 21, 16 and 14 px at 700:** in the text face, for a team, a bowler or a line that has to be found again.
- **Body, 21, 16 and 14 px at 400:** 16 px at 1.6 is the reading size; 21 px for a lede; 14 px for notes.
- **Label, 16, 14 and 13 px at 700:** buttons, table heads and a badge.

The display face has one weight and no italic: never ask for either. Set it in sentence case; capitals are for the name of a place on a cover, where they stand on a line with nothing hanging below it. The text face runs from 400 to 700, with an italic at 400. In print body is 10.5 pt and the smallest label 8.5 pt.

## Layout

A 12-column grid, 1120 px wide with 24 px gutters and margins of at least 24 px; one column with 16 px margins on a phone. Prose keeps to about 68 characters a line. A score sheet, a league table and a booking are each one US Letter page with 0.75 in margins. A deck is 16:9 with one idea a slide.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 28 px, xl 44 px. Things stand on a line: a row of big figures shares a baseline, and a picture stands on the foot of its block and never floats in it. At 320 px the display sizes step down one level, and a score sheet folds to five frames over five.

## Elevation & Depth

Paper lies on the counter: a card has `--shadow-1`, a sheet `--shadow-2`, and `--shadow-3` is for a dialog. All are short, green-black and fall straight down. The pins and the floor carry their own light, from a long lamp above and to the left. Give a thing a line round it or a shade under it, not both.

The **surface gradient** behind every sheet is one pale mint, a little lighter toward its foot.

## Shapes

Corners are sm 2 px for a box in a table, md 6 px for buttons and sheets, and lg 10 px for a dialog. A frame on a score sheet has square corners, because it is ruled. Only a ball is round.

The **pattern** is ten pins on their spots, seen from straight above, in a cover's top-right corner, inside the last 208 px of its 1600 px tile both ways. The first pin points down the page, toward the reader. It is drawn for the mint; on a pale page use the ornament. The **ornament** is two red bands, bent as they are round a neck, and it goes under a title once a page.

## Motion & Micro-interaction

A section comes up 8 px and stops in 280 ms, once; `--motion-ambient` is `none`.

The poster's pins answer a ball. Press where it should go, or flick it to send it harder; it rolls, the pins fall by their own weight and against each other, and after three seconds ten more are set down on the spots. The whole turn takes less than five seconds. From the keyboard, Space or Enter rolls it and the left and right arrows change where. At rest nothing is running. With reduced motion, without a script or on a slow device the pins stand still, and print shows them whole.

Everything else uses the motion tokens: 120 ms for a state change, 280 ms for something arriving, 200 ms for it leaving.

## Voice & Content Strategy

Kingpin writes as the person at the shoe counter talks: quick, cheerful, and on the side of whoever is losing. `VOICE.md` holds the detail:

- **Tone:** warm and brisk. It is somebody's night out.
- **People:** first names on a score sheet, and the name a team chose for itself, however bad.
- **Scores:** the number first, then the story of it.
- **Times:** 7 pm, lanes 3 and 4.
- **Prices:** what each costs and how many, then the sum: 11 pairs of shoes at $4, $44.
- **Never:** a joke about somebody's low score.

## Components

- **Lane:** ten pins on a varnished floor against the mint wall, for the top of a page. It is whole as a picture, and a ball can be rolled at the pins when its script runs: `@components/lane/lane.html`
- **Score sheet:** up to six bowlers and ten frames, a strike as a filled square and a spare as half of one, with the running score: `@components/score-sheet/score-sheet.html`
- **League table:** each team's points as a ball on its way down a lane: `@components/league-table/league-table.html`
- **Party booking:** whose day it is, the shoes that are waiting by size, and what it comes to: `@components/party-booking/party-booking.html`
- **Buttons:** ball-red `button-primary` and green `button-secondary`, both with white type by day and near-black by night; label-lg, md corners, 48 px high. One primary action a page. On the mint a button is the red one.
- **Link:** ball red, underlined; pink by night.
- **Card:** a raised near-white with `--shadow-1`, md corners and no border.
- **Callout:** surface-variant with md corners, for a note such as "Send socks".
- **Table:** `table-header` in label-md on surface-variant; rows ruled 1 px in the outline colour; sums right-aligned.
- **Divider:** a 2 px rule, or the two red bands between two parts of a page.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** label-sm in ball red on surface-variant, for a status such as Booked.
- **Status done:** label-md in green beside Paid, always with the word.
- **Highlight:** title-md in maple brown, for the thing to do today.
- **Icon:** neutral, line-drawn at text size; never a pin with a face or a ball with flames.
- **Error text:** the error colour, saying what is wrong and what to do.
- **Code:** the reader's monospace on surface-variant.

## Do's and Don'ts

- Do stand things on a line, as pins stand on a floor.
- Do put the running score in every frame, and check it.
- Do use the names people gave themselves.
- Do say how far a number has come and how far there was to go.
- Don't put a strike where there was a spare. Somebody will notice.
- Don't set type in maple, white or the red of the bands. They are materials here.
- Don't tip a pin in a drawing. They stand, or they are knocked down on the poster by a ball.
- Don't write "fun for all the family", "strike a deal" or any other pun on the game.

## Decisions

- The calling card is ten pins on their spots, because the triangle is the one shape everybody in the building is looking at (Purpose, D-05, D-10).
- The name stands on the floor beside the pins, in capitals as tall and narrow as they are, so that the word and the rack read as one row (D-51, D-77). The varnish shows both of them upside down.
- The band is a wall mint, `#7fcfae`. Bowling is usually sold in red, blue and neon; a pale wall lets white pins be the brightest thing in the room (D-17).
- The poster's own cover keeps its daylight mint by night, because its picture is lit for it. A document's cover goes down to `#2c7259`.
- The accent is the ball's dark red and not the red of the bands, which measures too low on mint and is kept for drawing (D-14, D-67).
- The pins fall by the sizes and weights the rules give. A strike that was played like a film would be the same every time, and people would press once.
- A new rack is set down three seconds after the throw, so the page is never left with its pins on the floor (D-43, Temperament).
- A strike is a filled square and a spare is half of one, as they were on paper, with the X and the stroke still there to be read aloud.
- The league's lane is as long as the points there were to win and not as long as the leader's, so the ball says how good a season it is and not only who is ahead.
- The ground is `#ecfaf3`, a tint of the wall (D-13, D-83).
- League Gothic over Merriweather Sans: one is a pin and the other is a shoe. The first is narrow enough to be set large in a frame 60 px wide, and the second is broad enough to be read at the counter (D-21).
- The scale ratio is 1.15 with steps skipped, because League Gothic at 28 px takes no more room than the text at 16, and the two need sizes of their own on one scale (D-24).
- The ten pins are `--pattern` and the bands are `--ornament`: a cover gets the rack, a page gets the stripes (D-39).
- Shadows are green-black, short and straight down. `--surface-raised` is a step lighter than the ground, so a card needs no line (D-35, D-41).
- `--initial-letter` is `normal`: a score sheet has no drop cap. `--motion-enter` is a rise of 8 px, once (D-42).
- Elm Street Lanes, its bowlers, its teams and every score here are invented, and the scores add up by the rules of the game (D-56).
- Rejected: a script sign, a star and a burst of neon on black. It is a costume from one decade, and most alleys are still open in this one.
- Rejected: a single pin with a smile. It would be a mascot, and the people should be the ones having a good time.
