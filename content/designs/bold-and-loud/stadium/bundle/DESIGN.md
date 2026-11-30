---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Stadium
description: A floodlit pitch. Deep green mown in broad stripes on every cover and, pale, behind every sheet, floodlight white, stencilled letters, and figures hung in framed number plates. For fixture lists, league tables and club invoices.
colors:
  primary: "#034500"
  on-primary: "#ffffff"
  secondary: "#111d3e"
  on-secondary: "#ffffff"
  tertiary: "#c2451b"
  neutral: "#6f7d72"
  surface: "#e7efe8"
  on-surface: "#121a14"
  surface-variant: "#dce6dd"
  on-surface-variant: "#435047"
  outline: "#7f8c82"
  error: "#b3261e"
  band: "#0f5a24"
  on-band: "#f3f6f1"
  dark:
    primary: "#8be3a0"
    on-primary: "#0f1a12"
    secondary: "#86a4e6"
    on-secondary: "#0f1a12"
    tertiary: "#d0602e"
    neutral: "#7a8a7f"
    surface: "#0f1a12"
    on-surface: "#e8efe9"
    surface-variant: "#17241a"
    on-surface-variant: "#a9bcae"
    outline: "#5d6e61"
    error: "#ff8a80"
    band: "#0f5a24"
    on-band: "#f3f6f1"
typography:
  display-lg:
    fontFamily: Bikeshed Stadium Display, Arial, sans-serif
    fontSize: 54px
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: -0.01em
  display-md:
    fontFamily: Bikeshed Stadium Display, Arial, sans-serif
    fontSize: 40px
    fontWeight: 400
    lineHeight: 1.06
    letterSpacing: -0.01em
  display-sm:
    fontFamily: Bikeshed Stadium Display, Arial, sans-serif
    fontSize: 30px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Stadium Display, Arial, sans-serif
    fontSize: 30px
    fontWeight: 400
    lineHeight: 1.15
    letterSpacing: 0.01em
  headline-md:
    fontFamily: Bikeshed Stadium Text, Arial, sans-serif
    fontSize: 23px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: 0em
  headline-sm:
    fontFamily: Bikeshed Stadium Text, Arial, sans-serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Stadium Text, Arial, sans-serif
    fontSize: 23px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Stadium Text, Arial, sans-serif
    fontSize: 17px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Stadium Text, Arial, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.04em
  body-lg:
    fontFamily: Bikeshed Stadium Text, Arial, sans-serif
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Stadium Text, Arial, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Stadium Text, Arial, sans-serif
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Stadium Text, Arial, sans-serif
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: 0.06em
  label-md:
    fontFamily: Bikeshed Stadium Text, Arial, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: 0.08em
  label-sm:
    fontFamily: Bikeshed Stadium Text, Arial, sans-serif
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: 0.1em
rounded:
  sm: 2px
  md: 3px
  lg: 4px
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
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 300ms
    timingFunction: cubic-bezier(0.2, 0.8, 0.2, 1)
  surface-exit:
    duration: 150ms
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
    padding: 32px
  scoreboard:
    backgroundColor: "{colors.band}"
    textColor: "{colors.on-band}"
    typography: "{typography.display-md}"
    padding: 32px
  callout:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 16px
  table-header:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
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
    typography: "{typography.label-md}"
    rounded: "{rounded.sm}"
    padding: 4px
---

## Overview

**Purpose.** For players, coaches and parents checking a Sunday football league's fixtures, table or season fees, on a phone at the touchline or pinned up in the clubhouse. In the first second they should feel the lift of walking out under the floodlights: the pitch, the board, and their number on it.

**Temperament.** Density 2, tempo 3, motion 1. A page holds a full round of fixtures or a table of twelve teams without crowding; the eye is thrown from big stencilled figures to steady small type; the only motion is a plate flipping once into place.

**Stance.** Bold: pitch green carries every cover and band, mown in stripes, and the page itself is floodlight white.

**Calling card.** The mown pitch, carried by `--gradient-brand`: deep green cut in broad stripes of two greens on every cover, band and title slide, and the same mowing, pale, under every sheet and slide through `--gradient-surface`, so even an invoice lies on the grass.

Stadium is a football ground on match day: grass mown in broad stripes, a scoreboard of hand-hung number plates, and the pitch's white lines. Its type is the stencil on the board and on the kit bags; its colour is the pitch.

Use it for documents read by a team and its supporters: fixture lists, league tables, a club's invoice for fees, a cup draw, a training plan. It is the wrong choice for a legal notice or a long report; Classic and Plain suit those.

Two faces carry it. Bikeshed Stadium Display, a renamed subset of Saira Stencil One, sets every display size and the largest headline in stencilled letters, the lettering painted on a board. Bikeshed Stadium Text, a renamed subset of Saira, sets everything read at 400, 600 and 700 with its italic; the two are drawn as a family, so the stencil and the text share their shapes.

The sample logo is a floodlight tower: a tapered mast under a head of six lamps lit amber. It has no letters, so it never contradicts the name a document carries; a league replaces it with its own badge.

## Colors

Pitch, floodlight and the two teams.

- **Primary, grass green `#034500`:** links, the main action, a table's header, a figure on a plate. 9.7:1 on the page. By night the floodlit green `#8be3a0`.
- **On-primary, white:** text on a green button or header, 11.3:1. By night the ink `#0f1a12`.
- **Secondary, away navy `#111d3e`:** the second team, the second button, a badge, the second series of a chart. By night `#86a4e6`.
- **Tertiary, signal orange `#c2451b`:** the third series of a chart, never text. By night `#d0602e`.
- **Lamp amber `#f2b33a`:** the logo's lamps, a block only.
- **Neutral `#6f7d72`:** list markers and chart axes.
- **Surface `#e7efe8` and on-surface `#121a14`:** floodlight white with the green of the grass in it, and a deep green-black. By night the page is the pitch in the dark, `#0f1a12`, and the ink `#e8efe9`.
- **Surface-variant `#dce6dd` and on-surface-variant `#435047`:** a fact box, code, a table's header row; captions and notes. By night `#17241a` and `#a9bcae`.
- **Outline `#7f8c82`:** rules and input edges at 3:1. By night `#5d6e61`.
- **Error `#b3261e`:** errors, always with the word. By night `#ff8a80`.
- **Band `#0f5a24` and on-band `#f3f6f1`:** the pitch a cover, a masthead or a title slide is drawn on, mown in two greens. By night it stays the same pitch, `#0f5a24` mown with `#0c5020`, under the floodlights, a step lighter than the page, with floodlight-white type at 7.7:1.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 15.1:1 | 15.3:1 |
| on-surface-variant on surface | 7.2:1 | 8.9:1 |
| primary on surface (links) | 9.7:1 | 11.6:1 |
| on-primary on primary | 11.3:1 | 11.6:1 |
| on-band on band | 7.7:1 | 8.9:1 |
| on-secondary on secondary | 16.5:1 | 7.2:1 |
| error on surface | 5.6:1 | 7.8:1 |

Floodlight white keeps 7.7:1 on the lighter of the mown stripes by day and by night, and 11.8:1 on the deeper mowing of a post; the ink keeps 13.1:1 on the pale mowing behind a sheet.

**Charts** take grass green, away navy and signal orange, each at least 4.3:1 on the page and apart in lightness as well as hue; label each series directly, as a scoreboard names its teams. A quantity is a ramp of green from the surface-variant to the primary.

## Typography

Scale ratio 1.333, from a 17 px body: 13, 17, 23, 30, 40 and 54 px. A perfect fourth gives tempo 3 its jumps, from the board's figures to the small print of a fixture.

- **Display, 54, 40 and 30 px:** Saira Stencil One, leading 1.05 to 1.1, tracked in by 0.01 em. A score, a date, a cover's headline, in the case they are typed in. Its figures are lining and proportional, so a lone 1 sits tight to the next figure, and its weight makes a figure plainly the focal point of a slide.
- **Headline, 30 px in the stencil, then 23 and 17 px in Saira at 700:** a round's heading or a slide's title in stencil, a section or a team's name in the text face, all in sentence case.
- **Title, 23 and 17 px at 600, 13 px at 700 tracked 0.04 em:** a fixture's teams, a column head, a division's label.
- **Body, 20, 17 and 15 px at 400:** 17 px at 1.55 for reading, untracked; 20 px for a lede or a slide's body; 15 px for notes and the rules of the competition.
- **Label, 15, 13 and 12 px at 600:** tracked 0.06 to 0.1 em, for buttons, table headers and a kit number.

In print, body is 11.25 pt and the smallest label 8 pt.

## Layout

A 12-column grid, 1120 px wide with 24 px gutters; prose keeps to about 66 characters. A fixture list is a table across all twelve; a league table puts the team in five columns and its figures in seven narrow ones. A sheet for paper is US Letter with 0.6 in margins, held in one pair of size properties beside its `@page` rule.

Spacing is xs 4 px, sm 8 px, md 16 px, lg 32 px and xl 56 px. Plates in a row are lg apart, so their frames never touch; a round opens with xl above it.

On a phone at 320 px a table keeps its team and points columns and lets the rest scroll inside its frame; display sizes step down one level.

## Elevation & Depth

Plates hang on the board. A card is a number plate: white on `--surface-raised`, framed by `--shadow-2` in the board's green, 3 px round the plate, with a short soft fall beneath it as it hangs, blurred 8 px; the ring is the plate's only edge. `--shadow-1` is a hairline of the green for a slide or a chip, and `--shadow-3` a dark frame with a longer neutral fall for a dialog.

By night a plate is the lit scoreboard, lifted by lightness, `#17281c` on the `#0f1a12` page, ringed in floodlight at 40 % so it holds its edge even on the pitch, with a faint light along its top; there is no drop. There is no glow and no glass. Print drops every shadow and the pale mowing; the frames print as rules.

## Shapes

Machined, like a painted board's plates: sm 2 px, md 3 px, lg 4 px; full only for an avatar. Rules are 2 px solid (`--rule-weight`), the white lines of the pitch.

The **pattern** is a penalty area: the goal line, the penalty box, the goal area, the spot and the arc, in floodlight white at 24 % strength, drawn open in the top-right corner of a 1600 by 1000 px tile, about 215 by 75 px, its arc ending near y 98, so on a cover, a post and a phone it sits above the card or beside the logo, where no headline reaches. There is no ornament: the pitch and its lines say it, and a title needs nothing under it.

## Motion & Micro-interaction

A plate arrives with `--motion-enter`: it drops open from a fold, 6 px above and squashed to 70 % of its height, into place in 300 ms, the way a number plate is flipped onto the board. Then everything is still (`--motion-ambient: none`).

Interface feedback is quick: 90 ms for a state change, 300 ms for something opening, 150 ms for something closing. Print is still, and a reader who asks for reduced motion sees no entrance at all.

## Voice & Content Strategy

Stadium talks like a good league secretary on the tannoy: the fixture, the pitch, the kick-off, and what to bring. `VOICE.md` has the detail:

- **Tone:** brisk, fair and warm. Every team named the same way, every time.
- **Fixtures:** home team first, then pitch and kick-off: Harbour Rovers v Mill Lane, pitch 2, 10:00.
- **Dates:** Sunday, March 7; a weekday always.
- **Results:** only the scores the league records; never a prediction.
- **Money:** fees with what they cover, totals that add up.

## Components

- **Buttons:** green `button-primary` with white type and navy `button-secondary`, label-lg, md corners, 44 px high.
- **Link:** green, body size, underlined.
- **Number plate:** the card, on `--surface-raised` and framed by `--shadow-2`, lg corners, holding one figure in the stencil and its label beneath; a lit panel by night.
- **Scoreboard:** the band, display-md in floodlight white on the mown pitch, for a cover or a round's opener.
- **Callout:** surface-variant with md corners, for a rule of the competition.
- **Table:** `table-header` in label-md on the green, 2 px rules between rows, tabular figures right-aligned.
- **Divider:** the 2 px rule.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** label-sm in white on navy, sm corners, for a division such as Div 2.
- **Status done:** label-md in green beside the word Played.
- **Highlight:** label-md in navy, for a fixture moved.
- **Icon:** neutral, solid, square-ended, at text size.
- **Error text:** error colour with what went wrong.
- **Code:** label-md on surface-variant.

## Do's and Don'ts

- Do let the pitch carry every cover, band and title slide, and lay sheets and slides on its pale mowing.
- Do put every figure that matters on a plate, one figure a plate, in the stencil.
- Do name the home team first and give every fixture its pitch and kick-off.
- Do keep the penalty area to the top right of a cover, never behind a headline or a table.
- Do check the dark scheme, where plates become the lit scoreboard and keep a floodlit ring.
- Don't set body text, captions or a team list in the stencil.
- Don't put the amber or the orange behind text; they are lamps and a chart's third series.
- Don't give a plate a border and a frame, or round its corners past 4 px.
- Don't predict a result or rank a team the league has not ranked.
- Don't animate anything once it is on the board.

## Decisions

- Ground: floodlight white `#e7efe8` with the green of the grass in it, and a deep green-black ink, because the Purpose is a ground on match night and a page that read as plain office white would lose the pitch.
- Type pair: Saira Stencil One for display and Saira for reading, one family's stencil and its text, because a scoreboard's painted figures and a fixture list's small print should look like they came from the same club.
- Accent: grass green as the one accent, for links, the main action and a plate's figure; the lamp amber is kept to the logo and the away navy to the second team and the second series of a chart.
- Calling card: the mown pitch in `--gradient-brand`, two greens of one hue in 96 px stripes, because the pitch is what a player sees walking out and what a reader keeps; `--gradient-surface` lays the same mowing, pale, behind every sheet and slide, so the invoice and the deck carry it too.
- Number plates: `--surface-raised` and `--shadow-2` make every card a plate hung on the board, white by day and lit by night, because the Purpose's reader is looking for their number; they are the design's main component, not its calling card.
- `--shadow-1` to `--shadow-3`: the board's green as a ring with a short soft fall by day, one light from above, never a hard offset; by night a floodlight ring at 40 % that keeps a plate's edge on the dark pitch, and lightness instead of a drop.
- `--gradient-accent`: the pitch under the floodlights, a deeper green mown in the same 96 px stripes, so a post is the same ground as a cover.
- `--pattern`: a penalty area, faint and open, in the tile's top-right corner, because the pitch's lines are the ground's own drawing and that corner sits above a cover's card; no repeat shows on a cover.
- No `--ornament`: the pitch and its lines are already two marks, and a bar under a title would be a third.
- `--rule-weight: 2px`: rules are the pitch's white lines, firm enough to divide a fixture list.
- `--display-case: none`: slide titles and round headings are sentences, and the stencil reads them best in the case they are typed in.
- The logo properties: the floodlight tower in green with amber lamps on the page, and in floodlight white on the pitch and the dark page.
- `--motion-enter`: one 300 ms flip into place, because motion 1 allows an arrival and a plate is flipped onto the board; `--motion-ambient: none`.
- `--glow: none`: floodlights light the pitch, not the figures.
- The dark scheme keeps the day's pitch as the night cover, `#0f5a24` mown with `#0c5020`, because a match under the floodlights is played on the same grass, and the mowing is what tells this cover from every other deep green one.
- Scale ratio 1.333 from a 17 px body, because tempo 3 needs big steps and the board's figures reach 54 px in five.
- Rejected: a dark immersed scoreboard, black ground with amber dot-matrix figures throughout. Exciting on screen, but it prints as slabs of toner and dot-matrix figures tire the eye in a long fixture list.
- Rejected: a sports-brand look, italic heavy sans, diagonal slashes and a gradient of two team colours. It is what every kit supplier's page looks like, and the diagonal gradient is the generic shortcut.
