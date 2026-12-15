---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Endpaper
description: An independent bookshop. Every cover is greengage bookcloth, every desk is the inside of a book's cover with its cloth turned in and a block-printed endpaper of commas, and the menu opens as a contents page in big numbered serif links. For newsletters, staff picks, event cards and order slips from a shop that reads what it sells.
colors:
  primary: "#45263f"
  on-primary: "#f4f5e6"
  secondary: "#8a8828"
  on-secondary: "#1c1319"
  tertiary: "#935a77"
  neutral: "#797467"
  surface: "#f4f5e6"
  on-surface: "#271d23"
  surface-variant: "#e5e7cf"
  on-surface-variant: "#5d4d56"
  outline: "#848355"
  error: "#a8261b"
  band: "#a9a73c"
  on-band: "#201019"
  dark:
    primary: "#cbcc3b"
    on-primary: "#22171d"
    secondary: "#bd8eac"
    on-secondary: "#22171d"
    tertiary: "#e9e3bd"
    neutral: "#96888f"
    surface: "#22171d"
    on-surface: "#e9e9dd"
    surface-variant: "#32242c"
    on-surface-variant: "#beafb7"
    outline: "#81814f"
    error: "#ff9d90"
    band: "#5b5c1c"
    on-band: "#f4f5e6"
typography:
  display-lg:
    fontFamily: Bikeshed Endpaper Display, Georgia, serif
    fontSize: 64px
    fontWeight: 500
    lineHeight: 1.05
    letterSpacing: -0.02em
  display-md:
    fontFamily: Bikeshed Endpaper Display, Georgia, serif
    fontSize: 54px
    fontWeight: 500
    lineHeight: 1.06
    letterSpacing: -0.015em
  display-sm:
    fontFamily: Bikeshed Endpaper Display, Georgia, serif
    fontSize: 45px
    fontWeight: 500
    lineHeight: 1.08
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Endpaper Display, Georgia, serif
    fontSize: 37px
    fontWeight: 500
    lineHeight: 1.14
    letterSpacing: -0.005em
  headline-md:
    fontFamily: Bikeshed Endpaper Display, Georgia, serif
    fontSize: 31px
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: 0em
  headline-sm:
    fontFamily: Bikeshed Endpaper Display, Georgia, serif
    fontSize: 26px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Endpaper Text, Arial, sans-serif
    fontSize: 22px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Endpaper Text, Arial, sans-serif
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Endpaper Text, Arial, sans-serif
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Endpaper Text, Arial, sans-serif
    fontSize: 22px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Endpaper Text, Arial, sans-serif
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Endpaper Text, Arial, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Endpaper Text, Arial, sans-serif
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.01em
  label-md:
    fontFamily: Bikeshed Endpaper Text, Arial, sans-serif
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.015em
  label-sm:
    fontFamily: Bikeshed Endpaper Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.02em
rounded:
  sm: 1px
  md: 2px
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
    duration: 140ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 320ms
    timingFunction: cubic-bezier(0.2, 0.7, 0.2, 1)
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
    height: 46px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 16px
    height: 46px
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
  contents-leaf:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.headline-lg}"
    rounded: "{rounded.md}"
    padding: 32px
  contents-number:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.headline-md}"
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
    textColor: "{colors.primary}"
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

**Purpose.** For the regulars of an independent bookshop, who read what its staff have been reading. They get a monthly newsletter, a card for an author's evening, and a slip tucked into the order waiting behind the till. The feeling is the minute after a new hardback is opened, before the story has started and while it could still be anything.

**Temperament.** Density 2, tempo 2, motion 2. A page is set for reading, with one large thing to land on and plenty of plain text after it; headings step up by an even minor third; a section settles like a turned page, and the menu opens in two unhurried moves.

**Stance.** Marked: greengage bookcloth covers every cover, title slide, masthead and social card, in both schemes; inside, colour comes back as aubergine in links, numbers and one action, and as the cloth turned in round the desk.

**Calling card.** The inside of a book's cover: cloth turned in over four edges, with a block-printed endpaper of repeated commas pasted between them. The turn-in frames the desk in `--gradient-surface`, the print shows at a cover's turned corner in `--pattern`, its comma sits in the rule under a title in `--ornament`, and on the poster the contents page lies on the whole sheet.

Endpaper is drawn from the two leaves nobody reads: the sheet pasted inside a book's cover and the blank one facing it. Binders printed them from small wooden blocks, one shape stamped over and over, a quarter turn at a time. Here the block is a comma, the mark that says there is more to come. The colour is greengage, a dull yellow-green plum and a real bookcloth colour, with aubergine for the ink.

Headings, numbers and the contents page are set in Bikeshed Endpaper Display, a renamed subset of Ibarra Real Nova: a revival of the types cut in Madrid for a 1780 edition of Don Quixote, soft in its curves and firm at its serifs, with an italic that earns its keep. Bikeshed Endpaper Text, a renamed subset of Ysabeau Office, sets everything read at length: a sans serif drawn on the bones of an old-style roman, so it sits beside the display face without copying it.

The sample logo is a book's board seen from the inside: its cloth turned in and mitred at four corners, and one comma on the paper between. It carries no letters, so it never contradicts the shop a document names; a shop replaces it with its own mark.

## Colors

The palette is one bound book: the cloth, the ink, and the pale green-white of the paper.

- **Band, greengage cloth `#a9a73c`, and on-band `#201019`:** every cover, title slide, masthead and social card, woven with two sets of fine threads. Dark ink holds 7.2:1 on it. By night the same cloth in lamplight, `#5b5c1c`, with pale type at 6.4:1.
- **Primary, aubergine `#45263f`:** links, the one action, the numbers of a contents page, the first series of a chart; 11.9:1 on the paper. By night greengage `#cbcc3b` takes the job, at 10.1:1.
- **On-primary:** the paper by day, the night ground by night.
- **Secondary, dark greengage `#8a8828`:** a chart's second series and a second action, with dark ink on it. By night a pale mulberry `#bd8eac`.
- **Tertiary, mulberry `#935a77`:** a chart's third series and the name of the person who picked a book. By night the colour of old paper, `#e9e3bd`.
- **Outline `#848355`:** every rule and field edge, 3.6:1 on the paper. By night `#81814f`.
- **Neutral `#797467`:** list markers, chart axes and icons.
- **Surface `#f4f5e6` and on-surface `#271d23`:** a paper with a little of the cloth's green in it and an ink with a little aubergine. By night `#22171d` and `#e9e9dd`.
- **Surface-variant `#e5e7cf` and on-surface-variant `#5d4d56`:** the endpaper's ground, table heads and quiet panels; captions and secondary text. By night `#32242c` and `#beafb7`.
- **Error `#a8261b`:** errors, always with the word. By night `#ff9d90`.

For charts, use aubergine, dark greengage and mulberry, then the neutral, then hatching. Aubergine is far darker than the other two, so the pair that must be told apart in grey is never greengage beside mulberry alone: label those two directly. A quantity is a ramp from the endpaper's ground to aubergine.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 14.8:1 | 14.2:1 |
| on-surface-variant on surface | 7.2:1 | 8.3:1 |
| primary on surface (links) | 11.9:1 | 10.1:1 |
| on-primary on primary | 11.9:1 | 10.1:1 |
| on-band on band | 7.2:1 | 6.4:1 |
| error on surface | 6.4:1 | 8.7:1 |

## Typography

Scale ratio 1.2, a minor third, from an 18 px body: 15, 18, 22, 26, 31, 37, 45, 54 and 64 px, with 14 px for the smallest labels. Both faces have small lower-case letters, so 18 px here reads as 16 px does elsewhere.

- **Display, 64, 54 and 45 px at 500:** a cover's title, a figure that stands alone and a chapter's title, tracked in by up to 0.02 em. Medium weight, because the regular's thin strokes fade at these sizes on a coloured cover and the bold loses the curves.
- **Headline, 37, 31 and 26 px:** a section's heading and the links of the contents page. An italic marks the one thing pointed at or picked, never a whole paragraph.
- **Title, 22, 18 and 15 px at 600:** in the text face, for a card's heading and a table's caption.
- **Body, 22, 18 and 16 px at 400:** 18 px at 1.55 is the reading size; 22 px for a lede; 16 px for notes and dense tables.
- **Label, 16, 15 and 14 px at 600:** buttons, table heads and field names, in sentence case.

Figures are lining everywhere. The display face draws an old-style 1 as a small capital I, so a chapter's number or a date of the 19th would be misread. The text face's figures are lining and all one width, so a column of prices lines up. Titles in running text are set in italic, as a bookseller writes them. In print body is 10.5 pt and the smallest label 8 pt.

## Layout

A 12-column grid, 1120 px wide with 24 px gutters; prose keeps to about 66 characters a line. A newsletter and an order slip are US Letter sheets with 0.75 in margins. A deck is 16:9 with one idea a slide.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 56 px. A section opens like a chapter: its number in italic, its title, then lg before the first line. One thing on a page is large, a jacket or a date, and everything beside it is text. On a phone at 320 px margins fall to md, the display sizes step down one level and the inside cover's turned-in cloth narrows from 36 px to 20.

## Elevation & Depth

Two levels. The desk is the inside of the cover, and a leaf lies on it with one soft shadow, `--shadow-2`. `--shadow-3` is for the one thing a page lifts above that: the contents page while it is open, or the large jacket of a lead pick. Anything inside a leaf is separated by a fine rule or by space, never by a second shadow.

The **surface gradient** is the desk: the endpaper's pale ground with 18 px of greengage cloth turned in over all four edges and a darker line where the pasted paper starts. Print drops the desk.

## Shapes

A book has square corners: sm 1 px, md 2 px, lg 4 px for a slide or a phone-sized card, full only for an avatar. Rules are 1 px in the outline colour.

The **pattern** is the endpaper seen at a cover's turned-back top-right corner, 180 px along each edge of its 1600 px tile and opaque, so it never runs under a title or the figure card. The **ornament**, under a title, is the comma and its mirror facing each other across a dot, between two fine rules. The full print, a comma stamped four times to a 96 px tile with a quarter turn each time, is `assets/endpaper-print.svg`: use it for a whole sheet and never behind words.

## Motion & Micro-interaction

A section fades in and settles 6 px in 420 ms, once, like a page laid down; `--motion-ambient` is `none`.

The menu is the one larger movement. The Contents button grows into a leaf in two moves: wider for 260 ms, then down for 400 ms, the second starting just before the first has finished, easing out. Each link rises 10 px as the paper reaches it, and the last one is still by 860 ms. Closing runs the two moves backwards in 390 ms. Pointing at a link, or reaching it with the Tab key, turns it italic and softens the others to a grey that still reads at 4.5:1. Reduced motion opens and closes it with no movement, and print leaves it out.

Interface feedback uses the motion tokens: 140 ms for a state change, 320 ms for a surface entering, 200 ms for one leaving.

## Voice & Content Strategy

Endpaper writes like the person at the till who has read the book: definite, brief and generous with reasons. `VOICE.md` holds the detail:

- **Tone:** say who read it and what it did to them. A reason beats praise.
- **Titles:** in italic, with the author the first time.
- **Headlines:** sentence case, short, with something real in them: a name, a night, a book.
- **Prices:** $27.00, with the binding: hardback, paperback.
- **Dates:** Thursday, March 19; times as 6:30 pm.

## Components

- **Contents menu:** a Contents button that grows into a tall leaf of numbered serif links, five to seven of them. It needs no script to open or close; its script keeps the Tab key inside while it is open. Its markup, styles and script are beside this file: `@components/navigation/menu.html`
- **Inside cover:** a sheet of the endpaper print with the cloth turned in round it and mitred at each corner, for one large thing to lie on: `@components/inside-cover/inside-cover.html`
- **Staff pick:** a jacket, who picked it and why, in their own words: `@components/staff-pick/staff-pick.html`
- **Event card:** the date large at the left, then who, when and how to come: `@components/event-card/event-card.html`
- **Order slip:** what was ordered, what it costs and until when it is kept: `@components/order-slip/order-slip.html`
- **Buttons:** aubergine `button-primary` with paper-coloured type and greengage `button-secondary` with dark ink; label-lg, md corners, 46 px high. One primary action a page.
- **Link:** aubergine, underlined; greengage by night.
- **Card:** the raised paper with `--shadow-2` and no border.
- **Callout:** surface-variant with md corners, for a note such as "We keep an order for 14 days".
- **Contents leaf and contents number:** the raised leaf in headline-lg and the italic numeral beside each link.
- **Table:** `table-header` in label-md on surface-variant; rows ruled in the outline colour; prices right-aligned.
- **Divider:** a 1 px rule.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** label-sm in aubergine on surface-variant, for a binding or a status such as On the table by the door.
- **Status done:** label-md in aubergine beside Ready to collect.
- **Highlight:** title-md in mulberry, for the name of the person who picked a book.
- **Icon:** neutral, line-drawn at text size.
- **Error text:** the error colour, saying what is wrong and what to do.
- **Code:** the text face on surface-variant; a shop's documents rarely need it.

## Do's and Don'ts

- Do open a page on one large thing, a jacket, a date or a title, and set the rest as text.
- Do keep the full endpaper print clear of words; lay a leaf of paper on it and write on that.
- Do number the contents page, and keep it to seven links or fewer.
- Do set book titles in italic, and name who picked each one.
- Don't use greengage for text on the paper: it holds only 2.3:1. It is cloth, not ink.
- Don't round a corner past 4 px; books are cut square.
- Don't stack a shadow inside a shadow: one leaf on one desk.
- Don't draw a closed book, a stack of books or a pair of reading glasses.
- Don't write "must-read", "unputdownable", "curated" or "book lovers".

## Decisions

- The calling card is the inside of a book's cover, cloth turned in over four edges round a block-printed endpaper: a bookshop's customers see that sheet first in every hardback they open, and no other design here frames its desk or prints one repeated block (Purpose, D-05, D-09).
- The block is a comma rather than a leaf or a paisley: it belongs to writing, it is one simple shape that survives at 16 px, and turned four ways it makes a print that reads as hand-stamped (D-45).
- The menu is a contents page: an independent bookshop's site has five or six places to go, and a book already has a form for that, big numbered lines of its own serif. Pointing at one turns it italic and softens the rest, so the eye has one place to be (D-32).
- The menu grows from its button in two moves, 620 ms in all, wider and then down, because a leaf is unfolded across and then down; it eases out and stops (D-42, D-91). Both moves are CSS on the browser's own popover, so it opens, closes and answers Escape with no script (D-66).
- The softened links keep 4.5:1 instead of fading by opacity, so every destination can still be read while one is pointed at (D-67).
- The poster's cover shows the endpaper with the shop's bookplate pasted on it, and no contents page: a menu drawn open beside its own button opens a second time on top of itself (D-66, D-96).
- The band is greengage `#a9a73c` with dark ink on it, not white: it is a real bookcloth colour, it is clear of every other cover in the catalogue, and white type on it would reach only 2.5:1 (D-17, D-67).
- The ground `#f4f5e6` carries the cloth's own green at a chroma under 0.02, so it is the paper of this book and not a default cream (D-13, D-83).
- Aubergine is the one accent by day for links, numbers and the action; greengage takes the job by night, when the paper is dark and the cloth glints (D-14, D-17).
- Ibarra Real Nova over Ysabeau Office: one was cut for a famous book and the other is a sans serif built on old-style proportions, so headings have a history and long text stays plain (D-20, D-29). Display type is medium, 500, because the regular's thin strokes thin out on cloth.
- Figures are lining only, although the face was cut with old-style ones: its old-style 1 is a small capital I, and a date on an event card must never be read twice (D-28).
- An event card's date is 93 px, two steps of the scale past the largest display size: a card has one date and it is what people look for, so it goes past the limit a page's title keeps (D-24, D-32).
- Body text is 18 px: both faces have an x-height of 0.42 em, so 18 px here is the size 16 px is in most faces (D-23).
- `--shadow-2` and `--shadow-3` are the only depth, a leaf on a desk and the one thing lifted over it; `--shadow-1` is `none` (D-41).
- `--initial-letter` is 2: a newsletter opens as a chapter does, and two lines suit a paragraph that may be short.
- The cloth's threads are drawn at 3 and 4 parts in a hundred: any stronger and they turn into a grid behind the words, and at the size of a card into a mesh (D-39, D-51). `--gradient-surface` is the turned-in cloth round a desk, and the pages on it keep their own paper (D-39).
- `--motion-enter` is a 420 ms settle, once, and `--motion-ambient` is `none` (D-42, D-43).
- The books, their jackets and the shop are invented, and each jacket is drawn from the endpaper's own comma and colours, so a shop's real jackets replace them without a clash (D-56).
- Rejected: a library look, oxblood leather, gilt and a typewritten index card. It is handsome and belongs to a library or a collector, and a bookshop sells this month's paperbacks.
- Rejected: a reading-corner look, a warm lamp, an armchair and soft terracotta. Every café bookshop wears it, and it shows a mood instead of a book.
