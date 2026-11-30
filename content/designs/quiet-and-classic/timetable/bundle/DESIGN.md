---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Timetable
description: A railway timetable on paper. Covers in a transit line's own cyan with a fragment of the line diagram in the corner, large figures that line up on a strict twelve-column grid, and signal red kept for the one departure that changed. For schedules, rate sheets, service notices and operations decks.
colors:
  primary: "#006070"
  on-primary: "#ffffff"
  secondary: "#1d2229"
  on-secondary: "#ffffff"
  tertiary: "#18b1cd"
  on-tertiary: "#0b1d24"
  neutral: "#74808f"
  surface: "#e8f1fb"
  on-surface: "#14181e"
  surface-variant: "#dde7f2"
  on-surface-variant: "#45505e"
  outline: "#bfcbd9"
  error: "#c8003a"
  band: "#18b1cd"
  on-band: "#0b1d24"
  dark:
    primary: "#61dde3"
    on-primary: "#0b1d24"
    secondary: "#9aa6b6"
    on-secondary: "#121519"
    tertiary: "#2e9bb0"
    on-tertiary: "#0b1d24"
    neutral: "#7d8796"
    surface: "#121519"
    on-surface: "#e6ebf1"
    surface-variant: "#1b2027"
    on-surface-variant: "#a9b3c1"
    outline: "#343b46"
    error: "#ff8a94"
    band: "#006176"
    on-band: "#eaf7fa"
typography:
  display-lg:
    fontFamily: Bikeshed Timetable, Arial, sans-serif
    fontSize: 61px
    fontWeight: 600
    lineHeight: 1.06
    letterSpacing: -0.03em
    fontFeature: '"pnum"'
  display-md:
    fontFamily: Bikeshed Timetable, Arial, sans-serif
    fontSize: 49px
    fontWeight: 600
    lineHeight: 1.08
    letterSpacing: -0.025em
    fontFeature: '"pnum"'
  display-sm:
    fontFamily: Bikeshed Timetable, Arial, sans-serif
    fontSize: 39px
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: -0.02em
    fontFeature: '"pnum"'
  headline-lg:
    fontFamily: Bikeshed Timetable, Arial, sans-serif
    fontSize: 31px
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: -0.015em
  headline-md:
    fontFamily: Bikeshed Timetable, Arial, sans-serif
    fontSize: 25px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Bikeshed Timetable, Arial, sans-serif
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: -0.005em
  title-lg:
    fontFamily: Bikeshed Timetable, Arial, sans-serif
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Timetable, Arial, sans-serif
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Timetable, Arial, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Timetable, Arial, sans-serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Timetable, Arial, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Timetable, Arial, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Timetable, Arial, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.02em
    fontFeature: '"tnum"'
  label-md:
    fontFamily: Bikeshed Timetable, Arial, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.03em
    fontFeature: '"tnum"'
  label-sm:
    fontFamily: Bikeshed Timetable, Arial, sans-serif
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.05em
    fontFeature: '"tnum"'
rounded:
  sm: 2px
  md: 3px
  lg: 4px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 48px
motion:
  state-change:
    duration: 120ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 260ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 160ms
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
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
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
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.sm}"
    padding: 4px
  status-done:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.label-md}"
  highlight:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
    typography: "{typography.label-md}"
  chart-third:
    backgroundColor: "{colors.tertiary}"
    textColor: "{colors.on-tertiary}"
  icon:
    textColor: "{colors.neutral}"
  error-text:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
    typography: "{typography.body-md}"
  code:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.sm}"
    padding: 4px
---

## Overview

**Purpose.** For the people who ship goods by rail and plan their week around it: shippers booking slots, dispatchers and yard crews reading a timetable, a rate sheet, a service notice or an operations deck, on a phone in the yard or printed and pinned beside the gate. In the first second they should know which line they are looking at and where it goes, the way a station's line diagram tells a traveller before any word does.

**Temperament.** Density 2, tempo 2, motion 1. A page that holds a week of departures without crowding, a clear step from a large figure to the reading size, and one short settling movement as a part arrives.

**Stance.** Marked: the line's colour in a few blocks (every cover, the bar beside the amount due, the bars of a chart, and the route strip under a section title as a supporting detail), signal red only for the one departure that changed, and everything else blue-black ink on a blue-white page.

**Calling card.** The line: the cyan band with the route diagram in its corner. Every cover, title slide and masthead is the line's own cyan (`--color-band`, `--gradient-brand`), and a fragment of the line's diagram runs in along its top edge and turns off it in the corner (`--pattern`).

Timetable takes its look from the printed timetable and the line diagram on the station wall, minimal the way a railway timetable is minimal: nothing on the page that does not tell a reader what leaves, when and on which line. The page is a blue-white sheet with a blue-black ink. The line is cyan where it is a colour block and a deep petrol where it is type or a bar, the same hue at two depths. Signal red keeps its railway meaning, the warning, and appears once: the departure dot at the head of a route, and a departure that changed.

One face does all the work. Bikeshed Timetable, a renamed subset of Instrument Sans, sets headings, figures and text in regular, italic and bold. It is a grotesque with open, squarish figures that stay distinct at a glance (a 1 never reads as an l, a 0 never as an O) and has both proportional and tabular figures, so a lone figure on a slide sits tight and a column of departure times lines up.

What is real and what is a stand-in: nothing here is a person's own material. The sample logo, a split-flap tile on two red hinge pins, is a placeholder for an operator's own mark, and Oberholz Rail Freight, its yard and its figures are made up.

## Colors

The page is a printed timetable: blue-white paper, black type, the line's colour for the route, and red for what a reader must not miss.

- **Primary, line petrol `#006070`:** the line's cyan taken deep enough to read as type: links, the main action, the bar beside the amount due, a statistic and every bar of a chart. By night the line's own lit cyan `#61dde3`.
- **On-primary, white:** text on petrol. By night the night ink `#0b1d24`.
- **Secondary, board black `#1d2229`:** table heads, the platform tag, a second action, the second series of a chart. By night a steel `#9aa6b6` with dark ink on it.
- **Tertiary, line cyan `#18b1cd`, with `#0b1d24` on it:** the third series of a chart and a quiet fill; never text on the page. By night `#2e9bb0`.
- **Neutral `#74808f`:** list markers, axes and icons.
- **Surface `#e8f1fb` and on-surface `#14181e`:** a blue-white sheet and a blue-black ink. By night `#121519` and `#e6ebf1`, kept short of white.
- **Surface-variant `#dde7f2` and on-surface-variant `#45505e`:** alternate timetable rows, callouts and code; notes, captions, arrival times and footers. By night `#1b2027` and `#a9b3c1`.
- **Outline `#bfcbd9`:** the rule under each row. By night `#343b46`. Inputs and focus use the stronger on-surface-variant, which keeps 3:1.
- **Error, signal red `#c8003a`:** a cancelled or changed departure and a failed booking, always with the word ("Changed", "Cancelled"). By night `#ff8a94`.
- **Band `#18b1cd` and on-band `#0b1d24`:** the line, for covers, title slides and mastheads, with blue-black type on it. By night the line deepens to `#006176` with `#eaf7fa` on it, so a cover by night is a deep coloured block, never a bright slab in a dark room.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 15.6:1 | 15.3:1 |
| on-surface-variant on surface | 7.2:1 | 8.6:1 |
| primary on surface (links) | 6.3:1 | 11.3:1 |
| primary on surface-variant | 5.8:1 | 10.1:1 |
| on-primary on primary | 7.2:1 | 10.7:1 |
| on-secondary on secondary | 16.0:1 | 7.4:1 |
| on-band on band | 6.8:1 | 6.5:1 |
| error on surface | 5.2:1 | 8.1:1 |

**Charts** take, in order: line petrol `#006070`, board black `#1d2229` and line cyan `#18b1cd`, then dashed board black and dashed petrol for a fourth and fifth series. They step in lightness (about 0.45, 0.25 and 0.70 in OKLCH; by night 0.83, 0.72 and 0.64), so a greyscale print still tells them apart, each keeps 3:1 or more on the page, and a chart of twelve bars in petrol reads as one line's figures rather than an alarm. Label each series directly. A quantity is a ramp of petrol from the outline colour to the primary; signal red marks the one bar a reader must act on, with its word.

## Typography

Scale ratio 1.25, from a body size of 16 px: 13, 16, 20, 25, 31, 39, 49 and 61 px. A major third gives a timetable's large figures room to lead without the steps between sizes looking accidental; a deck sets its title larger again.

- **Display, 61, 49 and 39 px at 600:** a departure time on a cover, a slide's one figure, the amount due. Leading 1.06 to 1.1, tracked in by 0.02 to 0.03 em, figures proportional so a lone 11:40 sits tight.
- **Headline, 31, 25 and 20 px at 600:** a document's title and its section headings, short, one line where they can be.
- **Title, 20, 16 and 13 px at 600:** a route, a card's heading, a row group.
- **Body, 19, 16 and 14 px at 400:** 16 px at 1.55 is the reading size; 19 px for a slide's body and a notice's first line; 14 px for footnotes, sources and dense tables.
- **Label, 14, 13 and 12 px at 600, tracked 0.02 to 0.05 em, with tabular figures:** buttons, table heads, field names and the time columns of a timetable.

Bold is 700, kept for a time that has changed and for strong emphasis. The italic is true, kept for a note on a departure ("runs on public holidays") and titles of works. Figures are lining everywhere; tabular wherever they stand in a column (times, wagon numbers, amounts), so a timetable lines up to the minute, and proportional wherever one figure stands alone. In print, body is 10.5 pt and the smallest label 8 pt.

## Layout

A strict twelve-column grid, 1152 px wide with 24 px gutters (columns of 74 px), the same on every page of a document. A timetable gives its columns fixed shares of it: the time two columns, the destination five, the platform one, the remarks four. Prose keeps to eight columns, about 68 characters a line. A cover may break the grid on purpose; nothing else does.

Spacing: xs 4 px between a figure and its label, sm 8 px between lines of a row group, md 16 px between rows and paragraphs, lg 24 px between a section title's route strip and what follows, xl 48 px between sections. A deck is 16:9, one idea a slide; a sheet for paper is US Letter with 0.6 in margins or more, its size in one pair of properties beside its `@page` rule so A4 is one change. On a phone at 320 px the grid folds to four columns, a timetable drops its remarks under each row, and display sizes step down one level.

## Elevation & Depth

Flat, as paper on a noticeboard is. A card is a white sheet on the blue-white page with one hairline edge in the ink at 14 % and a contact shade from one light above (`--shadow-2`); the ring is its edge, so it carries no border as well. `--shadow-1` is the hairline alone, for a row group; `--shadow-3` lifts the one thing that floats. By night every depth is a hairline of light and the card is the raised surface, lifted by lightness, never by a dark drop shadow. Print drops them all.

## Shapes

Corners are nearly square, as a board's tiles are: sm 2 px for badges and code, md 3 px for buttons and inputs, lg 4 px for cards and slides; full only for an avatar. Rules are a timetable's: 1 px in the outline colour under each row, 2 px in the ink under a table's head and above a total.

The **ornament** is the route strip, a supporting detail of the calling card: a signal-red departure dot, the line in petrol, three open stops and a terminus bar, drawn once for the white page and the cyan band and once in the night's tones. It goes under a section title, never under a cover's title. The **pattern** is a fragment of the line diagram: two routes running in along a cover's top edge side by side and turning off it together at forty-five degrees, with their stops, in white and deep ink at low strength. It is drawn only in the outer corner of a 1200 px tile (x 900 and over, y 100 and under), so that, anchored at a cover's top right, it sits above the words on a desk and on a phone alike. It vanishes on white paper.

## Motion & Micro-interaction

Motion is one flap settling. A part of a document arrives with `--motion-enter`: from 6 px above and transparent to its place in 260 ms, on an ease that decelerates, once. Nothing flips, ticks or loops after that, however much a departures board tempts it (`--motion-ambient` is `none`).

Interface feedback uses the motion tokens: 120 ms for a state change, 260 ms for a surface arriving, 160 ms for one leaving. Reduced motion and print see everything at rest.

## Voice & Content Strategy

Timetable writes like a good dispatcher: what leaves, when, from where, and what changed, in that order. `VOICE.md` holds the detail:

- **Tone:** calm and exact. A delay is stated with its length and its cause, never softened.
- **Times:** 24-hour in tables and on the board (06:40), with the time zone in the heading; 6:40 a.m. in a sentence.
- **Dates and money:** March 14, 2027; $1,280.00.
- **Headings:** sentence case, a fact rather than a teaser: "Departures from the north yard", not "What's leaving?".
- **Actions:** the verb and the object: "Book a departure slot", "Download the March timetable".

## Components

- **Buttons:** petrol `button-primary` for the one action that matters on a page, board-black `button-secondary` for the rest; label-lg, md corners, 44 px high.
- **Link:** petrol in the body size, underlined; by night the lit cyan.
- **Card:** a white sheet with lg corners and its hairline edge, `--surface-raised` with `--shadow-2`.
- **Callout:** surface-variant with md corners, for a service notice; a cancellation says so in its first word, in signal red.
- **Table:** `table-header` in board black with white label-md, 1 px rows, alternate rows on surface-variant when a timetable runs past ten rows; times and amounts right-aligned in tabular figures.
- **Divider:** the 1 px outline rule between rows; the 2 px ink rule under a table head and above a total.
- **Caption:** body-sm in on-surface-variant for a source, a note on a departure or a time zone.
- **Badge:** the platform tag: label-sm in white on board black with sm corners, a number in tabular figures ("Track 4").
- **Status done:** label-md in ink beside "Departed", with the word, never a colour alone.
- **Highlight:** label-md in signal red for "Changed" or "Cancelled", with the word.
- **Chart third:** line cyan, for the third series of a chart, with blue-black for a label set on it.
- **Icon:** neutral, line-drawn, at text size.
- **Error text:** signal red with what failed and what to do next.
- **Code:** body-sm on surface-variant with sm corners, for a train number or a booking reference when it must be copied exactly.

## Do's and Don'ts

- Do put every cover, title slide and masthead on the line's cyan, with the diagram fragment in its corner.
- Do run the route strip under each section title, and only there.
- Do set times, wagon numbers and amounts in tabular figures, right-aligned, in a column of their own.
- Do keep signal red to the departure dot and the one changed or cancelled departure on a screen, always with its word.
- Do put the time zone in the heading of any timetable.
- Don't animate the board: no flipping tiles, no ticking clocks, nothing that keeps moving.
- Don't put the route strip under a cover's title, or the diagram fragment under a timetable or a paragraph.
- Don't draw a dotted or dashed rule between rows; a timetable's rules are solid.
- Don't mark a status by colour alone; write "Delayed 12 min" beside the red.
- Don't draw a station clock, a roundel or another railway's insignia; the mark is a tile on two pins.

## Decisions

- The ground is a blue-white `#e8f1fb` and the ink a blue-black `#14181e`, because the Purpose is a sheet read in a yard and pinned beside a gate: high contrast without glare, a page with the faint blue of timetable paper, and one that prints as near-white (D-13, D-18).
- The calling card is the line, the cyan band with the route diagram in its corner, because a reader of a timetable first needs to know which line they are on: covers are the line's cyan `#18b1cd` with dark ink, apart from the primary, and the diagram fragment says it is a route before any word does, on every cover, title slide and masthead (D-05).
- The primary is the same line taken deep, petrol `#006070`, because the deck draws every chart bar and statistic in the primary and a week of departures in a chart should read as one line's figures, calmly; it keeps 5.8:1 on the paler rows, so links and figures read at arm's length (D-14, D-19).
- Signal red `#c8003a` is the error and state colour and the departure dot's fill, never the accent, because on a railway red means stop or changed, and a reader should meet it only where that is true (D-71).
- By night the band deepens to `#006176` with `#eaf7fa` on it, because a bright cyan slab glares in a dark room, while a deep line colour still reads as the same route (D-17).
- One family, Instrument Sans renamed Bikeshed Timetable, for display and text, because a timetable speaks in one voice and the Temperament asks for contrast of size, not of face; its figures are open and distinct, and it carries both tabular and proportional figures for columns and for lone figures (D-20, D-28). It is not one of the faces every interface uses (D-21).
- Its width axis is pinned to normal and its weight kept to 400 to 700, so the family ships as two files and the text face has a true italic and bold (D-20, D-29, D-30).
- The scale ratio is 1.25 from 16 px, because tempo 2 wants a clear jump from a large figure to the reading size, and density 2 wants enough steps between them; display-lg is 61 px, under the 64 px a one-page document holds (D-24).
- `--ornament` is the route strip, a supporting detail of the calling card that carries the route into a document's sections, drawn once for the white page and the cyan band and once for the night, because an image cannot read the scheme's colours; its stops are open so it reads as a route, not a slider.
- `--pattern` is a fragment of the line diagram, two routes along the top edge, in the outer corner of a 1200 px tile, so it shows at a cover's top right above the words on a desk and on a phone, and vanishes on paper (D-51).
- `--gradient-brand` and `--gradient-accent` are the line's own cyan, a shade deeper at one end, one hue's own range (D-15), so a cover and a post are the same line. `--gradient-surface` is a pale wash of the same cyan behind a sheet or a slide on screen, so an invoice or a deck sits pinned on its line's colour, and the night page itself by night; print drops it.
- `--rule-weight` is 1 px solid, so each row is ruled finely enough that forty rows stay calm, and the 2 px ink rule under a head and above a total stands out as the timetable's strongest line; the figures in their columns, not the rules, are what a reader follows at arm's length (D-37).
- `--shadow-1` to `--shadow-3` are a hairline ring in the ink with at most a short contact shade from one light above, because a timetable is flat paper and the ring is a card's one edge; by night they are hairlines of light only (D-35, D-41).
- `--surface-raised` is white by day and `#232a33` by night, lighter than the night page, so a card is lifted by lightness; `--backdrop` and `--glow` are `none`, because paper on a board does not glow. `--display-case` is `none`: sentence case reads faster.
- `--logo`, `--logo-dark` and `--logo-on-primary` give the split-flap tile in board black on paper and on the cyan band, and in a soft white on the dark page and the deep night band, so the mark holds on every ground (D-45).
- `--motion-enter` is one 260 ms flap settling, opacity and a 6 px drop only (motion 1, D-42); `--motion-ambient` is `none`, because a document cannot offer a pause (D-43).
- Rejected: an immersed split-flap board, a black page with amber figures in a condensed face. Striking on a station wall, but it prints as a slab of toner, glares beside body text and fails the paper the Purpose needs.
- Rejected: a pocket timetable in a condensed serif on buff paper with old-style figures. Charming, but its small, dense figures fail a reader in a yard at arm's length, and old-style figures will not line up in a column of times.
