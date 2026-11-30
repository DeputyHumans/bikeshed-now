---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Alpine
description: Snow-white paper, slate ink, glacier-blue contour lines and one summit-marker red, with a condensed signpost face over a plain, open sans. For the bookings, bills, route descriptions and conditions bulletins a mountain hut and its guides hand to walkers and climbers.
colors:
  primary: "#db000e"
  on-primary: "#ffffff"
  secondary: "#1e5271"
  on-secondary: "#ffffff"
  tertiary: "#7d8f9e"
  neutral: "#8694a1"
  surface: "#f3f7fa"
  on-surface: "#1a232a"
  surface-variant: "#ebf0f4"
  on-surface-variant: "#4f5d68"
  outline: "#cfd9e1"
  error: "#904529"
  band: "#e4f1f9"
  on-band: "#193043"
  dark:
    primary: "#fd6e62"
    on-primary: "#0e171f"
    secondary: "#5e8cac"
    on-secondary: "#0e171f"
    tertiary: "#c9d2da"
    neutral: "#7b8894"
    surface: "#0e171f"
    on-surface: "#e5ecf1"
    surface-variant: "#18222b"
    on-surface-variant: "#abb9c7"
    outline: "#2a3742"
    error: "#e99578"
    band: "#1a2b39"
    on-band: "#e5ecf1"
typography:
  display-lg:
    fontFamily: Bikeshed Alpine Display, sans-serif
    fontSize: 51px
    fontWeight: 500
    lineHeight: 1.08
    letterSpacing: -0.01em
  display-md:
    fontFamily: Bikeshed Alpine Display, sans-serif
    fontSize: 42px
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: -0.01em
  display-sm:
    fontFamily: Bikeshed Alpine Display, sans-serif
    fontSize: 35px
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Alpine Display, sans-serif
    fontSize: 29.5px
    fontWeight: 500
    lineHeight: 1.15
    letterSpacing: 0.01em
  headline-md:
    fontFamily: Bikeshed Alpine Display, sans-serif
    fontSize: 24.5px
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: 0.012em
  headline-sm:
    fontFamily: Bikeshed Alpine Display, sans-serif
    fontSize: 20.5px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: 0.015em
  title-lg:
    fontFamily: Bikeshed Alpine Display, sans-serif
    fontSize: 20.5px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.015em
  title-md:
    fontFamily: Bikeshed Alpine Text, Arial, sans-serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Alpine Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.005em
  body-lg:
    fontFamily: Bikeshed Alpine Text, Arial, sans-serif
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Alpine Text, Arial, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Alpine Text, Arial, sans-serif
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Alpine Display, sans-serif
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.06em
  label-md:
    fontFamily: Bikeshed Alpine Display, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.07em
  label-sm:
    fontFamily: Bikeshed Alpine Display, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.06em
  code-md:
    fontFamily: ui-monospace, monospace
    fontSize: 14.5px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
rounded:
  sm: 2px
  md: 4px
  lg: 6px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 40px
motion:
  fast:
    duration: 160ms
    timingFunction: cubic-bezier(0.2, 0.8, 0.3, 1)
  normal:
    duration: 360ms
    timingFunction: cubic-bezier(0.2, 0.8, 0.3, 1)
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 12px
    height: 44px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 12px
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
    textColor: "{colors.on-surface}"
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
    textColor: "{colors.secondary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.sm}"
    padding: 4px
  status-done:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
    typography: "{typography.label-md}"
  icon:
    textColor: "{colors.neutral}"
  chart-third:
    backgroundColor: "{colors.tertiary}"
    textColor: "{colors.on-surface}"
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

**Purpose.** For the walkers and climbers who stay at a mountain hut and go out with its guides, and the papers the hut hands them: the hut booking and its bill, the route description, the morning conditions bulletin and the kit list. Picture a good walker's map opened at the hut door: white paper, the ground drawn in contour lines, and one red mark on the thing that matters.

**Temperament.** Density 2, tempo 1, motion 1. A route description holds a lot (times, heights, grades, turn-back hours, kit) and is read slowly, twice, the night before a start at dawn, so the pace is even and the steps of size are small; one short arrival, and nothing else moves.

**Stance.** Quiet: the paper is white and the ink is slate; summit red marks only a link, the figure that matters and the trig point on the map, and glacier blue only draws lines. A cover is the snowfield itself, with the map in its corner.

**Calling card.** The corner of a walker's map: a summit drawn in closed contour lines, two of them heavier as index lines, the ice above the upper lines tinted glacier blue and a red trig point at the top, in the top-right corner of every cover, title slide, social card and the page's first screen, carried by `--pattern`; three of the same closed lines in the top-right corner of the desk under an invoice or a booking, a loop round each of two summits and one round both, carried by `--gradient-surface`. The waymarked boulder of `--logo` and the route's height profile under a title (`--ornament`) support it.

Alpine is the paper a mountain hut runs on. It takes its look from what a walker carries out of the door: a folded map with its contour lines and its red trig points, a route card with heights and times, the painted waymarks on the rocks above the trees, and the hut's own signpost lettering. The paper is a white with the faintest cool tint, the ink a slate that is nearly black, and the one colour that speaks is summit red, the red of a trig point and of the stripe on a waymark.

Two faces share the page. Bikeshed Alpine Display, a renamed subset of Barlow Condensed, sets names, titles and headings at a medium weight and tracked a little open, as lettering on a hut's signpost is: legible from across a path, never shouted. Bikeshed Alpine Text, a renamed subset of Barlow, sets everything that is read, with a true italic for the names of routes and passes and a bold for a time not to miss.

Use it for a hut booking and its bill, a route description, the day's conditions bulletin, a kit list and a guide's invoice.

What is real and what is a stand-in: nothing here is a person's own material. The sample logo, a boulder with the mountain waymark painted on it and no letters, is a placeholder a hut replaces with its own sign; the map in the corner is drawn for this design and shows no real mountain; Summit Hut Guides and its figures are made up.

## Colors

Colour is used as a map uses it: ink for words, blue for the shape of the ground, red for the one thing a walker must not miss.

- **Primary, summit red `#db000e`:** links, the figure that matters (the amount due, a turn-back time), the trig point on the map and the red stripe of the waymark. Never a whole block.
- **On-primary, white:** text on red, which here means a button on screen.
- **Secondary, glacier blue `#1e5271`:** the deep blue of ice in shadow: a secondary button, a status such as Confirmed, and the second series in a chart.
- **Tertiary, granite `#7d8f9e`:** the third series in a chart, and nothing else.
- **Neutral `#8694a1`:** list markers, icons, the dots between a time and a height.
- **Surface `#f3f7fa` and on-surface `#1a232a`:** snow-white paper with the faintest cool tint, and a slate ink.
- **Surface-variant `#ebf0f4` and on-surface-variant `#4f5d68`:** a pale panel for a table's head or an aside; times, heights, captions and footers.
- **Outline `#cfd9e1`:** fine rules between rows and sections.
- **Error `#904529`:** a rust brown, so an error is never mistaken for the red that marks the summit or the amount due.
- **Band, snow `#e4f1f9`, and on-band, glacier ink `#193043`:** the ground of a cover, a title slide, a social card and the band on a phone, drawn as snow in light shading to the glacier's blue shadow toward its foot, `#eef6fb` to `#d3e6f3`, one hue all the way.

In the dark scheme the paper is a night slate `#0e171f`, the ink `#e5ecf1`, summit red lightens to `#fd6e62` with a quarter less chroma so it reads as a link without glaring, and a sheet or a card is lifted to `#142029` with a hairline instead of a shadow. The band is a deep glacier night, `#1a2b39`, with light words and the map drawn in pale ice, so a cover is never the brightest thing in a dark room. Printing always uses the light scheme.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 14.8:1 | 15.2:1 |
| on-surface-variant on surface | 6.3:1 | 9.0:1 |
| primary on surface (links) | 4.9:1 | 6.5:1 |
| primary on surface-variant | 4.6:1 | 5.8:1 |
| on-primary on primary | 5.2:1 | 6.5:1 |
| on-secondary on secondary | 8.4:1 | 5.0:1 |
| error on surface | 6.4:1 | 7.8:1 |
| on-band on band | 11.8:1 | 12.2:1 |

**Charts** take, in order: summit red `#db000e`, glacier blue `#1e5271`, granite `#7d8f9e`, then the rust `#904529` and the slate `#4f5d68`, each at 3:1 or more on the paper. Red, blue and granite step in lightness as well as in hue (OKLCH 0.56, 0.42 and 0.64), so they stay apart as bars side by side and on a black-and-white printer; label each series directly. By night they step the other way: glacier blue `#5e8cac` at 0.62, red `#fd6e62` at 0.71, pale granite `#c9d2da` at 0.86. Quantities use a ramp of glacier blue from `#ebf0f4` to `#1e5271`, as a map tints height.

## Typography

Scale ratio 1.2, from 17 px body text: 14, 17, 20.5, 24.5, 29.5, 35, 42 and 51 px. In print the sizes are set in points: 17 px body is 11.25 pt, 15 px is 10 pt, and a 42 px figure is 27.75 pt.

- **Display, 51, 42 and 35 px, condensed:** a hut's name on a cover at 500, the figure that matters at 600 in summit red, so a turn-back time or an amount due wins by weight and colour. Tracked in only by −0.01 em, the least the scale allows, because signpost lettering stays open, and set at 1.08 to 1.1.
- **Headline, 29.5, 24.5 and 20.5 px, condensed at 500 and 600:** a document's title and its section headings, tracked open by 0.01 to 0.015 em as a signpost's words are. Sentence case: a route is named, not shouted.
- **Title, 20.5 px condensed at 600, then 17 and 14 px in the text face at 700:** a stage of a route, then a hut, a pass or an item of kit.
- **Body, 20, 17 and 15 px at 400:** 17 px at 1.55 is a route description read by a head torch, kept under 75 characters a line; 15 px for times and heights in a table and for footers; 20 px for the one paragraph that opens a bulletin.
- **Label, 15, 14 and 13 px, condensed at 600 and tracked 0.06 to 0.07 em:** the small words of a signpost and a map's legend: From, Bill to, Height, Time, Grade.

Barlow's figures are lining and proportional by default, so a lone time or a height on a cover sets a 1 that leaves no gap and a 0 that never reads as an O; tables ask for tabular figures, which the face carries, and its hyphen keeps its own width, so "INV-2026-013" and "(555) 010-0142" stay close-set. The bold ships without a hyphen, because Barlow's bold one is wider than the rest; a bold hyphen is drawn by Arial, the next face in the stack, whose hyphen is short. Use the true italic for the names of routes, passes and huts in running text.

## Layout

A document is a fixed US Letter sheet whose padding is its margin, 0.6 in or more on every side. The grid is one text column with an optional side column a third as wide for times, heights and grades, set with a lg gutter, the same on every sheet; a route description runs stage by stage down the main column with its time and height in the side column, as a route card does. A booking and its bill open with the hut and the dates, then the beds, the meals and the guide, then the total. Each sheet of more than one carries a footer with the document's name and "2 / 3". Switching to A4 is one pair of properties in the document, as its `AGENTS.md` says.

Spacing: xs 4 px between a time and its height, sm 8 px between lines of an entry, md 16 px between entries and paragraphs, lg 24 px before a section heading, xl 40 px between a booking's head and its first table. On a phone at 320 px the side column folds under the stage it belongs to, so a time is never separated from its step.

## Elevation & Depth

On paper, none: a walker's map is flat. On screen by day a sheet sits on a pale desk with a soft shadow from one light above (`--shadow-2`: a 1 px contact shade and a soft fall in the slate ink), which is the card's only edge; `--shadow-1` is the faintest contact shade and `--shadow-3` lifts the one thing that floats. By night nothing casts a shadow: a sheet or a card is lifted to `#142029` and edged with one hairline, `--shadow-2` drawn as a 1 px ring in `#2a3742`, and that ring is its only edge. Print drops them all.

## Shapes

Corners are nearly square, as a map's and a route card's are: sm 2 px, md 4 px, lg 6 px, and full only for a small round marker. Rules are 1 px in the outline colour between rows and sections (`--rule-weight`).

The one large shape is the **map** in the corner (`--pattern`): about 480 by 110 px of contour lines at the top right of a 1600 by 1000 tile, closed where the ground closes them, two index lines at 4.5 px and the rest at 2.6 px in a deep glacier blue `#2c5a7d`, opaque, so the map still reads where a slide shows it at half strength and on a gallery's 400 px thumbnail, the ice above the two upper levels tinted `#c2dbee` and `#a1c6e3`, and a red trig point, a triangle with a white dot, at the summit; it fades out between y 78 and y 120 and toward x 1120, so it stays above the first screen's figure card and clear of every title. The **ornament** under a title is the route's height profile, 240 by 24 px: a glacier blue line over a pale fill, with the red trig point at its summit and no rule on either side.

## Motion & Micro-interaction

One arrival. A sheet or a card clears into view over 360 ms (`--motion-enter`): up 6 px from a 2 px haze, as a summit comes out of cloud, easing out and ending at rest. Buttons and links change colour in 160 ms. Nothing loops and nothing moves on paper or for a reader who asks for reduced motion.

## Voice & Content Strategy

Alpine writes as a hut warden or a guide writes to people about to go out on the hill: plain, exact, a little dry, and clear about what keeps them safe. `VOICE.md` holds the detail:

- **Facts first:** times as 4:30 am, heights in metres with feet beside them for a US reader, grades as the guide gives them.
- **The turn-back time is never hidden:** it goes in the first lines of a route description and in summit red.
- **Kit by name and number:** "two litres of water", not "plenty of water".
- **Capitalization:** sentence case for headings, capitals only in tracked labels.
- **Money and dates:** US style, $1,140.00 and July 18; a bill says what each night and each day of guiding costs.

## Components

- **Buttons:** on screen only, summit red `button-primary` and glacier blue `button-secondary`, label-lg, md corners, 44 px tall so a gloved thumb can press one.
- **Link:** summit red in the body size, underlined. In print, write the address out in full.
- **Card:** paper with lg corners and one edge: the soft shadow by day, the hairline ring by night.
- **Callout:** pale with md corners, for a warning such as "Ice on the upper path until 9:00 am", always with its words, never by colour alone.
- **Table:** `table-header` in label-md on the pale variant, fine `divider` rules, tabular figures, times and heights right-aligned.
- **Divider:** the outline at 1 px.
- **Caption:** body-sm in on-surface-variant, for a time, a height or a note under a figure.
- **Badge:** label-sm in glacier blue on the pale variant, sm corners, for a status such as Confirmed or Waiting list.
- **Status done:** label-md in glacier blue, for a booking paid in full.
- **Icon:** neutral, small, beside a time or a height at most.
- **Error text:** rust, with its words.
- **Code:** monospace on the pale variant, sm corners, for a booking reference.

## Do's and Don'ts

- Do put the turn-back time and the amount due in summit red, and nothing else on the page.
- Do give every time with am or pm and every height in metres, with feet beside it for a US reader.
- Do keep the map in its corner; it never runs under a word.
- Do check a route description on US Letter and A4, and in black and white.
- Do use the condensed face for names and headings and the text face for everything read.
- Don't set a heading in capitals; a hut's signpost is in sentence case.
- Don't draw a second colour block or a red slab; red is a mark, never a ground.
- Don't use colour alone for a warning or a status; a printout may be black and white.
- Don't put a photograph or a pattern behind a table of times.
- Don't set body text below 15 px (10 pt).

## Decisions

- The text face is Barlow, renamed Bikeshed Alpine Text, because a route description is read by a head torch and on a phone in the wind, and Barlow's low contrast, open counters and plain figures hold up there, with a true italic and a bold; it is not a face every interface already uses (D-21).
- The text face's bold ships without the hyphen and the text stack names Arial next, because Barlow's bold hyphen is wider than its other hyphens and would spread a bold reference such as INV-2026-013; Arial's is short, so an id reads the same at every weight.
- The display face is Barlow Condensed, renamed Bikeshed Alpine Display, at 500 for names and headings and 600 for figures and labels, tracked a little open, because the Purpose is the paper of a mountain hut and its lettering is the signpost's: narrow, sturdy and legible from across a path, set as signage and never as a poster; the pair is new in the catalogue (D-08).
- The display sizes are tracked in by −0.01 em, the least the scale allows, and headings, titles and labels are tracked open, because signpost lettering keeps its letters apart and a condensed face tracked tight closes up (D-25).
- The paper is a white with the faintest cool tint (`#f3f7fa`) and the ink a slate (`#1a232a`), so the page reads as snow light and still prints as plain white paper (D-13).
- The accent is summit red (`#db000e`), because the red trig point on a map and the red stripe of a waymark are what a walker looks for, and the Stance keeps it to that: a link, the figure that matters, the trig point. It is the clear signal red of waymark paint, nearer scarlet than crimson.
- In a deck the templates paint list bullets, section and step numbers, kickers, a timeline's dates and every chart's first series in the primary, so summit red appears on most slides. It stays, because the red of a waymark is the design's one colour and a calmer red would lose it; on a slide it marks only these small things and the figure that matters, and it is never a ground (D-14).
- The calling card is the corner of a walker's map, because contour lines round a summit with a red trig point are the one picture every walker at a hut has in their hand, and a map's corner is quiet enough for a booking. `--pattern` (`graphics/contours.svg`) draws it from a height field: a summit with a steep north-east face and a long south-west slope, a lower shoulder joined by a saddle, every line closed where the ground closes it, index lines heavier and the ice above the upper lines tinted. It keeps to x 1120 and beyond and fades out between y 78 and y 120 of the tile, so on the page it sits beside the logo above the figure card, and on a title slide, a social card and a phone it fills the top-right corner.
- `--gradient-surface`, the desk under an invoice or a booking, carries three of the map's closed contour lines in its top-right corner, a loop round a summit set well to the left of the outer line's centre, a smaller loop round a lower knoll near the corner, and one line round both, as a map draws a saddle, so the gaps between them widen and narrow as a slope's do, `#b4c9d9` and `#bccfdd` on the pale desk by day and `#2b3c4b` and `#26394a` on the page colour by night, so they read as a map's lines and never as rings round one centre or a repeated coil, and the card reaches the invoice without a word sitting on it.
- `band` is snow (`#e4f1f9`), and `--gradient-brand` and `--gradient-accent` shade it from `#eef6fb` to the glacier's blue shadow `#d3e6f3`, one hue's own range, because a cover should be the snowfield the map is drawn on, with the map in its corner; the red stays a mark and never becomes a ground.
- By night the band is a deep glacier night (`#1a2b39`) with light words and the map drawn in pale ice with a lighter red trig point (`graphics/contours-dark.svg`), because a snow-white cover would be the brightest thing in a dim room (D-17).
- `--ornament` is the route's height profile with the trig point at its summit (`graphics/ridge.svg`, and `graphics/ridge-dark.svg` by night), glacier blue `#3a6a8c` on paper at 3:1 or more, because a route description draws the climb that way; it has no rule on either side and is drawn only on paper, under the page's title and a section slide's title, never on a cover.
- `--shadow-1` to `--shadow-3` are slate-tinted paper shadows from one light above, on screen by day only, because a sheet on a hut's table is the picture the Purpose wants; by night they are none or a 1 px ring, and a card is lifted to `#142029` (`--surface-raised`), because a shadow on a dark page is a smear (D-17).
- `--surface-raised` is a whiter paper (`#fbfdfe`) by day, so a card on the desk reads as a fresh sheet.
- The sample logo is a low granite boulder by the path, about 1.7 times as wide as it is tall, its outline angular and its top rising to one side, lit on its upper facet and shaded on its far one, with the mountain waymark painted straight onto its front facet, a white, a red and a white stripe running in from the rock's edge at the rock's own slope and stopping part-way with a brushed end, so it reads as paint on stone and not as a label stuck on; it has no upright side and no ridge in the middle, so at 16 px and in a deck's footer it reads as a stone and never as a hut or a shelter, because a waymark is the subject's own material and no other built-in's mark is a stone (D-45). `--logo` is the granite form for the paper; `--logo-on-primary` the same with a white keyline, so it reads on the snow band and on summit red; `--logo-dark`, and `--logo-on-primary` by night, a moonlit granite with a lighter red for the dark page and the night band.
- The secondary is a deep glacier blue (`#1e5271`) and the tertiary a granite grey (`#7d8f9e`), so red, blue and granite can be told apart as bars by lightness as well as hue, and in grey (D-19).
- The error colour is a rust brown (`#904529`), so a mistake is never confused with the summit red of a turn-back time or an amount due (D-71).
- `--motion-enter` is one 360 ms arrival from a 2 px haze, because the Temperament's motion is 1: the page arrives as a summit clears, once, and is still (D-42).
- `--rule-weight` is 1 px solid, the catalogue's plain rule, because the card is the map and a route card's rules are only there to keep rows apart.
- The scale ratio is 1.2 from 17 px, because tempo 1 wants small, even steps, and 17 px body keeps a route description readable by a head torch and at 11.25 pt on paper.
- Rejected: a summit-red cover with white signpost lettering, because a red slab is a warning sign and a sale, not a mountain, and the reds of the catalogue's covers are already full.
- Rejected: a dark granite cover with a serif set like an old guidebook, because a booking and a bill must print on white paper, and a black slab reads as night and danger before a walk.
