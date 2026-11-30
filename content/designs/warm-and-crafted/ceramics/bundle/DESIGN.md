---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Ceramics
description: A pottery studio's pages. Stoneware-white paper, a calm serif, celadon glaze green, soft corners and wide margins, and the foot of a glazed pot, bare speckled clay with the glaze running over it, in the corner of every cover. For commissions, class schedules and the letters a studio sends the people it makes for.
colors:
  primary: "#3f716b"
  on-primary: "#ffffff"
  secondary: "#2c4462"
  on-secondary: "#ffffff"
  tertiary: "#a86a3e"
  neutral: "#7d857f"
  surface: "#f4f2ed"
  on-surface: "#1f2622"
  surface-variant: "#e8efec"
  on-surface-variant: "#4a5650"
  outline: "#d4d9d3"
  error: "#a3302a"
  band: "#2f5b54"
  on-band: "#ffffff"
  dark:
    primary: "#bfe1d3"
    on-primary: "#1b1e1d"
    secondary: "#6788b3"
    on-secondary: "#1b1e1d"
    tertiary: "#c69b78"
    neutral: "#8a938d"
    surface: "#1b1e1d"
    on-surface: "#e9ece8"
    surface-variant: "#242927"
    on-surface-variant: "#bcc6bf"
    outline: "#3a423d"
    error: "#f29b8f"
typography:
  display-lg:
    fontFamily: Bikeshed Ceramics Display, Georgia, serif
    fontSize: 42.5px
    fontWeight: 400
    lineHeight: 1.12
    letterSpacing: -0.015em
  display-md:
    fontFamily: Bikeshed Ceramics Display, Georgia, serif
    fontSize: 35.5px
    fontWeight: 700
    lineHeight: 1.14
    letterSpacing: -0.012em
  display-sm:
    fontFamily: Bikeshed Ceramics Display, Georgia, serif
    fontSize: 29.5px
    fontWeight: 400
    lineHeight: 1.18
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Ceramics Display, Georgia, serif
    fontSize: 24.5px
    fontWeight: 400
    lineHeight: 1.25
    letterSpacing: -0.005em
  headline-md:
    fontFamily: Bikeshed Ceramics Display, Georgia, serif
    fontSize: 20.5px
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: 0em
  headline-sm:
    fontFamily: Bikeshed Ceramics Text, Arial, sans-serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Ceramics Display, Georgia, serif
    fontSize: 20.5px
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Ceramics Text, Arial, sans-serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Ceramics Text, Arial, sans-serif
    fontSize: 15px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Ceramics Text, Arial, sans-serif
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Ceramics Text, Arial, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.65
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Ceramics Text, Arial, sans-serif
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Ceramics Text, Arial, sans-serif
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0.03em
  label-md:
    fontFamily: Bikeshed Ceramics Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0.04em
  label-sm:
    fontFamily: Bikeshed Ceramics Text, Arial, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.05em
  code-md:
    fontFamily: ui-monospace, monospace
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
rounded:
  sm: 6px
  md: 12px
  lg: 22px
  full: 999px
spacing:
  xs: 6px
  sm: 12px
  md: 20px
  lg: 36px
  xl: 60px
motion:
  state-change:
    duration: 160ms
    timingFunction: ease-out
  surface-enter:
    duration: 420ms
    timingFunction: cubic-bezier(0.25, 1, 0.5, 1)
  surface-exit:
    duration: 240ms
    timingFunction: ease-in
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 20px
    height: 44px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 20px
    height: 44px
  link:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.body-md}"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.lg}"
    padding: 36px
  callout:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 20px
  table-header:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.label-md}"
    padding: 12px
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
    rounded: "{rounded.full}"
    padding: 6px
  status-done:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.label-md}"
  highlight:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
    typography: "{typography.label-md}"
  marker:
    backgroundColor: "{colors.tertiary}"
    rounded: "{rounded.full}"
    size: 10px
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
    padding: 6px
---

## Overview

**Purpose.** For the people a small pottery studio makes for, reading a commission and its invoice, a class schedule or a letter about a firing, at a kitchen table with time to spare. In the first second they should feel the hush of a studio between firings; in the next, that every date, size and price is set down with care.

**Temperament.** Density 1, tempo 1, motion 1. A page holds little and gives it room; the eye moves slowly, through small steps of size and wide margins; and the only motion is a section coming into focus once, as a glaze clears in the kiln.

**Stance.** Quiet: colour lives in type and rules, in a celadon link and a celadon rule, and in the glaze band itself; the pages are stoneware-white paper and an iron-grey ink.

**Calling card.** Bare speckled stoneware where the celadon glaze stops, as at the foot of a glazed pot: carried by `--pattern` in the corner of every cover, title slide, post and the design's own page, where the glaze runs in drips over iron-flecked clay; by `--gradient-surface`, the desk behind every sheet and slide, glazed along its top and stopping on a hard edge with drips over bare clay; and by `--ornament`, the same edge in a short strip under a title on paper.

Ceramics is a potter's studio on a quiet morning: shelves of bisqueware, a bucket of celadon glaze, a wheel wiped down for the day. It is slow and it is careful. A page gives each part room, the type is calm and a little old-fashioned, and colour is kept to the one glaze that defines the studio's work. The one mark of the hand is the place where glaze meets clay: a soft green edge, the iron specks in the stoneware showing through below it.

Use it for what a potter, a ceramic studio, a glassblower or any maker who sells by commission sends: a commission letter and its invoice, a class or open-studio schedule, a care card, a firing calendar. For a sale flyer or anything that has to shout, Clearance Sale or Broadside suit better.

Two faces. Bikeshed Ceramics Display, a renamed subset of Brygada 1918, sets display, headline and title roles: a warm book serif revived from a typeface cut in 1918, a little rough at its edges as a thrown pot is, with lining figures, so an invoice's number and a total read as figures. Bikeshed Ceramics Text, a renamed subset of Mulish, sets everything read: a soft, open sans with round ends, regular, semibold and bold with their italics, and tabular figures by default.

The sample logo is a tea bowl in profile: celadon glaze over its upper body, stopping in soft drips above bare, speckled clay and a narrow foot. It has no letters, so it never contradicts the studio name a document carries; a studio replaces it with its own.

## Colors

The studio's own materials: one glaze, the clay under it, and a cobalt and an iron-red for the rare note.

- **Primary, celadon `#3f716b`:** links, the main action, the rule under a title, the figure that matters. This is celadon where it pools thickest, deep enough to read as type. By night the pale glaze itself, `#bfe1d3`.
- **On-primary, white:** text on a celadon button. By night the dark clay `#1b1e1d`.
- **Secondary, cobalt `#2c4462`:** a second action, a class's date, a note in the margin, as a potter paints cobalt on white. By night `#6788b3`.
- **Tertiary, kaki `#a86a3e`:** the iron-red of a kaki glaze, for a chart's third series and the dot beside "Kiln full", never for words. Rarely. By night `#c69b78`.
- **Neutral `#7d857f`:** list markers, icons, chart axes.
- **Surface `#f4f2ed` and on-surface `#1f2622`:** stoneware-white paper, a warm grey rather than cream, and an iron-grey ink with a breath of green. By night a dark stoneware body `#1b1e1d` and a porcelain white `#e9ece8`.
- **Surface-variant `#e8efec` and on-surface-variant `#4a5650`:** pale celadon for a panel, a callout and the backdrop behind a sheet; captions, sizes and dates. By night `#242927` and `#bcc6bf`.
- **Outline `#d4d9d3`:** hairlines between rows and round cards. By night `#3a423d`.
- **Error `#a3302a`:** a missing measurement or a date that cannot be met, always with the word. By night `#f29b8f`.
- **Band `#2f5b54` and on-band white:** deep celadon for covers, title slides and mastheads, with white words. By night the same deep glaze, so a cover stays deep in a dim room.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 13.82:1 | 14.10:1 |
| on-surface-variant on surface | 6.86:1 | 9.57:1 |
| primary on surface (links) | 4.96:1 | 9.21:1 |
| primary on surface-variant | 4.75:1 | 8.10:1 |
| on-primary on primary | 5.55:1 | 9.21:1 |
| on-secondary on secondary | 9.95:1 | 4.60:1 |
| on-band on band | 7.65:1 | 7.65:1 |
| error on surface | 6.23:1 | 7.89:1 |

The glaze cover runs from a thin coat at its top, `#44756e`, to the pool at its foot, `#2b544d`, and white keeps at least 5.23:1 on its lightest stop.

**Charts** take cobalt, celadon and kaki, then the neutral and celadon at half strength. They step in lightness (OKLCH 0.38, 0.51 and 0.59) as well as hue, cool blue, green and warm rust, so bars side by side stay apart for a colour-blind reader and in greyscale; by night they spread to 0.6, 0.8 and 0.72 on the dark clay. Label each bar directly all the same. Quantities use a ramp from pale celadon to the pooled glaze.

## Typography

Scale ratio 1.2, a minor third, from a 17 px body: 14, 17, 20.5, 24.5, 29.5, 35.5 and 42.5 px. Small steps keep the tempo slow, and the top size stops at 42.5 px: a commission letter's title should be read, not announced.

- **Display, 42.5, 35.5 and 29.5 px:** Brygada 1918 at 400, and at 700 for 35.5 px, leading 1.12 to 1.18, tracked in by 0.01 to 0.015 em. A commission's title, a schedule's season, a total; 35.5 px sets a deck's figures, so it carries the extra weight that lets a figure lead its slide.
- **Headline, 24.5 and 20.5 px:** the same face at 400 and 500, for section heads.
- **Headline small, 17 px:** Mulish at 700, for a small heading and a figure in a summary, because Mulish's figures are lining and tabular by default.
- **Title, 20.5 px in Brygada 1918 at 500, then 17 and 15 px in Mulish at 700:** a piece's name, a class's name, a line item.
- **Body, 20, 17 and 15 px at 400:** 17 px at 1.65 is the reading size, untracked, for a letter read slowly, and small enough that an invoice's names and addresses keep to a line in Mulish's open letters; 20 px for an introduction; 15 px for care notes and terms.
- **Label, 15, 14 and 13 px at 600, tracked 0.03 to 0.05 em:** table headers, field names and badges such as "Commission" or "Kiln full".

Figures: Brygada 1918's figures are lining and proportional by default, so "INV-2026-013" in an invoice's heading and "$1,140.00" in a total read as figures, with no zero that could be an o; the subset keeps its tabular figures too. Mulish's figures are lining and tabular by default, so a table aligns with nothing asked. Use the italic for a glaze's name or a word stressed in a letter. Three weights of Mulish (400, 600 and 700) and three of Brygada 1918 (400, 500 and 700). In print, body is 11.75 pt and the smallest label 8.5 pt.

## Layout

A ten-column grid with 36 px (lg) gutters and generous margins: at least xl on a wide screen. Spacing is airy, as density 1 asks: xs 6 px, sm 12 px, md 20 px, lg 36 px, xl 60 px. A commission letter opens with the studio's mark, its title, the glaze strip and a short introduction, then xl before the first section; a piece and its price sit on one line, with md between pieces.

Keep body text to about 62 characters a line. A page-like document sits as a sheet on pale celadon on screen, with its margins as padding, and prints as a Letter sheet with margins of at least 0.75 in. On a phone at 320 px, margins fall to md, the grid stacks and the display sizes step down a level.

## Elevation & Depth

Barely there, as a pot sits on a shelf in north light. `--shadow-1` is a faint, close shade for a card; `--shadow-2` a longer, softer one for a sheet; `--shadow-3` for the one element that floats. All three from one light above, in the iron-grey of the ink at low strength. By night every shadow becomes a hairline a shade lighter than the clay, and panels are lifted by lightness, never by a drop shadow on the dark.

There is no glow. Print drops every shadow; the glaze band and the strip print as drawn.

## Shapes

Soft, as thrown clay is: sm 6 px for tags and code, md 12 px for buttons, inputs and callouts, lg 22 px for cards, images and slides, and a pill only for a badge or an avatar. Rules are 1 px hairlines in the outline colour, and one rule in celadon under a document's title.

The **pattern** is the calling card: a glaze edge over speckled clay in the top-right corner of a 1600 by 1000 tile. Pale celadon runs along the top and stops on a soft, wavering edge, sending seven round drips down onto bare buff clay flecked with iron and a few pale grains; the whole patch fades out at its edges before it reaches the figure card on the design's page, so on the deeper celadon band it reads as glaze thinning where it stops, and on paper as a fragment of a glazed pot. The specks stay inside the clay; nothing else on the tile is drawn, so no word on a cover, a title slide or a post ever sits on it. By night the clay is darker and the specks pale, in a file of its own. The **ornament** is the same edge in small: a 300 by 28 strip of celadon glaze with a soft, dripping lower edge over bare, speckled clay, drawn again for the dark scheme in deeper tones. Behind a sheet, `--gradient-surface` is the same edge at the scale of a desk: 44 px of pale celadon along the top, stopping on a hard line with three drips running down over bare clay.

## Motion & Micro-interaction

Motion is a glaze clearing. A section, a card or a slide arrives with `--motion-enter`: from a soft blur and transparent to sharp and there in 600 ms, slowing to rest, as a glaze turns from cloudy to clear in the kiln. Then nothing moves; there is no ambient motion (`--motion-ambient: none`).

Interface feedback uses the tokens: 160 ms for a state change, 420 ms for something opening, 240 ms for something closing. All of it is screen only: print is still, and a reader who asks for reduced motion sees nothing move.

## Voice & Content Strategy

Ceramics writes like a potter writing to a customer by hand: unhurried, precise about sizes and dates, honest that clay and fire have a say. `VOICE.md` has the detail:

- **Tone:** calm and specific; never precious about craft.
- **Pieces:** what it is, how many, its size and glaze, in that order.
- **Dates:** when it is thrown, fired and ready, each on its own line when they matter.
- **Variation:** said plainly, as part of the work, never as an apology.
- **Money:** exact amounts with currency, a deposit and a balance named as such.

## Components

- **Buttons:** celadon `button-primary` and cobalt `button-secondary`, label-lg, md corners, 44 px high. One button a page is usual.
- **Link:** celadon in the body size, underlined.
- **Card:** paper with lg corners and `--shadow-2` as its only edge, for a piece, a class or a firing.
- **Callout:** pale celadon with md corners, for care notes, a kiln date or what a deposit covers.
- **Table:** `table-header` in label-md on the paper, hairline rows, sizes and prices right-aligned in tabular figures. No fills.
- **Divider:** the outline hairline, or the glaze strip between a document's main parts.
- **Caption:** body-sm in on-surface-variant, for a piece's size or a glaze's name.
- **Badge:** label-sm in celadon on pale celadon, a pill, for "Commission" or "Open studio".
- **Status done:** label-md in celadon, beside "Fired" or "Paid".
- **Highlight:** label-md in cobalt, for a date to keep or "Kiln full".
- **Marker:** a 10 px kaki dot beside "Kiln full" on a calendar, always with the words.
- **Icon:** neutral, thin rounded line icons.
- **Error text:** error colour with what is missing and what to do.
- **Code:** the reader's monospace on pale celadon, rarely needed.

## Do's and Don'ts

- Do give every piece its size, its glaze and its date ready.
- Do leave room: a short page with wide margins is this design working.
- Do keep the glaze strip to a title and the breaks between a document's main parts.
- Do say plainly that glaze varies from piece to piece.
- Do replace the sample bowl with the studio's own mark before a document goes out.
- Don't put body text on the glaze band or the clay corner; a title, a season or a total at most.
- Don't add photographs of hands at a wheel, emoji or a second ornament.
- Don't use kaki for words or cobalt for links; celadon is the only link colour.
- Don't add a glow, a heavy shadow or motion that keeps going.
- Don't crowd a page: if it needs density, Plain suits it better.

## Decisions

- Ground: stoneware-white `#f4f2ed`, a warm grey at OKLCH chroma 0.007 rather than cream, because the Purpose is a studio of grey-white clay and bisqueware, and a cream page with a serif is the look every warm brand already wears.
- Type pair: Brygada 1918 for display, up to 700 so a deck's figure outranks its heading, and Mulish for text, because the Temperament is slow and calm: Brygada's warm book serif, a little rough at its edges, gives a commission letter its weight without high contrast, its figures are lining so an invoice number never reads as letters, and Mulish's soft round ends read like a hand that has just washed off the clay.
- Accent: celadon `#3f716b`, the one colour with jobs (links, the main action, the rule under a title and one figure), because celadon is the glaze the studio is known for; it is the glaze where it pools thickest, so it reads as type on paper, and pale celadon `#e8efec` carries the colour into panels.
- Second colour: cobalt `#2c4462`, as a potter paints cobalt on white, kept for a second action and a note, far darker than the celadon so the two never blur.
- Third colour: kaki `#a86a3e`, the iron-red glaze, held to a chart's third series and a dot beside "Kiln full", never words, lighter than the celadon so three bars side by side step apart.
- Calling card: bare speckled stoneware where the glaze stops, because the glaze line at a pot's foot is the one detail anyone who has held handmade pottery remembers; three carriers take it to every surface a reader sees: `--pattern` the corner of every cover, title slide and post and the design's own paper page, `--gradient-surface` the page behind every invoice and slide, and `--ornament` the line under a title on paper.
- `--gradient-brand`: celadon from a thin coat at the top to the pool at the foot, one hue's own range and the look of a real glaze; white keeps 5.23:1 on its lightest stop.
- `--gradient-accent`: cobalt, deep to mid, for a post or a second cover.
- `--gradient-surface`: 44 px of pale celadon glaze along the top of the desk, stopping on a hard edge with three drips over bare buff clay, drawn as three ellipses and a band (a gradient list holds four layers), because an invoice is the document a client keeps, and the desk behind it is where the calling card reaches it; the colours are low in chroma (D-15), and templates print no backdrop.
- `--pattern`: a glaze edge over speckled clay in the top-right corner of a 1600 by 1000 tile, because covers, title slides and posts show a pattern in their corner and no word sits there (D-51); it fades out before the design page's figure card, the specks stay inside the clay, and by night the clay is darker in a file of its own. The bowl's whole shape is kept for the logo, so the first screen shows it once.
- `--ornament`: the glaze strip, in a light file and a dark file, because an image cannot read the scheme's colours.
- `--shadow-1` to `--shadow-3`: faint and from one light above, because density 1 and tempo 1 ask for nothing to jump forward (D-41); by night a hairline and lift by lightness (D-17).
- `--surface-raised`: the paper, and by night the surface-variant, so a raised panel is lifted by lightness in the dark.
- `--glow: none`: there is no glow in a studio's paperwork, and it would muddy a figure on paper (D-16).
- `--rule-weight: 1px` and `--rule-style: solid`: hairlines, because the Stance is quiet and rules are where its colour lives.
- `--display-case: none`: Brygada's lower case is where its warmth is.
- `--logo`, `--logo-on-primary` and `--logo-dark`: the tea bowl in glaze and clay, in white on the celadon band, and in lifted tones on the dark ground.
- `--motion-enter`: one 600 ms clearing from blur, within the 700 ms a page may take, because motion 1 allows one arrival and tempo 1 asks for it to be slow; `--motion-ambient: none` (D-43).
- Scale ratio 1.2 from a 17 px body, because tempo 1 asks for small steps and density 1 for a body read slowly at a table; Mulish is a wide face, so 17 px reads as large as most faces do at 18 and keeps an invoice's party columns to whole lines.
- Rejected: a dark tenmoku-brown ground with cream type and gold rules, like a gallery of fired pieces, because a dark page prints as toner and turns a commission letter into a display case.
- Rejected: a bright white page with a thin grotesque, cobalt-blue accents and a strict grid, like a porcelain factory's catalogue, because it is cold, loses the hand the Purpose needs, and the speckle would have nowhere to sit.
