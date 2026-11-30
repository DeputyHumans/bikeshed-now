---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Sticker Book
description: A daycare's paperwork as a page of a child's sticker book. Covers are bubblegum pink with stickers pressed along their top corner, the type is round and chunky, and every card, sheet and slide is cut out like a sticker, with a thick white border and a soft lift. For notes home, trip permission slips, packing lists and fees invoices for the parents of under-fives.
colors:
  primary: "#904ea6"
  on-primary: "#ffffff"
  secondary: "#173f57"
  on-secondary: "#ffffff"
  tertiary: "#c4801a"
  neutral: "#8f7d88"
  surface: "#fdf4f8"
  on-surface: "#2a2127"
  surface-variant: "#f8e8f0"
  on-surface-variant: "#63505d"
  outline: "#e3c6d4"
  error: "#b42318"
  band: "#ffb1e4"
  on-band: "#3d1033"
  dark:
    primary: "#aa81df"
    on-primary: "#25171c"
    secondary: "#3a77a2"
    on-secondary: "#ffffff"
    tertiary: "#f2cd78"
    neutral: "#8d7b86"
    surface: "#25171c"
    on-surface: "#f6e9f0"
    surface-variant: "#321f28"
    on-surface-variant: "#c9b3c0"
    outline: "#4a3843"
    error: "#ff9a90"
    band: "#123e46"
    on-band: "#ffe6f3"
typography:
  display-lg:
    fontFamily: Bikeshed Sticker Book Display, Arial, sans-serif
    fontSize: 49px
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: -0.02em
  display-md:
    fontFamily: Bikeshed Sticker Book Display, Arial, sans-serif
    fontSize: 39px
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: -0.018em
  display-sm:
    fontFamily: Bikeshed Sticker Book Display, Arial, sans-serif
    fontSize: 31px
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: -0.014em
  headline-lg:
    fontFamily: Bikeshed Sticker Book Display, Arial, sans-serif
    fontSize: 31px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: -0.012em
  headline-md:
    fontFamily: Bikeshed Sticker Book Display, Arial, sans-serif
    fontSize: 25px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.008em
  headline-sm:
    fontFamily: Bikeshed Sticker Book Display, Arial, sans-serif
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: -0.004em
  title-lg:
    fontFamily: Bikeshed Sticker Book Display, Arial, sans-serif
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Sticker Book Text, Verdana, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Sticker Book Text, Verdana, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Sticker Book Text, Verdana, sans-serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Sticker Book Text, Verdana, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Sticker Book Text, Verdana, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Sticker Book Text, Verdana, sans-serif
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.02em
  label-md:
    fontFamily: Bikeshed Sticker Book Text, Verdana, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.03em
  label-sm:
    fontFamily: Bikeshed Sticker Book Text, Verdana, sans-serif
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.05em
  code-md:
    fontFamily: ui-monospace, monospace
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
rounded:
  sm: 8px
  md: 14px
  lg: 22px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 32px
  xl: 48px
motion:
  state-change:
    duration: 140ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 300ms
    timingFunction: cubic-bezier(0.2, 0.9, 0.3, 1.2)
  surface-exit:
    duration: 180ms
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
    rounded: "{rounded.lg}"
    padding: 32px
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
    backgroundColor: "{colors.band}"
    textColor: "{colors.on-band}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: 4px
  status-done:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
    typography: "{typography.label-md}"
  highlight:
    backgroundColor: "{colors.tertiary}"
    textColor: "{colors.on-surface}"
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

**Purpose.** For the parents and carers of children under five, and the daycare staff who write to them: the note home, the trip permission slip, the packing list and the monthly fees invoice, read on a phone at the gate at pick-up or stuck to the fridge with a magnet. The first second should feel like opening a child's sticker book: soft colour, round chunky letters, and every piece of paper pressed down with a white border and nothing sharp.

**Temperament.** Density 2, tempo 3, motion 1. A note home holds a few short paragraphs and one list; a big friendly heading jumps straight to plain reading text; a sheet or a slide arrives once, pressed on like a sticker.

**Stance.** Bold: covers, title slides, mastheads and the design page's first screen are the bubblegum page of the book, by day; by night they turn to the book's deep teal inside cover with light words. Inside a document, colour returns to the grape of links and one action, and to the stickers' white borders.

**Calling card.** The die-cut sticker. Every card, sheet and slide wears a thick white border with a soft lift beneath it, as if cut out and pressed onto the page, carried by `--shadow-1` and `--shadow-2`. On the invoice the sheet itself is the sticker, pressed onto a bubblegum desk (`--gradient-surface`), and every cover has four stickers pressed along its top right corner, a tent, a reward star, a crayon and a daisy (`--pattern`).

Sticker Book is a daycare's own stationery, drawn from the thing every under-five owns: a book of stickers on glossy pink pages. Its paper is a pale pink-white, and anything that stands apart from it, the hero's figure card, an invoice's sheet, a slide, is a sticker with a white edge of its own. By night the page is a deep plum-black, the covers turn to the book's deep teal inside cover, and each sticker's edge is a softer ring, a step lighter than the page, so nothing glares in a dark bedroom at nine o'clock.

Two faces share the work. Bikeshed Sticker Book Display, a renamed subset of Baloo 2, sets headings and figures: round, heavy and friendly, with soft terminals that look like they were cut with safety scissors. Bikeshed Sticker Book Text, a renamed subset of Gantari, sets everything read, with a true italic and an open, round shape that stays clear at a phone's size.

The sample logo is a mitten from the packing list, grape with a bubblegum cuff, cut out as a sticker and tilted as if just pressed on. It carries no letters, so it never contradicts the name a daycare gives itself; a daycare replaces it with its own mark.

## Colors

The palette is a sticker sheet: a bubblegum page, a grape crayon for the ink that acts, a deep sky ink and a marigold for the second and third colours, and white for every die-cut edge.

- **Primary, grape `#904ea6`:** links, the one action, a figure, the first series of a chart. By night it becomes a soft lavender, `#aa81df`.
- **On-primary, white:** text on grape. By night the night page `#25171c` on lavender.
- **Band, bubblegum `#ffb1e4`, and on-band plum `#3d1033`:** the ground of every cover, title slide and masthead, by day. By night the band is a deep teal `#123e46`, the book's inside cover, with a pale pink `#ffe6f3`, so a cover is never the brightest thing in a dark room and the pastel stickers glow against it.
- **Secondary, deep sky `#173f57`:** a second action, a confirmed status, the second series of a chart. By night `#3a77a2`.
- **Tertiary, marigold `#c4801a`:** a chart's third series, and the ground of a highlight such as New or Bring this, with the ink on it, once or twice a page. By night `#f2cd78`.
- **Neutral `#8f7d88`:** list markers, chart axes and icons.
- **Surface `#fdf4f8` and on-surface `#2a2127`:** a pale pink-white page and a plum-black ink. By night the page `#25171c` and a pale pink-white `#f6e9f0`, short of pure white.
- **Surface-variant `#f8e8f0` and on-surface-variant `#63505d`:** table heads, callouts and code; captions, dates and small print. By night `#321f28` and `#c9b3c0`.
- **Outline `#e3c6d4`:** hairlines between rows. By night `#4a3843`.
- **Error `#b42318`:** a missing signature or an overdue fee, always with the words. By night `#ff9a90`.

For charts, use grape, deep sky, marigold and the neutral, then a dashed line for a fifth series. By day the deep sky is darkest, the grape between and the marigold lightest; by night the sky is lowest, the lavender between and the marigold brightest. So bars side by side stay apart without colour vision and on a greyscale printout, and each keeps at least 3:1 on its page. A quantity is a ramp of grape from the outline colour to the primary.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 14.5:1 | 14.6:1 |
| on-surface-variant on surface | 6.9:1 | 8.8:1 |
| primary on surface (links) | 5.1:1 | 5.7:1 |
| primary on surface-variant | 4.7:1 | 5.1:1 |
| on-primary on primary | 5.5:1 | 5.7:1 |
| on-band on band | 9.6:1 | 9.9:1 |
| on-secondary on secondary | 11.1:1 | 4.8:1 |
| error on surface | 6.1:1 | 8.4:1 |

The band's sheen only lightens it: plum keeps 9.0:1 on its deepest stop, `#fcaadd`, and 11.5:1 on its lightest. By night the pale pink keeps 8.0:1 on the lightest teal of the sheen.

## Typography

Scale ratio 1.25, from a body size of 16 px: 13, 16, 20, 25, 31, 39 and 49 px. A major third gives a note home a heading a child could point at and a body a tired parent can read, with a clear jump between them, which is the tempo this design asks for.

- **Display, 49, 39 and 31 px:** a cover's title, a figure, a slide's statement. Baloo 2 at 800 and 700, leading 1.08 to 1.12, tracked in by 0.014 to 0.02 em, since a round heavy face set loose looks puffy rather than friendly. Baloo 2's figures are heavy enough to be the focal point of a slide at that weight.
- **Headline, 31, 25 and 20 px at 700:** a section's or a slide's heading, in sentence case, one line where it can be.
- **Title, 20 px in the display face at 600, then 16 and 13 px in the text face at 700:** a card's heading, a name on a list, a table's caption.
- **Body, 19, 16 and 14 px at 400:** 16 px at 1.6 is the reading size, with open leading because these notes are read standing up at the gate; Gantari's large x-height reads like a bigger size than it is. 19 px for a slide's body and a lede; 14 px for small print.
- **Label, 15, 14 and 12 px at 600, tracked 0.02 to 0.05 em:** buttons, table heads, field names on a slip.
- **Code, 14 px:** the reader's own monospace, for the rare booking reference; this design ships no mono, as a daycare's paperwork has no code.

In print, body is 10.5 pt and the smallest label 8 pt. Both faces draw lining figures by default, so a fee or a date never mixes old-style numerals into a line. Figures in a total are proportional, as Gantari has no tabular ones (see Decisions); Baloo 2's figures are tabular on request.

## Layout

A 12-column grid, 1120 px wide with 24 px gutters; prose keeps to about 64 characters a line (seven columns), a little shorter than usual, so a note reads in one breath. A deck is 16:9 with one idea a slide. A sheet for paper is US Letter with 0.7 in margins, its size held in one pair of properties beside its `@page` rule.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 48 px. A die-cut border takes up to 10 px outside its card, so cards in a row are separated by at least lg, and a sheet's border never meets the next one. A note home opens with its heading, the date and the room as a label, then md before its paragraphs; a list of things to pack sits after the paragraph that explains it, with sm between items so a parent can tick them off. On a phone at 320 px, margins fall to md, cards stack and the display sizes step down one level.

## Elevation & Depth

Depth is a sticker's. Every raised thing, a card, a sheet, a slide, has a thick white border round it and a soft lift beneath it, from one light above, in the plum ink at a quarter strength: `--shadow-1` a 6 px border and a small lift for cards and slides, `--shadow-2` an 8 px border and a fuller lift for a sheet on its desk, `--shadow-3` a 10 px border for the one thing on a screen that is held up. The border is the card's only edge, so a card never also has a line round it.

The desk under every sheet and slide is the book's own page, a shade paler than the cover with a lighter sheen at its top left, so a white border reads all the way round a sheet. By night the border becomes a plum ring a step lighter than the page, and nothing casts a shadow: raised surfaces are lifted by lightness, never by a dark halo. Print drops the lift and the border; the sheet is the paper.

## Shapes

Soft, rounded corners throughout, since nothing in a sticker book is sharp: sm 8 px for code and tags, md 14 px for buttons, inputs and callouts, lg 22 px for cards and slides, and full only for badges. Rules are 1 px hairlines in the outline colour; a heavier rule is twice that, in the ink, under a table's head and above a total.

The **pattern** is four stickers pressed along the top right of every cover: a mint tent with a marigold door and a grape pennant, a marigold reward star, a sky crayon in its paper wrapper and a lilac daisy, each with its own white border and lift. They sit between x 1204 and 1574 and above y 110 of their 1600 px tile, so on a cover they stay in the corner above the figure card, and they never sit under a word. By night the same stickers are drawn a step deeper with a softer border. There is no **ornament**: nothing is drawn under a title, as the stickers already say what this design is.

## Motion & Micro-interaction

A sheet, a card or a slide arrives once with `--motion-enter`: from a touch larger and turned half a degree, pressed flat in 300 ms with a slight give at the end, the way a sticker settles under a thumb. Nothing moves after that (`--motion-ambient` is `none`).

Interface feedback uses the motion tokens: a state change in 140 ms, a surface entering in 300 ms, one leaving in 180 ms. Print shows everything at rest, and a reader who asks for reduced motion sees no entrance at all.

## Voice & Content Strategy

Sticker Book writes like a good key worker's note home: warm, plain and specific, with the date, the time and the thing to bring. `VOICE.md` holds the detail:

- **Tone:** warm without gushing. The warmth is in being clear and on time, never in exclamation marks.
- **Requests:** what, by when and why, in that order: "Please send a named sun hat by Thursday; we walk to the meadow at 9:30."
- **Headings:** sentence case, a plain statement, under eight words.
- **Dates and money:** Thursday, March 12; $1,342.00; 9:30 to 11:45.
- **Children:** first names only in examples, and never a real child's.

## Components

- **Buttons:** grape `button-primary` and deep sky `button-secondary`, label-lg, md corners, 48 px high, so a thumb finds them at the gate. One primary action a note: "Sign the trip slip".
- **Link:** grape in the body size, underlined. Lavender by night.
- **Card:** the page colour with lg corners and `--shadow-1`, a 6 px die-cut edge and a lift, as its only edge. No line round it.
- **Callout:** surface-variant with md corners, for "Bring this" or a change to the usual day.
- **Table:** `table-header` in label-md on surface-variant, hairline rows, a heavier rule over a total; amounts right-aligned.
- **Divider:** the outline hairline between parts; never a row of stickers.
- **Caption:** body-sm in on-surface-variant, for a photograph's note or a source.
- **Badge:** a small bubblegum sticker with plum words, label-sm, full corners, for a room's name or "Ages 2 to 3".
- **Status done:** label-md in deep sky beside Signed or Paid.
- **Highlight:** label-md in the ink on a marigold sticker, for New or Bring this.
- **Icon:** neutral, line-drawn, round-ended, at text size.
- **Error text:** the error colour with what is missing and what to do: "No signature yet. Sign by Tuesday so we can plan helpers."
- **Code:** the reader's monospace on surface-variant with sm corners, for a booking reference.

## Do's and Don'ts

- Do let the white border be the only edge a card has.
- Do keep stickers to covers, title slides and the corner of a post; inside a document the die-cut edge of the sheet is enough.
- Do write the date, the time and the thing to bring in the first two lines of a note.
- Do check a note on a phone at 320 px and printed on a home printer.
- Do keep marigold for one or two highlights a page.
- Don't put a sticker, a pattern or a tint under a paragraph a parent came to read.
- Don't add a hard offset shadow, a hairline frame round a card or a second border inside the white one.
- Don't use more than one exclamation mark in a whole note, and never in a heading.
- Don't use baby talk or nicknames for children, staff or parents.
- Don't say "seamless", "empower", "unlock" or "world-class".

## Decisions

- The ground is a pale pink-white page and the band is bubblegum: the readers are parents of under-fives, and the first thing this design should say is "the nursery", the way a child's sticker book does, before a single word is read (Purpose).
- The calling card is the die-cut sticker in `--shadow-1` to `--shadow-3`: a thick white border round every card, sheet and slide with a soft lift beneath it. It reaches every document a template draws, the invoice's sheet and amount, every slide and the hero's card, rather than living in an ornament a template may never show.
- The lift is blurred, never a hard offset, and the border is thick, never a hairline: a peeled sticker has a soft shadow and a wide white edge, and that keeps it apart from a brutalist offset and from a thin frame round a card.
- The shadows come from one light above, in the plum ink at about a quarter strength and never coloured, with a blur of 12 px at most (D-16, D-41).
- By night the border is a plum ring a step lighter than the page and nothing casts a shadow: a white border on a dark page glares, and the readers open these notes at bedtime (D-17).
- `--gradient-surface` is the book's own page, `#f6bfdd`, a shade paler than the cover, so the sheet of an invoice reads as a sticker pressed onto the book, white edge all the way round (Purpose). By night it is the night page, and the ring does the work.
- `--gradient-brand` is the bubblegum page with the sheen of glossy paper from its top left, one hue's own range from `#ffcdee` to `#fcaadd` (D-15); `--gradient-accent` is the same page lit from the right, for a social post. By night both are the book's deep teal inside cover, from `#1a4d55` to `#0e3740`, so a cover is not the brightest thing in a dim room (D-17), the pastel stickers glow against it, and a night cover is told apart from the plum and violet covers of this design's neighbours in the same family.
- `--pattern` is four stickers in the tile's top right, a tent, a reward star, a crayon and a daisy, all above the figure card's edge, so a cover's corner carries the card by day and, a step deeper, by night (D-51).
- `--ornament` is `none`: a mark under a title would be one more underline, and the stickers are already the design's own carrier.
- Baloo 2 over Gantari: Baloo 2's round, heavy letters are the voice of a children's book at 49 px and stay friendly in a heading (D-22). Gantari is open and round at 16 px, with a true italic and a bold, so emphasis in a note is never faked (D-20, D-29).
- No monospace: a daycare's paperwork has no code, and the reader's own monospace covers a booking reference (D-27).
- Body at 16 px with 1.6 leading, in a face with a large x-height: these notes are read standing up, on a phone, at the end of a day, and at that size an invoice's totals and a slip's dates stay on one line each (D-23).
- Grape `#904ea6` is the one accent, kept to links, one action and a figure; deep sky and marigold are the sheet's second and third colours, each held to a job (D-14).
- The night cover's teal `#123e46` sits close to the night covers of other designs drawn in deep teal and sea blue; night covers are not told apart by their colour in this catalogue, so the four stickers in the corner and the white-bordered mitten carry Sticker Book's cover by night, drawn at full strength on the page's hero and with soft pink-white borders that hold on the teal.
- The grape accent stays though Mild Panic, in the same family, also writes in violet: every free hue for a link on this pink-white page lands nearer some other design, and Sticker Book's bubblegum band, round chunky face and die-cut border tell it from Mild Panic's warning yellow, hand-lettered face and halo at a glance.
- Grape, deep sky and marigold sit at three lightnesses by day and by night, so a chart of attendance or fees holds without colour vision and in grey (D-19).
- Waives D-28: Gantari has no tabular figures, so a column of fees is set right-aligned in its proportional lining figures, and the column ends in one place at its right edge while digits above it may differ a little in width. Gantari was chosen for its open forms at a phone's size, which a tabular face of the same voice could not give.
- `--logo`, `--logo-on-primary` and `--logo-dark` give the mitten sticker: grape with a bubblegum cuff inside a white border with a pale cut line on the page, the same sticker with its white border alone on the band by day and by night, and a lighter grape with a softer border on the night page. A mitten is the first thing on every packing list for the under-fives (D-45).
- `--motion-enter` is one press, 300 ms from a touch larger and turned, settling flat (motion 1); `--motion-ambient` is `none`, as a document has no way to pause anything that moves (D-42, D-43).
- `--surface-raised` is the page itself by day, so the white border shows against both the sheet and the desk; by night it is the surface-variant, a step lighter than the page.
- Rejected: a felt-pen nursery, cream paper with a hand-lettered face and wobbly crayon lines. It is charming on a wall display, but a hand-lettered face tires a parent reading fees, and wobbly lines are another design's character.
- Rejected: a calm, quiet nursery in sage and oat with a thin serif and colour only in rules. Restful, but it reads as a boutique rather than a child's world, and it throws away the joy the readers recognise at once.
