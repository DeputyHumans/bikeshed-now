---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Sourdough
description: A bakery's paperwork. Flour-white paper, round fat headlines, crust browns with a rye green, and the flour rings of a proving basket in the corner of every cover. For order sheets, menus, standing orders and the invoices a bakery sends the cafés it supplies.
colors:
  primary: "#935a0f"
  on-primary: "#ffffff"
  secondary: "#30604f"
  on-secondary: "#ffffff"
  tertiary: "#5b3108"
  neutral: "#8a7d70"
  surface: "#f9f8f4"
  on-surface: "#2b231d"
  surface-variant: "#f2ede4"
  on-surface-variant: "#5d4e42"
  outline: "#ded5c7"
  error: "#a3241f"
  band: "#5b3108"
  on-band: "#f9f8f4"
  dark:
    primary: "#e0a85e"
    on-primary: "#1d1814"
    secondary: "#b7dfcc"
    on-secondary: "#1d1814"
    tertiary: "#a97b53"
    neutral: "#9a8c7e"
    surface: "#1d1814"
    on-surface: "#f2ece3"
    surface-variant: "#28211b"
    on-surface-variant: "#cfc2b3"
    outline: "#43382e"
    error: "#ff9a8a"
typography:
  display-lg:
    fontFamily: Bikeshed Sourdough Display, Trebuchet MS, sans-serif
    fontSize: 52px
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: -0.01em
  display-md:
    fontFamily: Bikeshed Sourdough Display, Trebuchet MS, sans-serif
    fontSize: 41.5px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.01em
  display-sm:
    fontFamily: Bikeshed Sourdough Display, Trebuchet MS, sans-serif
    fontSize: 33px
    fontWeight: 400
    lineHeight: 1.12
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Sourdough Display, Trebuchet MS, sans-serif
    fontSize: 26.5px
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: 0em
  headline-md:
    fontFamily: Bikeshed Sourdough Display, Trebuchet MS, sans-serif
    fontSize: 21px
    fontWeight: 400
    lineHeight: 1.25
    letterSpacing: 0em
  headline-sm:
    fontFamily: Bikeshed Sourdough Text, Arial, sans-serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Sourdough Text, Arial, sans-serif
    fontSize: 21px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: -0.005em
  title-md:
    fontFamily: Bikeshed Sourdough Text, Arial, sans-serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Sourdough Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Sourdough Text, Arial, sans-serif
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Sourdough Text, Arial, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Sourdough Text, Arial, sans-serif
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Sourdough Text, Arial, sans-serif
    fontSize: 15px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.02em
  label-md:
    fontFamily: Bikeshed Sourdough Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.03em
  label-sm:
    fontFamily: Bikeshed Sourdough Text, Arial, sans-serif
    fontSize: 12px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.05em
  code-md:
    fontFamily: ui-monospace, monospace
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.55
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
  xl: 44px
motion:
  state-change:
    duration: 140ms
    timingFunction: ease-out
  surface-enter:
    duration: 340ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
  surface-exit:
    duration: 200ms
    timingFunction: ease-in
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
    textColor: "{colors.secondary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: 6px
  status-done:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
    typography: "{typography.label-md}"
  highlight:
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

**Purpose.** For the cafés, shops and regulars a neighbourhood bakery bakes for, reading an order sheet, a standing-order letter, a weekly menu or an invoice, on the counter or on a phone at six in the morning. It should feel like stepping into a warm bakery off a cold street, with every loaf, price and delivery time set out as plainly as the shelves.

**Temperament.** Density 2, tempo 2, motion 1. A page holds a week's order without crowding; the eye moves at a walking pace, from round fat headlines down to plain, roomy text; and the only motion is a section rising into place once.

**Stance.** Marked: colour comes in a few blocks, a crust-brown cover, a rye-green second cover and a golden loaf between sections, while the pages are flour-white paper and dark brown ink.

**Calling card.** The flour coil of a cane proving basket: soft rings of flour, as a basket leaves them on a loaf's crust, carried by `--pattern` in the top-right corner of every cover, title slide and post, by `--gradient-surface`, faint flour rings on the desk behind every sheet and invoice, and by the logo, a round loaf ringed with the same coil, at the head of every sheet, invoice and slide.

Sourdough is the paperwork of a bakery that is up before everyone else: the order sheet on the clipboard by the oven, the price list chalked on the wall, the invoice tucked into a café's bread crate. It is friendly and round in its headlines, like the loaves, and plain and roomy in its text, because the people reading it are busy and half awake. Its materials are the bakery's own: flour on white paper, the browns of a crust from golden to dark bake, the green-grey of rye, and the cane basket a loaf proves in, which leaves rings of flour on its top.

Use it for what a bakery, a café, a deli or a small food producer sends: an order sheet, a standing order, a weekly or seasonal menu, a wholesale price list, an invoice, a note to regulars about holiday hours. For a contract, a technical report or anything with a hundred rows, Plain or Technical suit better.

Two faces. Bikeshed Sourdough Display, a renamed subset of Bagel Fat One, sets display and headline roles at its one weight: a fat, rounded face whose letters are as soft as dough and still open enough to read at a glance. Bikeshed Sourdough Text, a renamed subset of Karla, sets everything read: a grotesque with a little quirk in its g and its y, regular and bold with their italics, lining figures in a sentence and tabular figures in a table.

The sample logo is a round loaf seen a little from above, its dome ringed with flour from the cane basket it proved in, the same coil as the covers carry. It has no letters, so it never contradicts the bakery's name a document carries; a bakery replaces it with its own.

## Colors

The colours of the bake: crusts from golden to dark, rye, and flour.

- **Primary, golden crust `#935a0f`:** links, the main action, the figure that matters, a chart's first series. By night a lifted crust `#e0a85e`.
- **On-primary, white:** text on a crust button. By night the oven-dark `#1d1814` on the lifted crust.
- **Secondary, rye `#30604f`:** a second cover, a second action, "ready" and "delivered". By night `#b7dfcc`.
- **Tertiary, dark bake `#5b3108`:** the deep brown of a well-baked crust, for a highlight, a chart's third series and the brand band. By night `#a97b53`.
- **Neutral `#8a7d70`:** list markers, icons, chart axes.
- **Surface `#f9f8f4` and on-surface `#2b231d`:** flour-white paper, barely warm, and a dark crust-brown ink. By night the bakery before the lights go on, `#1d1814`, and a flour white `#f2ece3`.
- **Surface-variant `#f2ede4` and on-surface-variant `#5d4e42`:** a panel, a table header and the backdrop behind a sheet, in the shade of a paper bread bag; captions, delivery times and terms. By night `#28211b` and `#cfc2b3`.
- **Outline `#ded5c7`:** soft rules between rows and round cards. By night `#43382e`.
- **Error `#a3241f`:** a missed cut-off or a missing detail, always with the word. By night `#ff9a8a`.
- **Band `#5b3108` and on-band `#f9f8f4`:** the dark-bake cover, title slide and masthead, with flour-white words. By night the same dark crust, so a cover stays deep in a dim room.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 14.52:1 | 14.99:1 |
| on-surface-variant on surface | 7.50:1 | 10.08:1 |
| primary on surface (links) | 5.33:1 | 8.33:1 |
| primary on surface-variant | 4.85:1 | 7.50:1 |
| on-primary on primary | 5.66:1 | 8.33:1 |
| on-secondary on secondary | 7.21:1 | 12.10:1 |
| on-band on band | 10.47:1 | 10.47:1 |
| error on surface | 6.98:1 | 8.58:1 |

The crust cover runs from dark bake `#4a2a0e` to golden `#8c5512`, and the flour-white words keep at least 5.77:1 on its lightest stop; the rye cover keeps 6.79:1.

**Charts** take golden crust, rye and dark bake, then the neutral and crust at half strength. Rye sits apart from the two crusts in hue by more than 100°, and the three step down in lightness (OKLCH 0.52, 0.45 and 0.36), so bars side by side stay apart for a colour-blind reader and in greyscale; by night they spread further, pale rye, lifted crust and a mid brown at 0.87, 0.77 and 0.62. Label each bar directly all the same. Quantities use a ramp from the paper-bag tint to the golden crust.

## Typography

Scale ratio 1.25, a major third, from a 17 px body: 14, 17, 21, 26.5, 33, 41.5 and 52 px. A major third gives a menu a headline with weight and a body that stays calm; the top size stops at 52 px, because a fat face says a lot at that size already.

- **Display, 52, 41.5 and 33 px:** Bagel Fat One at its one weight, leading 1.08 to 1.12, tracked in by 0.01 em, no more, because its round letters touch if pulled closer. A menu's title, a cover, the total on an order.
- **Headline, 26.5 and 21 px:** the same face for section heads ("Breads", "Pastries", "Delivery"). Its weight carries a heading without bold.
- **Headline small and titles, 21, 17 and 14 px:** Karla at 700, for a loaf's name, a line item, a card's heading.
- **Body, 20, 17 and 15 px at 400:** 17 px at 1.6 is the reading size, untracked; 20 px for an introduction; 15 px for allergens, terms and notes.
- **Label, 15, 14 and 12 px at 700, tracked 0.02 to 0.05 em:** table headers, buttons, field names and tags such as "Seeded" or "Saturday only".

Karla's figures are lining and proportional in a sentence, and the subset keeps its tabular figures, so an order's quantities and prices align in a table; Bagel Fat One's figures are lining and proportional, so a lone total sits tight. Use the italic for a grain's name or a note in passing. Three weights in all: Bagel Fat One at 400, Karla at 400 and 700. In print, body is 11 pt and the smallest label 8 pt.

## Layout

A twelve-column grid with 28 px (lg) gutters and margins of at least lg on screen; a cover may break it. Spacing is easy: xs 4 px, sm 8 px, md 16 px, lg 28 px, xl 44 px. An order sheet opens with its title and the week it covers, then xl before the first section; menu items sit with sm between them and a price on the same line as the name.

Keep body text to about 64 characters a line. A page-like document sits as a sheet on the paper-bag backdrop on screen, with its margins as padding, and prints as a Letter sheet with margins of at least 0.6 in. On a phone at 320 px, margins fall to md, the grid stacks and the display sizes step down a level.

## Elevation & Depth

Soft and low, as a loaf sits on a board. `--shadow-1` is a close, faint shade for a card; `--shadow-2` lifts a sheet or a panel a little further; `--shadow-3` is for one floating element. All three come from one light above, in the brown of the ink at low strength, never coloured. By night every shadow becomes a hairline in a lifted brown and raised panels are lifted by lightness, with no drop shadow on the dark.

There is no glow. Print drops every shadow; covers, the coil and the loaf print as drawn.

## Shapes

Round, like dough: sm 6 px for tags and code, md 12 px for buttons, callouts and inputs, lg 20 px for cards, images and slides, and a pill only for a badge or an avatar. Rules are 1.5 px, solid, in the outline colour.

The **pattern** is the calling card: the coil a cane proving basket presses into a loaf, drawn as broad, soft bands of flour white at one low strength, one spiral centred on the top edge of a 1600 by 1000 tile near its right-hand corner, so the coil hangs from the edge as a cover's corner crops it, and ends above y 110, before the design page's figure card. On the design's page, a title slide and a post it fills the corner beside the logo, and no word sits on it; drawn as one path at one strength, its rings run on without a break. The **ornament** is a divider, not the card: a golden loaf with three scores, alone, 114 by 36, with no line either side, between a document's main parts and under a deck's section headings, never under a cover's title. It is drawn in two tones: a crust-brown outline that holds 3.7:1 on flour-white paper and a golden fill that holds 5:1 on the dark-bake band, so it reads on paper, on the band and on the dark ground alike.

## Motion & Micro-interaction

Motion is dough rising. A section, a card or a slide arrives with `--motion-enter`: from a little below and a touch smaller, transparent, to its place in 380 ms on a soft ease-out. Then nothing moves; there is no ambient motion (`--motion-ambient: none`).

Interface feedback uses the tokens: 140 ms for a state change, 340 ms for something opening, 200 ms for something closing. All of it is screen only: print is still, and a reader who asks for reduced motion sees nothing move.

## Voice & Content Strategy

Sourdough writes like the baker who answers the phone at six: warm, short and exact about times. `VOICE.md` has the detail:

- **Tone:** friendly and plain; the warmth is in the care, never in the adjectives.
- **Orders:** what, how many, when, and the cut-off for changes, in that order.
- **Times:** the clock time and the day: "by 6:30 am, Tuesday to Sunday".
- **Money:** exact amounts with currency; a quantity and a unit price beside each line.
- **Allergens:** named plainly on every item that has them, never in a footnote.

## Components

- **Buttons:** golden-crust `button-primary` and rye `button-secondary`, label-lg, md corners, 44 px high.
- **Link:** golden crust in the body size, underlined.
- **Card:** paper with lg corners and `--shadow-2` as its only edge, for a loaf, a menu section or a delivery round.
- **Callout:** the paper-bag tint with md corners, for a cut-off time, a holiday closure or an allergen note.
- **Table:** `table-header` in label-md on the paper-bag tint, soft outline rules, quantities and prices right-aligned in tabular figures.
- **Divider:** the outline rule, or the scored loaf between a document's main parts.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** label-sm in rye on the paper-bag tint, a pill, for "Seeded", "Vegan" or "Saturday only".
- **Status done:** label-md in rye, beside "Delivered" or "Paid".
- **Highlight:** label-md in dark bake, for "New this week".
- **Icon:** neutral, rounded line icons.
- **Error text:** error colour with what is missing and by when.
- **Code:** the reader's monospace on the paper-bag tint, rarely needed.

## Do's and Don'ts

- Do give every order its quantities, its delivery time and its cut-off for changes.
- Do name allergens on the line of the item that has them.
- Do use the scored loaf once or twice a document, between its main parts, and keep the coil to a cover's corner.
- Do let the display face carry headings at its one weight; it needs no bold and no capitals.
- Do replace the sample loaf with the bakery's own mark before a document goes out.
- Don't put body text on a cover or on the basket rings; a title, a date or a total at most.
- Don't add wheat sheaves, rolling pins, emoji or a second ornament.
- Don't use golden crust for anything but links, the main action, a chart's first series and one figure.
- Don't add a glow, or motion that keeps going.
- Don't let the warmth blur a time or a price.

## Decisions

- Ground: flour-white `#f9f8f4`, at OKLCH chroma 0.005, because the Purpose is a bakery's paper and the reader is half awake; flour is white, so the paper is barely warm rather than cream.
- Type pair: Bagel Fat One for display and Karla for text, because the Temperament is friendly and round, and Bagel's fat, soft letters look like the loaves while Karla keeps a 6 am order sheet plain, with tabular figures for its quantities.
- Accent: golden crust `#935a0f`, the one colour with jobs (links, the main action, a chart's first series and one figure), because a crust is the colour a bakery is known by; it sits at OKLCH hue 68, golden rather than red, so it never reads as clay.
- Second colour: rye `#30604f`, a green-grey from the grain, for a second cover, a second action and "delivered", far enough from the crusts in hue that a chart's bars stay apart.
- Third colour: dark bake `#5b3108`, for a highlight and a chart's third series, and as the band, because a well-baked crust is the deepest colour in a bakery and makes a cover that stays deep by night.
- Calling card: the proving basket's flour coil, because rings of flour on a crust are what tells a loaf proved by hand from a factory one, and it reaches every surface a reader sees through three carriers: `--pattern` in the corner of every cover, title slide and post, `--gradient-surface` on the desk behind every sheet, and the logo, the same coil on a round loaf, at the head of every invoice and every slide.
- `--gradient-brand`: dark bake to golden crust, one hue's range, the browns of a single loaf, so the cover has the depth of a crust; the flour-white words keep 5.77:1 on its lightest stop.
- `--gradient-accent`: rye in its own range, deep to mid, for a post or a second cover.
- `--gradient-surface`: faint flour rings spreading from the top-right corner, 22 px of paper-bag tint and 8 px a shade deeper, because an invoice is what a customer keeps and a 24 px logo alone does not carry the coil to it; the two tones are a step apart, so the rings read as texture and never as stripes, and templates print no backdrop.
- `--pattern`: one flour coil in the top-right corner of a 1600 by 1000 tile, because covers, title slides and posts show a pattern in their corner and no word sits there (D-51); one path at one strength, so no ring breaks along a seam; about 200 px across, hanging from the top edge and ending above y 110, so it stays clear of a cover's figure card and still shows as rings in a gallery thumbnail.
- `--ornament`: the scored loaf alone, as a divider between a document's parts and under a deck's section headings, because a loaf with its scores marks a break the way a baker marks a batch; it has no line either side, because a motif between two runs of line is another design's device, and its crust-brown outline and golden fill each hold 3:1 on the ground they meet, paper or band; it is never under a cover's title, where the band, the coil and the logo are enough. One file serves the dark ground too, where the golden fill holds 7.8:1.
- `--shadow-1` to `--shadow-3`: low and soft in the brown of the ink, from one light above, because the Temperament is unhurried (D-41); by night a hairline and lift by lightness, never a drop shadow on the dark (D-17).
- `--surface-raised`: the paper, and by night the surface-variant, so a raised panel is lifted by lightness.
- `--glow: none`: a bakery's paper has no glow, and it would muddy a total on paper (D-16).
- `--rule-weight: 1.5px` and `--rule-style: solid`: a rule as soft as the type, heavier than a hairline so it holds on a counter-top printer.
- `--display-case: none`: the round lower case is where the face is friendly.
- `--logo`, `--logo-on-primary` and `--logo-dark`: the floured boule seen a little from above, its dome ringed with the coil, in crust and flour on paper, in flour white with crust-brown rings on the dark-bake cover, and in lifted crust on the dark ground; at 16 px a round, ringed loaf still reads as bread.
- `--motion-enter`: one 380 ms rise, because motion 1 allows one arrival; `--motion-ambient: none`, because nothing on an order sheet should keep moving (D-43).
- Scale ratio 1.25 from a 17 px body, because tempo 2 asks for clear steps and a fat display face needs no more than 52 px to lead.
- Waives D-14: the cover is a block of dark bake, more than a tenth of a first screen, because a bakery's cover is its crust; away from covers, the golden crust is only links, the main action, the loaf and one figure.
- Rejected: a kraft-paper ground with a brush script for headings and stamped labels, like a farm shop, because a script tires over a page of orders and kraft prints dark and muddy on a café's printer.
- Rejected: a cream page with a tall, high-contrast serif and a terracotta accent, like an artisan menu, because it is the look every warm brand already wears and its thin strokes break at 6 am on a phone.
