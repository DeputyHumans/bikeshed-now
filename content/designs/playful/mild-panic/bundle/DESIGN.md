---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Mild Panic
description: Warning yellow covers with three hand-drawn exclamation marks and a sweat drop in the corner, white pages in a friendly hand-lettered face, and one soft yellow halo round the figure everyone is worried about. For the production side of events, read in a hurry by crews and suppliers.
colors:
  primary: "#7c34c4"
  on-primary: "#ffffff"
  secondary: "#262a4f"
  on-secondary: "#ffffff"
  tertiary: "#c97a12"
  neutral: "#8b8696"
  surface: "#fcfaf1"
  on-surface: "#1f1c26"
  surface-variant: "#f3f0f7"
  on-surface-variant: "#5b5568"
  outline: "#dcd7e3"
  error: "#b42318"
  band: "#f4d846"
  on-band: "#1f1c26"
  dark:
    primary: "#da7ef0"
    on-primary: "#1d1b14"
    secondary: "#5e6bb8"
    on-secondary: "#ffffff"
    tertiary: "#f4d846"
    neutral: "#827c90"
    surface: "#1d1b14"
    on-surface: "#f0ece2"
    surface-variant: "#29261d"
    on-surface-variant: "#bdb7a8"
    outline: "#423e33"
    error: "#ff8f86"
    band: "#3a3000"
    on-band: "#f4d846"
typography:
  display-lg:
    fontFamily: Bikeshed Mild Panic, Verdana, Trebuchet MS, sans-serif
    fontSize: 61px
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: -0.02em
  display-md:
    fontFamily: Bikeshed Mild Panic, Verdana, Trebuchet MS, sans-serif
    fontSize: 49px
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: -0.016em
  display-sm:
    fontFamily: Bikeshed Mild Panic, Verdana, Trebuchet MS, sans-serif
    fontSize: 39px
    fontWeight: 800
    lineHeight: 1.12
    letterSpacing: -0.012em
  headline-lg:
    fontFamily: Bikeshed Mild Panic, Verdana, Trebuchet MS, sans-serif
    fontSize: 31px
    fontWeight: 700
    lineHeight: 1.18
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Bikeshed Mild Panic, Verdana, Trebuchet MS, sans-serif
    fontSize: 25px
    fontWeight: 700
    lineHeight: 1.22
    letterSpacing: -0.006em
  headline-sm:
    fontFamily: Bikeshed Mild Panic, Verdana, Trebuchet MS, sans-serif
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Mild Panic, Verdana, Trebuchet MS, sans-serif
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Mild Panic, Verdana, Trebuchet MS, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Mild Panic, Verdana, Trebuchet MS, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Mild Panic, Verdana, Trebuchet MS, sans-serif
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Mild Panic, Verdana, Trebuchet MS, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Mild Panic, Verdana, Trebuchet MS, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Mild Panic, Verdana, Trebuchet MS, sans-serif
    fontSize: 15px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.02em
  label-md:
    fontFamily: Bikeshed Mild Panic, Verdana, Trebuchet MS, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.03em
  label-sm:
    fontFamily: Bikeshed Mild Panic, Verdana, Trebuchet MS, sans-serif
    fontSize: 12px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.04em
rounded:
  sm: 4px
  md: 10px
  lg: 16px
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
    duration: 260ms
    timingFunction: cubic-bezier(0.34, 1.56, 0.64, 1)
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
    padding: 28px
  callout:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 16px
  cover:
    backgroundColor: "{colors.band}"
    textColor: "{colors.on-band}"
    typography: "{typography.display-lg}"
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
    textColor: "{colors.primary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.sm}"
    padding: 4px
  status-late:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
    typography: "{typography.label-md}"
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

**Purpose.** For the crews, stage managers and suppliers on the production side of an event, reading tomorrow's run sheet on a phone in a loading bay, ticking a countdown checklist, ringing down the supplier call sheet, and then paying the invoice. The first second should feel like a colleague grabbing your arm, cheerfully: something is about to happen, everything is written down, and it is all perfectly legible.

**Temperament.** Density 2, tempo 3, motion 1. A run sheet holds a lot, but a big claim jumps a long way from the reading size, and a card arrives with one small jolt.

**Stance.** Bold: covers, title slides and mastheads are warning yellow by day and deep olive by night, and colour carries those whole sections; inside a document the page is white, and colour returns to links, one action and the halo on one figure.

**Calling card.** The panic in the corner: three hand-drawn exclamation marks leaning different ways, two pairs of shake lines and one sweat drop flying off, in the top right of every cover, title slide and post (`--pattern`), in marker ink on yellow by day and in yellow on deep olive by night. Inside a document it moves onto the one figure everyone is worried about, as a soft warning-yellow halo round its letters (`--glow`): the amount due on an invoice, a figure on a slide.

Mild Panic is cheerful chaos, fully legible. Its covers shout in the colour of a hi-vis vest and a warning sign, and its pages stay white and calm, so a run sheet read at 6:40 in the morning is easy to follow. The excitement lives in the corner of a cover and in one glowing number; the times, names and amounts are set plainly and add up.

One face does the work. Bikeshed Mild Panic, a renamed subset of Shantell Sans, is a hand-lettered sans drawn from marker handwriting, with a true italic, tabular figures for columns and a friendly, steady rhythm. Its bounce is switched off and its spacing kept at its tightest, so running text sits level on the line and a wide face still fits a slide.

The sample logo is a span of stage truss of three bays, drawn by hand and hung a few degrees off level, with one stage lamp swinging low under its middle on a cable, held in its yoke with its lens lit: the rig every event goes up on, and every production manager watches. It carries no letters, so it never contradicts the name a document gives its company; a team replaces it with its own mark.

## Colors

Warning yellow and marker ink lead, with marker violet for the work a colour has to do on a white page.

- **Band, warning yellow `#f4d846`, and on-band marker ink `#1f1c26`:** every cover, title slide, masthead and post by day, 11.8:1. By night the band is a deep olive `#3a3000`, the warning yellow's own shadow, with warning-yellow words at 9.2:1, so a cover in a dark room is a lit sign, never a pale slab.
- **Primary, marker violet `#7c34c4`:** links, the main action, a figure on a slide, the first series of a chart. By night the lifted `#da7ef0`, 6.8:1 on the night page.
- **On-primary, white:** text on a violet button. By night the night ink `#1d1b14`.
- **Secondary, deep ink navy `#262a4f`:** a second action, a finished item, the second series of a chart. By night `#5e6bb8`.
- **Tertiary, hi-vis amber `#c97a12`:** the third series of a chart and a marker in a timeline, never body text. By night the warning yellow `#f4d846`.
- **Neutral `#8b8696`:** list markers, chart axes and icons.
- **Surface `#fcfaf1` and on-surface `#1f1c26`:** a white page with the faintest warmth, and an ink tinted towards the violet. By night `#1d1b14`, the warm dark of a loading bay with the work lights down, and `#f0ece2`, kept short of black and white.
- **Surface-variant `#f3f0f7` and on-surface-variant `#5b5568`:** the desk under a sheet, table heads, code and quiet panels, cool so the yellow halo shows against them; secondary text and timestamps. By night `#29261d` and `#bdb7a8`.
- **Outline `#dcd7e3`:** rules and the edge of a field. By night `#423e33`.
- **Error `#b42318`:** late, missing and cancelled, always with the word. By night `#ff8f86`.

For charts, use the ink navy, the violet and the amber, then the neutral, then a dashed line for a fifth series. The first three sit at three lightnesses, navy darkest (0.30), violet between (0.50) and amber lightest (0.65) by day, and by night `#5e6bb8`, `#da7ef0` and the yellow climb the same way (0.55, 0.73, 0.88), so bars side by side stay apart in grey and for every kind of colour vision. A quantity is a ramp of violet from the outline to the primary.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 16.0:1 | 14.6:1 |
| on-surface-variant on surface | 6.8:1 | 8.6:1 |
| primary on surface (links) | 6.4:1 | 6.8:1 |
| on-primary on primary | 6.7:1 | 6.8:1 |
| on-band on band | 11.8:1 | 9.2:1 |
| on-secondary on secondary | 13.8:1 | 4.9:1 |
| error on surface | 6.3:1 | 7.8:1 |

Every stop of the yellow cover keeps at least 10.9:1 with the ink on it, and every stop of the night cover at least 8.3:1 with the yellow words.

## Typography

Scale ratio 1.25, from a body size of 16 px: 13, 16, 20, 25, 31, 39, 49 and 61 px. A major third gives a run sheet's title a real jump above its times and names (tempo 3), and the steps stay few enough that a crew member scanning on a phone finds the next heading at once.

- **Display, 61, 49 and 39 px at 800:** a cover's title, the one figure on a slide, the closing ask. Tracked in by 0.012 to 0.02 em, leading 1.08 to 1.12; the heaviest weight, so a figure set in it wins by weight beside a slide's heading as well as by colour.
- **Headline, 31, 25 and 20 px at 700:** a slide's or a section's heading, in sentence case, a single line where it can be.
- **Title, 20, 16 and 13 px at 700:** a block's heading on a run sheet, a supplier's name, a table's caption.
- **Body, 18, 16 and 14 px at 400:** 16 px at 1.6 is the reading size, untracked; 18 px for a lede and a slide's body; 14 px for notes and dense tables.
- **Label, 15, 13 and 12 px at 700, tracked 0.02 to 0.04 em:** buttons, table heads, field names, a call time. Never in capitals.

Figures are lining by default and proportional where they stand alone, so the amount due reads `$4,860.00` with no gap after a 1; a table, a time column or a total turns on tabular figures, and the hyphen keeps its own width, so `INV-2026-013` and `(555) 010-0142` never spread. Italic is a true italic. The face's bounce is pinned flat: a run sheet's times stay on the line. The face is wide, so every size is drawn at 93% of its nominal value (`size-adjust` in `fonts/fonts.css`). In print, body is 10.5 pt and the smallest label 8 pt.

## Layout

A 12-column grid, 1120 px wide with 24 px gutters; prose keeps to about 64 characters a line (seven columns), because the face is wide. A run sheet is a table: time, what happens, who, and where, with the time column in tabular figures. A deck is 16:9 with one idea a slide. A sheet for paper is US Letter with 0.7 in margins, its size held in one pair of properties beside its `@page` rule.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 28 px, xl 44 px. A section opens with its heading and lg before its content; rows of a run sheet are sm apart; the countdown's next item sits md clear of the rest. On a phone at 320 px the margins fall to md, tables keep their time column and wrap the rest, and the display sizes step down one level.

## Elevation & Depth

By day, a sheet or a slide lies on a pale, cool desk with a plain shadow from one light above, in the marker ink and never coloured: `--shadow-1` a contact shade, `--shadow-2` the sheet, `--shadow-3` a dialog. By night nothing casts a shadow: a sheet is lifted a step in lightness and given a faint edge.

The **glow** is the one coloured light in a document: a tight edge and a soft halo of warning yellow round the letters of the figure everyone is worried about, the amount due or a slide's figure, never more than one a page. Its blur stops at 12 px, so it lights the letters without muddying them, and on paper it prints as a faint yellow edge. By night it is the same yellow with a firm edge, so it stays yellow round a lifted violet figure, like a warning lamp. It never touches body text or a heading.

## Shapes

Friendly corners, since nothing here is sharp-edged: sm 4 px for badges and code, md 10 px for buttons, inputs and callouts, lg 16 px for cards, slides and covers, full only for an avatar. Rules are a marker line, 1.5 px, a little heavier than a hairline; heads and totals take two of them.

The **pattern** is the panic: three exclamation marks of three sizes leaning different ways, shake lines either side and a sweat drop flying off to the right, drawn by hand with blunt marker ends, heavy and opaque so they still read at the half strength a deck's title slide gives them. It sits whole in the top right of a 1600 by 1000 tile, from x 1374 and above y 107, so a cover shows it in its corner, clear above a figure card, and no cover ever shows it twice or under a word. There is no **ornament**: under a title the page keeps its space, and the panic never becomes one more line under a heading.

## Motion & Micro-interaction

A card, a slide or a section arrives with one small jolt (`--motion-enter`): from 6 px below and a degree off true to its place in 260 ms, on an ease that overshoots a touch and settles. Nothing loops, wobbles or flashes after that (`--motion-ambient` is `none`): a run sheet is read while things are already moving.

Interface feedback uses the motion tokens: a state change in 120 ms, a surface entering in 260 ms, one leaving in 160 ms. Print shows everything at rest, and a reader who asks for reduced motion sees no jolt at all.

## Voice & Content Strategy

Mild Panic writes like a good production manager with ten minutes to doors: cheerful, slightly breathless in tone and completely exact in fact. `VOICE.md` holds the detail:

- **Tone:** warm and a little excited; the jokes are in names and asides, never in the times, amounts or instructions.
- **Times and dates:** 6:40 am, March 14; a run sheet gives every time, never "early" or "later".
- **Instructions:** a verb first, who does it, by when: "Load the stage set through Door C by 3:15 pm."
- **Headings:** sentence case, short, with at most one exclamation mark in a whole document, and none in a total.
- **Contacts:** a role, a name and a number from the 555-0100 range, and a second number for anything that matters.

## Components

- **Buttons:** violet `button-primary` and ink navy `button-secondary`, label-lg, md corners, 44 px high, each naming what happens: "Send tomorrow's run sheet".
- **Link:** violet in the body size, underlined. The lifted violet by night.
- **Card:** the white sheet with `--shadow-2` as its only edge, lg corners. A figure on it may wear the glow.
- **Callout:** surface-variant with md corners, for a change to the plan, with the word Changed or Late in front.
- **Cover:** the warning-yellow band with ink words and the panic in its corner; deep olive with yellow words by night.
- **Table:** `table-header` in label-md on surface-variant, marker rules, times and amounts in tabular figures, right-aligned where they are money.
- **Divider:** the outline rule between parts of a sheet.
- **Caption:** body-sm in on-surface-variant, for a source or a note under a plan.
- **Badge:** label-sm in violet on surface-variant, sm corners, for a role or a door number.
- **Status late and done:** label-md in error red beside Late, and in ink navy beside Done; the word always comes with the colour.
- **Chart third:** the amber, for a chart's third series and a timeline's markers only.
- **Icon:** neutral, line-drawn, at text size.
- **Error text:** error colour, with what is wrong and what to do now.

## Do's and Don'ts

- Do keep the yellow for covers, title and closing slides, mastheads and posts; inside a document, the page is white.
- Do give a page one glowing figure at most: the amount due, or the number the slide is about.
- Do write every time and every amount out in full, and make the figures add up.
- Do check a deck by night, where the cover turns deep olive and its words turn yellow.
- Do keep the panic in the corner of a cover, above the figure card, never under a title or a paragraph.
- Don't stripe anything, and don't draw rays from a corner: the yellow is a sheet of colour, not a hazard sign.
- Don't put the bounce back into running text, or set a heading in capitals.
- Don't use the glow on body text, a heading or a second figure.
- Don't use more than one exclamation mark in a document's words; the pattern has the rest.
- Don't say "seamless", "stress-free" or "effortless"; say what is booked, when it arrives and who to call.

## Decisions

- Warning yellow `#f4d846` for the cover: event production lives in hi-vis vests and warning signs, so the colour says "this is happening, pay attention" in the first second (Purpose), and its ink words hold at 11.8:1. It is a flat sheet with a little light across it, never stripes or rays, which belong to signs of another kind (D-15: one hue's own range).
- White pages, with colour kept to links, one action and one halo: a run sheet is read at speed by tired people, so the chaos stays on the cover and the page stays calm (Purpose, D-14, D-18).
- By night the cover is a deep olive `#3a3000`, the warning yellow in its own shadow, with warning-yellow words and the panic drawn in yellow at full strength, so a cover in a dark green room is a lit sign and never a pale slab (D-17). Olive keeps the night cover in the yellow's own family rather than borrowing a violet or a plum, so the yellow carries the design by night.
- The calling card is the panic in the cover's corner, carried by `--pattern`: three exclamation marks, shake lines and a sweat drop, drawn whole above y 107 and right of x 1374 in a 1600 by 1000 tile, so it shows on every cover, title slide and post, clear of the figure card and of every word (D-51), and a cover never repeats it.
- `--glow` carries the card into the document: a tight edge and a soft warning-yellow halo round the one worried figure, the amount due on an invoice and a figure on a slide, 3 px and 12 px, so its blur stays within D-16; by night a firmer edge (2 px at 0.9) and a halo at 0.6, so it stays yellow round the lifted violet figure, like a lamp. It is a blurred halo, never a hard echo, and only one a page (D-32).
- Shantell Sans, one face for everything: a hand-lettered marker sans that is cheerful at 61 px and still plainly legible at 14 px, with a true italic and tabular figures, so headings and a run sheet's times come from one hand (Temperament, D-20, D-29). Its bounce, informality and spacing axes are pinned at their defaults, so letters sit level and the face is at its narrowest.
- Both `@font-face` rules set `size-adjust: 93%`. Shantell is a wide face, its average letter about a tenth wider than a usual text face's, so at full size it pushed the densest slides' two-column lists into the slide's foot and broke the invoice's addresses and totals onto second lines. Drawn at 93%, a line holds about as many words as a usual face at the same size, every slide fits and the invoice keeps each value on one line (Fit). The type scale above is the nominal one; the 16 px reading size is drawn at about 15 px, which stays open because the face's letters are simple and widely spaced (D-23).
- One weight range, 400 to 800, and an italic at 400. Display and figures take 800, so a figure wins by weight (D-28); headings and labels take 700 and text 400, three weights in all (D-20), and the whole set is 152 KB (D-30). The italic ships at 400 only, because no component sets bold italic and a second italic file would pass the budget.
- Lone figures are lining and proportional, tables and totals tabular, and the face's tabular set leaves the hyphen at its own width, so an invoice number and a phone number read as written (D-28). The face's own hyphen is kept, about 0.48 em wide: beside figures about 0.65 em wide it reads in INV-2026-013 or a phone number as a hyphen, not a dash.
- Marker violet `#7c34c4` as the one accent: a page needs one colour that reads as a link on white at 6.4:1, and violet is the yellow's opposite, so a figure in violet wearing a yellow halo is the brightest thing on a page without a second accent (D-14). The violet stays although Sticker Book, also playful, uses a violet accent too: every free hue a link can take on white lands nearer some other design, D-08 passes between the two, and Mild Panic's warning-yellow cover, its hand-lettered face and the halo round its figure tell the two apart at a glance.
- Ink navy, violet and amber sit at three lightnesses by day and by night, so a budget chart read in a loading bay or printed in grey keeps its series apart (D-19).
- `--gradient-accent` is the same yellow as the cover, so a post in a feed is a cover; `--gradient-surface` is the plain cool desk, so the one yellow halo on a sheet is the brightest thing on it. A yellow desk would tell an invoice's reader nothing the cover has not, so on an invoice the card is carried by the halo round the amount due, with the truss and its lit lamp heading the letterhead.
- `--surface-raised` is the page by day and the lifted surface-variant by night; `--backdrop` is `none`, `--display-case` `none` and `--initial-letter` `normal`: no frost over a run sheet, no capitals that shout, and no drop cap, because a run sheet opens on a time, not a letter.
- `--shadow-1` to `--shadow-3` come from one light in the marker ink by day; by night a faint edge and a step of lightness instead (D-41, D-17).
- `--rule-weight` is 1.5 px, a marker line rather than a hairline, so a printed run sheet's rows survive a photocopier; `--rule-style` stays solid.
- `--ornament` is `none`: a mark under every title would be one more bar under a heading, and the panic already has its corner.
- `--motion-enter` is one 260 ms jolt with a small overshoot (motion 1), and `--motion-ambient` is `none`: nothing in a document may keep moving (D-42, D-43).
- `--logo`, `--logo-dark` and `--logo-on-primary` give the truss and its lamp in marker ink with a yellow lens on the page, all ink on the yellow cover, and near-white with a yellow lens on the night cover and the dark page. Truss is the material every event is hung from, and a stage lamp swinging a few degrees on its cable is as much panic as a mark should hold. Three wide bays keep the truss a beam rather than a zigzag at 24 px, and the lamp in its yoke keeps it from reading as a pendant light or a bell (D-45).
- Rejected: a hazard-tape design, black and yellow diagonal stripes framing every page. Unmistakable, but it reads as danger rather than a deadline, and stripes under a run sheet would fight every line of it.
- Rejected: a dark, neon "show day" design, a black ground with glowing type in several colours. Exciting in the venue, but it fails a printed call sheet, and a tired crew member at dawn needs a white page.
