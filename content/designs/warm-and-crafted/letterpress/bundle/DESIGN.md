---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Letterpress
description: A hand press's own paperwork, printed on bright cotton in two inks, black and vermilion. A fat display face for titles, a book face for reading, and every card and sheet pressed into the paper. For the proofs, estimates, stationery orders and invoices a small press sends its clients.
colors:
  primary: "#b84d20"
  on-primary: "#ffffff"
  secondary: "#1c1d20"
  on-secondary: "#f9fbfe"
  tertiary: "#284e7d"
  neutral: "#76797e"
  surface: "#f9fbfe"
  on-surface: "#1c1d20"
  surface-variant: "#ffffff"
  on-surface-variant: "#4f5257"
  outline: "#cfd3d8"
  error: "#8f1d3e"
  band: "#d06d3d"
  on-band: "#1c1d20"
  dark:
    primary: "#f99c7c"
    on-primary: "#11171d"
    secondary: "#d9dbe0"
    on-secondary: "#11171d"
    tertiary: "#5682bb"
    neutral: "#8b8e94"
    surface: "#11171d"
    on-surface: "#ebecef"
    surface-variant: "#1c222a"
    on-surface-variant: "#b9bdc4"
    outline: "#3b3e44"
    error: "#ff8fb0"
    band: "#5e2410"
    on-band: "#f9fbfe"
typography:
  display-lg:
    fontFamily: Bikeshed Letterpress Display, Georgia, serif
    fontSize: 58px
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: -0.01em
  display-md:
    fontFamily: Bikeshed Letterpress Display, Georgia, serif
    fontSize: 46.5px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.01em
  display-sm:
    fontFamily: Bikeshed Letterpress Display, Georgia, serif
    fontSize: 37px
    fontWeight: 400
    lineHeight: 1.12
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Letterpress Display, Georgia, serif
    fontSize: 29.5px
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: 0em
  headline-md:
    fontFamily: Bikeshed Letterpress Text, Times New Roman, serif
    fontSize: 24px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: 0em
  headline-sm:
    fontFamily: Bikeshed Letterpress Text, Times New Roman, serif
    fontSize: 19px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Letterpress Text, Times New Roman, serif
    fontSize: 24px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Letterpress Text, Times New Roman, serif
    fontSize: 19px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Letterpress Text, Times New Roman, serif
    fontSize: 15px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Letterpress Text, Times New Roman, serif
    fontSize: 22px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Letterpress Text, Times New Roman, serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Letterpress Text, Times New Roman, serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Letterpress Text, Times New Roman, serif
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.04em
  label-md:
    fontFamily: Bikeshed Letterpress Text, Times New Roman, serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.05em
  label-sm:
    fontFamily: Bikeshed Letterpress Text, Times New Roman, serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.06em
  code-md:
    fontFamily: ui-monospace, monospace
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
rounded:
  sm: 1px
  md: 2px
  lg: 3px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 32px
  xl: 56px
motion:
  state-change:
    duration: 120ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    timingFunction: ease-out
  surface-exit:
    duration: 150ms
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
    rounded: "{rounded.md}"
    padding: 32px
  callout:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.sm}"
    padding: 16px
  table-header:
    backgroundColor: "{colors.surface}"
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
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.sm}"
    padding: 4px
  status-done:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.tertiary}"
    typography: "{typography.label-md}"
  highlight:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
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

**Purpose.** For the clients of a small hand press, reading the press's own papers about their job: a proof to approve, an estimate, a stationery order and its invoice, opened on a phone or laid on a desk beside the samples. In the first second they should feel the bite of type pressed deep into thick paper; in the next, that every line has been set with care and every figure checked.

**Temperament.** Density 2, tempo 1, motion 0. A page holds what a printed sheet holds and no more; the eye moves slowly down a page set to the start, from one fat title through calm book type; and nothing moves at all, because ink on paper does not.

**Stance.** Marked: colour comes as a printer's second ink, vermilion, on a cover, a price and a link, while the page is bright cotton and black type.

**Calling card.** The deep impression: every card, sheet, slide and cover pressed into the paper, its top and left walls in shade where the light from the top left falls into the dip, carried by `--shadow-2` on every card and on an invoice's sheet, by `--shadow-1`, at the same depth, on every slide of a deck, and by `--gradient-brand` and `--gradient-accent`, whose solids are shaded along the same two edges, on every cover, title slide and post.

Letterpress is a small hand press in a back room: a cast-iron platen, cases of metal type, two cans of ink and a stack of heavy cotton paper. It is formal in the way a good estimate is formal, and slow in the way setting type by hand is slow. Two inks, black for the words and vermilion for what should be seen first, are the whole palette, and the third thing is the paper itself, which a hand press bites into: every panel on a page sits a little below it, as a plate leaves its mark in thick cotton.

Use it for what a press or a stationer sends about the work itself: a proof and its sign-off, an estimate, a stationery order, a delivery note, the invoice, a note on papers and inks. For the menus and invitations themselves, or for a long report or anything that has to shout, another design suits better.

Two faces. Bikeshed Letterpress Display, a renamed subset of Abril Fatface, sets display and the largest headline: a fat face with sharp hairlines, the kind a printer would set on a poster or a title page. Bikeshed Letterpress Text, a renamed subset of Crimson Pro, sets everything read: a book face drawn for long reading, regular, semibold and bold with their italics, with lining, old-style and tabular figures all kept.

The sample logo is a hand press seen from the front: its arched iron frame, the platen hung from its crown, the bar a printer pulls and a printed sheet of vermilion on its bed. It has no letters, so it never contradicts the name a document carries; a press replaces it with its own.

## Colors

Two inks and a sheet of cotton, with a proofreader's blue kept for the margin.

- **Primary, vermilion `#b84d20`:** links, the main action, a price that matters, a chart's first series, the sheet in the mark. The same ink as the cover's solid, pulled deeper so it reads as type on bright cotton. By night a lifted `#f99c7c`.
- **On-primary, white:** text on a vermilion button. By night the press-room dark `#11171d`.
- **Secondary, press black `#1c1d20`:** the first ink, for badges, a second action and a chart's second series. By night a paper white `#d9dbe0`.
- **Tertiary, proof blue `#284e7d`:** the blue pencil of a proofreader, for "approved" and a chart's third series. Rarely. By night `#5682bb`.
- **Neutral `#76797e`:** list markers, icons, chart axes.
- **Surface `#f9fbfe` and on-surface `#1c1d20`:** bright cotton paper, a cool white rather than cream, and a press black with a breath of blue. By night a press room with the lamps low, a blue-black `#11171d`, and a paper white `#ebecef`.
- **Surface-variant `#ffffff` and on-surface-variant `#4f5257`:** a heavier card stock for a callout or a reply card, brighter than the page; captions, sizes and terms. Panels are told apart by their impression, not a tint, so vermilion keeps its contrast on every ground. By night `#1c222a` and `#b9bdc4`.
- **Outline `#cfd3d8`:** hairlines between rows and the edge of an input. By night `#3b3e44`.
- **Error `#8f1d3e`:** a missing approval or a date that cannot be met, in a crimson apart from the vermilion, always with the word. By night `#ff8fb0`.
- **Band `#d06d3d` and on-band `#1c1d20`:** a solid of vermilion ink for covers, title slides and mastheads, with the words printed over it in press black, a two-ink cover. By night a deep vermilion `#5e2410` with the words in paper white, so a cover stays deep in a dim room.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 16.26:1 | 15.27:1 |
| on-surface-variant on surface | 7.57:1 | 9.57:1 |
| primary on surface (links) | 4.92:1 | 8.65:1 |
| primary on surface-variant | 5.10:1 | 7.68:1 |
| on-primary on primary | 5.10:1 | 8.65:1 |
| on-secondary on secondary | 16.26:1 | 13.02:1 |
| on-band on band | 4.76:1 | 11.67:1 |
| error on surface | 8.39:1 | 8.43:1 |

The vermilion solid runs from `#d47442` to `#d06d3d` at its foot, and the black words keep at least 4.76:1 on its deeper end; by night the deep solid runs from `#5e2410` to `#511e0c`, and the paper-white words keep at least 11.67:1.

**Charts** take press black, proof blue and vermilion, then the neutral and a hatched vermilion. They step in lightness (OKLCH 0.22, 0.42 and 0.56) as well as hue, so bars side by side stay apart for a colour-blind reader and in greyscale; by night they become paper white, lifted vermilion and a mid blue at 0.88, 0.77 and 0.60. Label each bar directly all the same. Quantities use a ramp of vermilion from the paper.

## Typography

Scale ratio 1.25, a major third, from a 19 px body: 15, 19, 24, 29.5, 37, 46.5 and 58 px. The body is large because Crimson Pro's lower case is small and the reader is holding something to keep; the top size stops at 58 px, as a fat face is loud enough there.

- **Display, 58, 46.5 and 37 px:** Abril Fatface at its one weight, leading 1.08 to 1.12, tracked in by 0.01 em. An estimate's title, a proof's cover, the total of an order; its weight makes a figure the focal point of a slide.
- **Headline, 29.5 px in Abril Fatface, then 24 and 19 px in Crimson Pro at 600 and 700:** section heads, a stage of a job, a line of the order.
- **Title, 24, 19 and 15 px in Crimson Pro at 600 and 700:** an item's name, a card's heading, a line of an estimate.
- **Body, 22, 19 and 16 px at 400:** 19 px at 1.55 is the reading size, untracked; 22 px for an introduction; 16 px for terms and notes.
- **Label, 15, 14 and 13 px at 600, tracked 0.04 to 0.06 em:** table headers, field names and badges, and the rare small capital line where a page needs one.

Figures: Abril Fatface's figures are lining and proportional, so a lone total sits tight. Crimson Pro's figures are lining and proportional in a sentence, and the subset keeps its tabular and old-style figures, so a table aligns and running prose may ask for old-style numerals where the voice is literary. Use the italic for a paper's name, a quoted line or a term. Three weights of Crimson Pro (400, 600 and 700) and one of Abril. In print, body is 12.5 pt and the smallest label 8.5 pt.

## Layout

A page on a twelve-column grid with 32 px (lg) gutters, set to the start: covers, running text, tables and estimates all align to the start, and only a proof's own title page sets its lines centred on the measure, as a compositor centres a title page. Spacing is measured: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 56 px. A title is followed by lg before the first line.

Keep body text to about 62 characters a line. A page-like document sits as a sheet on a grey press bed on screen, with its margins as padding, and prints as a Letter sheet with margins of at least 0.75 in. On a phone at 320 px, margins fall to md and the display sizes step down a level.

## Elevation & Depth

Depth goes in, not up, and it is the calling card: the deep impression of a plate pressed into thick paper. `--shadow-2` presses a card or an invoice's sheet into the page: shade along its top and left inner walls, 5 px deep and softened over 7 px, as the light from the top left falls into the dip, and nothing drawn round it; the shade is the card's only edge. `--shadow-1` is the same impression at the same depth, for every slide of a deck and a pressed field. `--shadow-3` is the one shadow that lifts, for a card laid on top of another sheet. By night the impression keeps its shade at the top left and a faint lit edge, with no drop shadow on the dark. Print drops every shadow, and the real press makes the impression.

There is no glow.

## Shapes

Square, as metal type is: sm 1 px for badges and code, md 2 px for buttons and inputs, lg 3 px for cards and slides; a pill only for an avatar. Rules are 1 px hairlines, in the outline colour between rows and in press black under a title and above a total.

There is no ornament and no pattern: a cover carries the band, pressed in along its top and left edges, and the logo, and a page is opened by its heading and a black hairline. The impression is the one decoration, and it is the paper's own.

## Motion & Micro-interaction

None. Ink on paper does not move, and motion 0 says so: `--motion-enter` and `--motion-ambient` are both `none`, so a page, a slide or a card is simply there. Interface feedback alone uses the tokens, 120 ms for a state change and 200 ms for something opening, and a reader who asks for reduced motion sees none of it.

## Voice & Content Strategy

Letterpress writes like a printer who has set a great many invitations: courteous, precise about paper, ink and dates, and fond of the proof. `VOICE.md` has the detail:

- **Tone:** courteous and exact; never fussy and never flowery.
- **Specifications:** the size, the paper, the inks and the quantity on every line of an estimate.
- **The proof:** named as the step where nothing is printed until it is approved.
- **Dates:** the approval date and the delivery date, each on its own line.
- **Money:** exact amounts with currency; a deposit, if any, named as such.

## Components

- **Buttons:** vermilion `button-primary` and black `button-secondary`, label-lg, md corners, 44 px high. One vermilion button a page.
- **Link:** vermilion in the body size, underlined.
- **Card:** paper with md corners pressed in by `--shadow-2`, its only edge: a panel for a stage of a job, a paper sample or a total.
- **Callout:** the heavier white card stock with sm corners and a hairline, for paper and ink choices, terms or what the proof covers.
- **Table:** `table-header` in label-md on the paper with a black rule beneath, hairline rows, quantities and prices right-aligned in tabular figures.
- **Divider:** a black hairline between a document's main parts.
- **Caption:** body-sm in on-surface-variant, for a paper's weight or an ink's name.
- **Badge:** label-sm in paper on press black, sm corners: "Proof", "Two inks", "Reply card".
- **Status done:** label-md in proof blue, beside "Approved" or "Paid".
- **Highlight:** label-md in vermilion, for "Ready to print".
- **Icon:** neutral, fine line icons.
- **Error text:** crimson with what is missing and what to do.
- **Code:** the reader's monospace on white, rarely needed.

## Do's and Don'ts

- Do give every line of an estimate its size, paper, inks and quantity.
- Do set everything to the start, covers and columns of figures included; centre only a proof's own title page.
- Do let every panel sit in the paper by its impression, not by a border or a tint.
- Do keep vermilion to links, the main action, one price and a chart's first series.
- Do replace the sample press with the press's own mark before a document goes out.
- Don't put body text on the vermilion solid; a title, a name or a date at most.
- Don't add an ornament under a heading, a pattern, a texture or a photograph of a press.
- Don't use cream paper: the cotton here is bright, and vermilion depends on it.
- Don't add a glow, a drop shadow under a card, or any motion.
- Don't let courtesy blur a date, a quantity or a price.

## Decisions

- Ground: bright cotton white `#f9fbfe`, a cool white at OKLCH lightness 0.99 rather than cream, because the Purpose is a page pressed into heavy white cotton, and because a cream page with a high-contrast serif and a red-brown accent is the look every warm brand already wears; on bright paper the vermilion stays vermilion, not brick.
- Type pair: Abril Fatface for display and Crimson Pro for text, because the Temperament is formal and slow: a fat face with sharp hairlines is what a printer sets on a title page, and Crimson Pro is a book face that reads for pages at 19 px.
- Accent: vermilion `#b84d20`, the one colour with jobs (links, the main action, one price and a chart's first series), because a printer's second ink is the colour a reader remembers; it is the cover's ink in the cover's own hue, OKLCH 41° against the solid's 45°, pulled deeper to 4.92:1 on the paper, so the cover and the type read as one ink, not two oranges.
- Second colour: press black `#1c1d20`, the first ink, for badges, the second action and the words on a cover, because a two-ink job is black and a colour.
- Third colour: proof blue `#284e7d`, held to "approved" and a chart's third series, between black and vermilion in lightness so three bars side by side step apart.
- Surface-variant: white, brighter than the page, so vermilion keeps 4.5:1 on every ground it sits on; panels are told apart by their impression instead of a tint (D-37).
- Calling card: the deep impression, because the bite of a plate into thick cotton is what a letterpress client runs a thumb over first, and because it reaches every surface a reader sees through the properties every template reads: `--shadow-2` on every card and on an invoice's sheet, `--shadow-1` on every slide, at the same depth, and the shaded top and left edges of `--gradient-brand` and `--gradient-accent` on every cover and post, broad enough at 18 and 16 px to survive a gallery's thumbnail.
- Band: a solid of vermilion ink `#d06d3d` with press-black words on it, because a two-ink cover prints its words in the first ink over a solid of the second; by night a deep vermilion `#5e2410` with paper-white words, so a cover is never a bright slab in a dark room (D-17).
- `--gradient-brand`: the vermilion solid, a little denser at its foot as ink lies on a press, one hue's own range, under two layers of shade along its top and left edges, so a cover sits pressed into the page as a card does; the shade stops well short of any word, and the black words keep 4.76:1 on the solid's deeper end.
- `--gradient-accent`: a lighter pull of the vermilion, shaded along its top and left edges like the cover, for a post or a second cover, with the black words printed over it, because a post sets its words in the band's own colour, press black, so a black post would carry none; by night a solid of press black with paper-white words.
- `--gradient-surface`: a cool grey press bed `#e4e8ec`, so a pressed sheet stands in what it is laid on; by night a darker bed.
- `--shadow-1` to `--shadow-3`: the impression at one depth on cards, sheets and slides, and one soft lift for a card on a card, because depth in letterpress goes into the paper: one light from above and to the left (D-41), shade on the walls of the dip and no frame drawn round it, and by night the shade with a faint lit edge and no drop shadow (D-17).
- `--surface-raised`: the paper, and by night the surface-variant, so a raised panel is lifted by lightness in the dark.
- `--glow: none`: ink on paper has no glow.
- `--rule-weight: 1px` and `--rule-style: solid`: brass hairlines, as a compositor sets between rows.
- `--display-case: none`: Abril's lower case is as much a part of it as its capitals.
- `--pattern: none` and `--ornament: none`: a printed solid is flat, and a flower under a heading would be a second card competing with the impression (D-05).
- `--logo`, `--logo-on-primary` and `--logo-dark`: the hand press in press black with a vermilion sheet on its bed; in black with a paper-white sheet on the vermilion solid; in paper white on the deep night band; and in paper grey with a lifted vermilion sheet on the dark ground. A press seen from the front reads at 16 px as the thing it is.
- `--motion-enter: none` and `--motion-ambient: none`: motion 0, because ink on paper does not move.
- Scale ratio 1.25 from a 19 px body, because tempo 1 asks for few, clear steps, and a fat display face carries the drama the scale does not need to.
- Waives D-14: the cover is a solid of vermilion, more than a tenth of a first screen, because a printer's cover is a solid in its second ink; away from covers, vermilion is only links, the main action, one price and a chart's first series.
- Rejected: an ivory page in a fine hairline Didone with an oxblood accent and swelled rules, like a wedding stationer's catalogue, because it is the look every warm brand already wears and loses the weight of a deep impression.
- Rejected: a black page with vermilion and white type set in a wood-type slab, like a gig poster, because it prints as toner, shouts where an estimate should speak, and belongs in Bold and loud, not on a hand press's papers.
