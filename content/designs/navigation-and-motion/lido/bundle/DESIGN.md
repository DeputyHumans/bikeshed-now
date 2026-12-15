---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Lido
description: An open-air swimming pool by the sea. Covers are pool aqua under a row of painted changing-cubicle doors, the week is drawn as swimming lanes with rope between them, and the menu opens by sliding the whole page aside from the water underneath. For season passes, timetables, the board by the gate and swim club notices.
colors:
  primary: "#1c1a86"
  on-primary: "#ffffff"
  secondary: "#c93a17"
  on-secondary: "#ffffff"
  tertiary: "#176a72"
  neutral: "#68777d"
  surface: "#edfbfa"
  on-surface: "#1c2028"
  surface-variant: "#d1efec"
  on-surface-variant: "#49545d"
  outline: "#528b8e"
  error: "#b3201a"
  band: "#85e0d2"
  on-band: "#11164d"
  buoy: "#f2b632"
  on-buoy: "#11164d"
  water: "#0d6c75"
  on-water: "#ffffff"
  paving: "#f0e2c6"
  dark:
    primary: "#7df1cb"
    on-primary: "#05202c"
    secondary: "#ff9c7c"
    on-secondary: "#05202c"
    tertiary: "#f2c65a"
    neutral: "#789198"
    surface: "#05202c"
    on-surface: "#e3eeee"
    surface-variant: "#11323f"
    on-surface-variant: "#a9c0c2"
    outline: "#4c7e84"
    error: "#ff9d90"
    band: "#115158"
    on-band: "#eefaf8"
    buoy: "#e0a526"
    on-buoy: "#11164d"
    water: "#0a3d49"
    on-water: "#ffffff"
    paving: "#33403f"
typography:
  display-lg:
    fontFamily: Bikeshed Lido Display, Arial, sans-serif
    fontSize: 64px
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: -0.02em
  display-md:
    fontFamily: Bikeshed Lido Display, Arial, sans-serif
    fontSize: 52px
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: -0.015em
  display-sm:
    fontFamily: Bikeshed Lido Display, Arial, sans-serif
    fontSize: 42px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Lido Display, Arial, sans-serif
    fontSize: 33px
    fontWeight: 400
    lineHeight: 1.15
    letterSpacing: -0.005em
  headline-md:
    fontFamily: Bikeshed Lido Display, Arial, sans-serif
    fontSize: 27px
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: 0em
  headline-sm:
    fontFamily: Bikeshed Lido Display, Arial, sans-serif
    fontSize: 21px
    fontWeight: 400
    lineHeight: 1.28
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Lido Text, Arial, sans-serif
    fontSize: 21px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: -0.005em
  title-md:
    fontFamily: Bikeshed Lido Text, Arial, sans-serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Lido Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  body-lg:
    fontFamily: Bikeshed Lido Text, Arial, sans-serif
    fontSize: 21px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Lido Text, Arial, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Lido Text, Arial, sans-serif
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Lido Text, Arial, sans-serif
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0em
  label-md:
    fontFamily: Bikeshed Lido Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.005em
  label-sm:
    fontFamily: Bikeshed Lido Text, Arial, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.01em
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
  xl: 64px
motion:
  state-change:
    duration: 140ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 520ms
    timingFunction: cubic-bezier(0.6, 0, 0.2, 1)
  surface-exit:
    duration: 380ms
    timingFunction: cubic-bezier(0.6, 0, 0.4, 1)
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
    padding: 32px
  callout:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 16px
  drawer:
    backgroundColor: "{colors.water}"
    textColor: "{colors.on-water}"
    typography: "{typography.headline-lg}"
  door-yellow:
    backgroundColor: "{colors.buoy}"
    textColor: "{colors.on-buoy}"
    typography: "{typography.display-sm}"
  paving:
    backgroundColor: "{colors.paving}"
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
    padding: 4px
  status-done:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.tertiary}"
    typography: "{typography.label-md}"
  highlight:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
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

**Purpose.** For the paperwork of an open-air pool by the sea, and the swimmers who carry it. It is the season pass in a wet pocket, the week's timetable taped inside a locker and the board by the gate that gives the water's temperature. All of it has to bring back six in the morning: flat water, seen first between two rows of painted doors.

**Temperament.** Density 2, tempo 3, motion 2. Big painted words and figures that read from across a pool, then plain facts set close together; nothing moves until you ask for it, and then the whole page does.

**Stance.** Bold: pool aqua covers every cover, title slide, masthead and social card, under a row of painted doors, in both schemes; inside, ultramarine carries links, figures and the one action, and coral and yellow appear only on doors, floats and a chart.

**Calling card.** A row of changing-cubicle doors in coral, buoy yellow and ultramarine between white posts, each with its louvres and a gap at its foot. Their feet hang over a cover's top-right corner in `--pattern`, there in the pool's blues, a lane rope runs under a title in `--ornament`, and on the poster they stand at the edge of the pool, broken into slices on the water.

Lido is drawn from the seaside pools built in the 1930s and still swum in: a long white wall of cubicles, each door painted by somebody with three tins of paint, a pair of feet showing under one of them, and the sea colour of a pool with nothing under it but its own tiles. Everything here is either painted on a board or under the water.

Headings, numbers and the menu are painted in Bikeshed Lido Display, a renamed subset of Hammersmith One: a signwriter's sans serif from the tradition of London's transport lettering, broad, level and friendly, with the diamond dots such letters have. It comes in one weight, so size does the work of weight. Bikeshed Lido Text, a renamed subset of Wix Madefor Text, sets everything read: open shapes and a tall lower case, made for small words on a screen held in a wet hand.

The sample logo is one coral door between two posts, with two bare feet in the gap under it. A real pool hangs its own mark there instead, which is why this one has no letters to take down.

## Colors

Three tins of paint, one pool and white.

- **Band, pool aqua `#85e0d2`, and on-band `#11164d`:** every cover, title slide, masthead and social card. The dark ink holds 10.9:1 on it. By night the pool with its lamps on, `#115158`, with pale type at 8.4:1.
- **Primary, ultramarine `#1c1a86`:** links, the one action, a figure that stands alone, the first series of a chart; 12.8:1 on the surface. By night a pale sea green, `#7df1cb`.
- **On-primary:** white by day, the night water by night.
- **Secondary, coral `#c93a17`:** a chart's second series, a second action and the word that marks a change, such as Closed for wind. White holds 5.1:1 on it. By night `#ff9c7c`.
- **Tertiary, deep water `#176a72`:** a chart's third series and good news, such as Lifeguards on. By night buoy yellow, `#f2c65a`.
- **Buoy `#f2b632` and on-buoy `#11164d`:** the third door and a lesson in the timetable. It is paint, never ink: as text on white it holds under 2:1.
- **Water `#0d6c75` and on-water white:** what is under the page, and so the menu's ground; 6.1:1. The light on the water is a picture, `assets/water.svg`, and no word sits on it.
- **Paving `#f0e2c6`:** the warm stone at the foot of the doors, in a drawing only.
- **Outline `#528b8e`:** rules and field edges, 3.6:1. By night `#4c7e84`.
- **Neutral `#68777d`:** list markers, chart axes and icons.
- **Surface `#edfbfa` and on-surface `#1c2028`:** white with the pool's light on it, and a blue-black ink. By night `#05202c` and `#e3eeee`.
- **Surface-variant `#d1efec` and on-surface-variant `#49545d`:** table heads and quiet panels; captions and secondary text. By night `#11323f` and `#a9c0c2`.
- **Error `#b3201a`:** errors, always with the word. By night `#ff9d90`.

For charts, use ultramarine, coral and deep water, then the neutral, then hatching. Ultramarine is far darker than the other two; label coral and deep water directly where they meet on a greyscale printout. A quantity is a ramp from the pale panel to ultramarine.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 15.4:1 | 14.2:1 |
| on-surface-variant on surface | 7.3:1 | 8.8:1 |
| primary on surface (links) | 12.8:1 | 12.3:1 |
| on-primary on primary | 13.6:1 | 12.3:1 |
| on-band on band | 10.9:1 | 8.4:1 |
| error on surface | 6.3:1 | 8.4:1 |

## Typography

Scale ratio 1.25, a major third, from a 17 px body: 14, 17, 21, 27, 33, 42, 52 and 64 px, with 13 px for the smallest labels. One weight of display type needs a firm step in size between levels, as a tempo of 3 asks.

- **Display, 64, 52 and 42 px:** a cover's title, the water's temperature and a section's title, tracked in by up to 0.02 em.
- **Headline, 33, 27 and 21 px:** a heading inside a section, a place in the menu and a pass holder's name.
- **Title, 21, 17 and 14 px at 700:** in the text face, for a card's heading and a table's caption.
- **Body, 21, 17 and 15 px at 400:** 17 px at 1.55 is the reading size; 21 px for a lede; 15 px for notes and tables.
- **Label, 16, 14 and 13 px at 600:** buttons, table heads, field names and the blocks of a timetable.

The display face has one weight and no italic: never ask for bold or a slant in it, because a browser would fake both. Emphasis inside a sentence is the text face's own bold or italic. In print body is 10.5 pt and the smallest label 8 pt.

## Layout

A 12-column grid, 1160 px wide with 24 px gutters; prose keeps to about 64 characters a line. A timetable takes the full width, seven days across. A notice and a letter are US Letter sheets with 0.75 in margins. A deck is 16:9 with one idea a slide.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 64 px. A section opens with its heading and goes straight to the thing people came for, the figure or the table, with words after it. On a phone at 320 px margins fall to md, the display sizes step down one level, and a timetable becomes a list, one lane after another.

## Elevation & Depth

There are two planes: the page, and the water under it. The page casts one soft shadow on the water along its left edge, and only while it is pushed aside. On the page itself nothing floats: `--shadow-1` is `none`, a card is white on the pale surface with `--shadow-2` a thin line of shade at its foot, and `--shadow-3` is kept for a figure card on a cover.

The **surface gradient** is the tiled floor of the shallow end: the pale panel colour with white joints every 64 px both ways. Print drops it.

## Shapes

Boards and doors are cut square and lightly sanded: sm 2 px, md 4 px, lg 8 px, full for a lane float and an avatar and nothing else. Rules are 2 px, as wide as a painted line.

The **pattern** is the feet of four doors hanging over a cover's top-right edge, from x 1128 and above y 112 of its 1600 px tile, in ultramarine, deep water and sea green and not the three paints, because a template may draw it at half strength. It never runs under a title or the figure card. The **ornament** is a length of lane rope, twelve floats from ultramarine through white to coral. In a timetable the rope, `assets/lane.svg`, runs between the lanes in place of a rule.

## Motion & Micro-interaction

A section fades in and rises 6 px in 360 ms, once; `--motion-ambient` is `none`, and the water never ripples by itself.

The menu is the one large movement. Choose Menu and the page slides 360 px to the right in 520 ms, starting and stopping gently like a heavy door on a rail, and darkens as it goes. The water was there all along: it travels only 96 px in the same time, so it reads as further away, and the shadow of the page's edge runs across it. Closing takes 380 ms. On a phone the page goes as far as 300 px and leaves a strip of itself to tap. Reduced motion puts the page aside at once, and print leaves the menu out.

Interface feedback uses the motion tokens: 140 ms for a state change, 520 ms for the page going aside, 380 ms for it coming back.

## Voice & Content Strategy

Lido writes like the board by the gate and the lifeguard who chalks it. `VOICE.md` holds the detail:

- **Tone:** the fact first, then what to do about it. Cheerful, never jolly.
- **Temperature:** in °F, one whole number, with the time it was read: 64°F at 6 am.
- **Headlines:** sentence case, short enough to paint on a board.
- **Closures:** say why and until when: Closed for wind until 2 pm.
- **Dates:** May 23, 2026; times as 6 am and 2:30 pm.

## Components

- **Menu:** a Menu button, and a drawer of water under the page with five or six large links. The page's own wrapper moves; the drawer needs no script to open or close. Its markup, styles and script are beside this file: `@components/navigation/menu.html`
- **Doors:** a row of cubicle doors for a cover or the foot of a page; one may have somebody behind it: `@components/doors/doors.html`
- **Board:** the board by the gate, one large figure and a few facts: `@components/board/board.html`
- **Timetable:** the week as swimming lanes, with rope between them: `@components/timetable/timetable.html`
- **Season pass:** a numbered door and the swimmer it belongs to: `@components/season-pass/season-pass.html`
- **Buttons:** ultramarine `button-primary` with white type and coral `button-secondary` with white type; label-lg, md corners, 48 px high, for a cold thumb. One primary action a page.
- **Link:** ultramarine, underlined; sea green by night.
- **Card:** white with `--shadow-2` and no border.
- **Callout:** surface-variant with md corners, for a note such as "Showers are hot from 6 am".
- **Drawer:** the menu's ground, water with white type.
- **Door yellow:** a number in the dark ink on buoy yellow, the one door whose number is not white.
- **Paving:** the stone at the foot of a drawn row of doors.
- **Table:** `table-header` in label-md on surface-variant; rows ruled 2 px in the outline colour; prices right-aligned.
- **Divider:** a 2 px rule, or a lane rope between two parts of a page.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** label-sm in ultramarine on surface-variant, for a status such as Lanes only.
- **Status done:** label-md in deep water beside Lifeguards on.
- **Highlight:** title-md in coral, for Closed for wind.
- **Icon:** neutral, line-drawn at text size.
- **Error text:** the error colour, saying what is wrong and what to do.
- **Code:** the text face on surface-variant; a pool's documents rarely need it.

## Do's and Don'ts

- Do open on the figure or the table people came for, at display size.
- Do keep the three door colours in order, coral, yellow, ultramarine, and number a door only where it is somebody's own, as on a season pass.
- Do say how warm the water is and when it was measured.
- Do keep light on the water clear of words: links sit on the plain deep colour above it.
- Don't set text in buoy yellow or on the paving; both are paint in a picture.
- Don't ask the display face for bold or italic; it has neither.
- Don't add a drawing of the sun, a wave line or a pair of goggles.
- Don't move anything by itself: a pool is still until somebody gets in.
- Don't write "dive in", "make a splash", "wellness" or "oasis".

## Decisions

- The calling card is the row of painted cubicle doors: it is the first thing a swimmer sees at such a pool and the one thing no other leisure brand has, and three flat colours between white posts read at the size of a card (Purpose, D-05, D-09).
- The menu is under the page because the water is under everything here. The page slides like a cubicle door on a rail, and the water moves a quarter as far, which is what makes it read as lying beneath (D-42).
- The page moves by the browser's own popover and one `:has()` rule, with no script; a browser without `:has()` still shows the drawer over the page, so nobody is left without a menu (D-66).
- Words in the drawer sit on the plain deep water at 6.1:1, and the net of light fills only its lower part, behind nothing (D-51, D-67).
- The band is pool aqua `#85e0d2` with dark ink, the colour of shallow water over white tiles, and not the sea blue every travel page uses (D-17).
- The ground `#edfbfa` is white with the band's own green-blue at a chroma of 0.015, as a white wall looks beside a pool (D-13).
- Ultramarine is the one accent in documents. Coral and yellow are on the doors, the floats and a chart, so a page never has three colours asking for a click (D-14).
- By night sea green takes the links and the pool's lamps light the band; the doors keep their hues a step lower, as paint does after dark (D-17).
- Hammersmith One over Wix Madefor Text: the first is signwriter's lettering in one honest weight, the second is plain, open and drawn for small sizes (D-20, D-29).
- The scale ratio is 1.25 because one weight of display type must step in size to make a level (D-24).
- Waives D-28 for tables only: neither face draws figures of one width, so prices and times align on their right edge, every figure to the same number of places.
- The board's figure is 120 to 208 px, past the 64 px display step, because it is read from across the pool and the board holds nothing else that size (D-32).
- The desk is the shallow end's tiles, white joints every 64 px, and the band deepens by one step toward its foot, as water does; both are under no word that needs them quiet (D-51).
- Doors in a row carry no numbers. On a cover a number asks a question the page never answers; on a season pass it is the swimmer's own door, and the words beside it say so (D-14).
- The doors' reflections are drawn as slices of flat paint that thin toward the reader, not blurred: blurred coral over deep water goes brown, and a slice stays the colour of its door (D-15, D-51).
- The pattern's doors are in the pool's blues and not the three paints: a deck's title slide draws a pattern at half strength, and coral at half strength over aqua goes to mud (D-51).
- Rules are 2 px, the width of a line painted on a board, and timetables use a rope in their place (D-37).
- `--shadow-1` is `none` and `--shadow-2` a thin shade at a card's foot: the only deep shadow is the one the page casts on the water (D-41).
- `--initial-letter` is `normal`; a board has no drop cap. `--motion-enter` is a 360 ms rise, once (D-42, D-43).
- The pool, its swimmers and its numbers are invented (D-56).
- Rejected: a poster-age look, a diver in silhouette against a sunburst. It is what everybody draws for a lido, and it shows the past instead of this morning's water.
- Rejected: a sports-centre look, white, navy and a wave underline. Clear and correct, and any gym could wear it.
