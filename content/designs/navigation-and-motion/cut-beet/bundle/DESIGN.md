---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Cut Beet
description: A food co-op, seen in cross-section. Covers are beet pink with a chioggia beet cut across and ringed like a target, every vegetable is drawn as its first slice, and the menu is a pill at the thumb that grows up into a card. For weekly boxes, receipts, shelf labels and a member app, on a phone first.
colors:
  primary: "#9e3378"
  on-primary: "#ffffff"
  secondary: "#2b611d"
  on-secondary: "#ffffff"
  tertiary: "#92500b"
  neutral: "#6d7565"
  surface: "#eaefe2"
  on-surface: "#24191e"
  surface-variant: "#d9e4cb"
  on-surface-variant: "#604c55"
  outline: "#718264"
  error: "#ad1f12"
  band: "#c62f63"
  on-band: "#ffffff"
  pill: "#321825"
  on-pill: "#eff5df"
  dark:
    primary: "#e17eb9"
    on-primary: "#1b1013"
    secondary: "#96cd76"
    on-secondary: "#1b1013"
    tertiary: "#efb062"
    neutral: "#96878e"
    surface: "#1b1013"
    on-surface: "#eaede2"
    surface-variant: "#35232b"
    on-surface-variant: "#c5b6bc"
    outline: "#856c77"
    error: "#ff9b8a"
    band: "#81143d"
    on-band: "#fef1f6"
    pill: "#e4ecd2"
    on-pill: "#321825"
typography:
  display-lg:
    fontFamily: Bikeshed Cut Beet Display, Georgia, serif
    fontSize: 61px
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: -0.02em
  display-md:
    fontFamily: Bikeshed Cut Beet Display, Georgia, serif
    fontSize: 51px
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: -0.015em
  display-sm:
    fontFamily: Bikeshed Cut Beet Display, Georgia, serif
    fontSize: 42px
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Cut Beet Display, Georgia, serif
    fontSize: 35px
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Bikeshed Cut Beet Display, Georgia, serif
    fontSize: 29px
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: -0.005em
  headline-sm:
    fontFamily: Bikeshed Cut Beet Display, Georgia, serif
    fontSize: 24px
    fontWeight: 800
    lineHeight: 1.25
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Cut Beet Text, Arial, sans-serif
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Cut Beet Text, Arial, sans-serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Cut Beet Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  body-lg:
    fontFamily: Bikeshed Cut Beet Text, Arial, sans-serif
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Cut Beet Text, Arial, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Cut Beet Text, Arial, sans-serif
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Cut Beet Text, Arial, sans-serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  label-md:
    fontFamily: Bikeshed Cut Beet Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.005em
  label-sm:
    fontFamily: Bikeshed Cut Beet Text, Arial, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.01em
rounded:
  sm: 8px
  md: 16px
  lg: 32px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 32px
  xl: 64px
motion:
  state-change:
    duration: 160ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 360ms
    timingFunction: cubic-bezier(0.2, 0.7, 0.2, 1)
  surface-exit:
    duration: 300ms
    timingFunction: cubic-bezier(0.5, 0, 0.3, 1)
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.full}"
    padding: 16px
    height: 52px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.full}"
    padding: 16px
    height: 52px
  link:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.body-md}"
  menu-pill:
    backgroundColor: "{colors.pill}"
    textColor: "{colors.on-pill}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.full}"
    height: 60px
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
    rounded: "{rounded.full}"
    padding: 8px
  status-done:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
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

**Purpose.** For the members of a food co-op, who own the store they shop in. It is this week's box and what is in it, the receipt with the shift discount taken off, the label on the shelf with two prices, and the app somebody opens with one thumb while the other hand holds a bag of leeks. It is meant to cheer people up for a second, the way a plain brown root does when it turns out to be striped.

**Temperament.** Density 3, tempo 3, motion 3. Short lists with a picture to every line, prices large, and one springy movement at the foot of the screen; everything else keeps still.

**Stance.** Bold: beet pink covers every cover, title slide, masthead and social card, with a cut beet at its corner, in both schemes; inside, pages are pale celery, magenta carries links and the one action, and the only other bright colours are the vegetables themselves.

**Calling card.** A chioggia beet cut across, its red and white rings like a target. It fills the right of the poster, too big for the page, a quarter of it sits in a cover's top-right corner in `--pattern`, and four slices of it turn edge on under a title in `--ornament`. The same cut is made through everything the co-op sells: a carrot's rays, a leek's layers, the star in an apple.

Cut Beet comes from one moment at a kitchen counter, the first cut through a beet nobody expected to be striped. A vegetable from outside is a lump; cut across, it is a drawing, and no two kinds have the same one. So nothing here is a photograph of a basket. A thing is shown by its slice, flat and bright, and the slices are the pictures in a list, the marks on a label and the rings in the chart of what is in season.

The headings, the prices and the menu are in Bikeshed Cut Beet Display, a renamed subset of Sansita: a soft, heavy face with a brush's swelling in its strokes and the ends of its letters cut on a slant, like something already sliced. It comes in one weight here, ExtraBold. Under it runs Bikeshed Cut Beet Text, a renamed subset of Familjen Grotesk, a plain sans serif with slightly narrow letters, so a list fits a phone, and figures of one width for a receipt.

The sample logo is a beet halved from stem to tail, its rings showing and its two stems left on. It has no letters in it, and a co-op puts its own mark in its place.

## Colors

The colours are a beet's: its flesh, its stem, its leaf and its skin, on the pale green inside a stick of celery.

- **Band, beet pink `#c62f63`, and on-band white:** every cover, title slide, masthead and social card. White holds 5.3:1 on it. By night the skin of the beet, `#81143d`, with pale type at 9.1:1.
- **Primary, stem magenta `#9e3378`:** links, the one action, a figure that stands alone, the first series of a chart; 5.6:1 on the surface. By night orchid, `#e17eb9`.
- **On-primary:** white by day, the night page by night.
- **Secondary, leaf green `#2b611d`:** a chart's second series, a second action, and good news such as Ready to pick up. White holds 7.4:1 on it. By night `#96cd76`.
- **Tertiary, squash `#92500b`:** a chart's third series and the word that asks for something, such as Two shifts open. By night `#efb062`.
- **Pill `#321825` and on-pill `#eff5df`:** the menu at the foot of the screen, 14.5:1, always the opposite of the page: nearly black by day and pale by night.
- **Outline `#718264`:** rules and field edges, 3.5:1. By night `#856c77`.
- **Neutral `#6d7565`:** list markers, chart axes and icons.
- **Surface `#eaefe2` and on-surface `#24191e`:** celery, and an ink with a little beet in it. By night `#1b1013` and `#eaede2`.
- **Surface-variant `#d9e4cb` and on-surface-variant `#604c55`:** table heads, quiet panels and the empty months of a season; captions and secondary text. By night `#35232b` and `#c5b6bc`.
- **Error `#ad1f12`:** errors, always with the word. It is a tomato red, well apart from the magenta of a link. By night `#ff9b8a`.

The vegetables keep their own colours in their own drawings, by day and by night, and lend them to nothing else. For charts, use magenta, leaf green and squash, then the neutral, then hatching. The three are near one another in greyscale, so label them directly on anything that may be printed without colour. A quantity is a ramp from the pale panel to magenta.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 14.6:1 | 15.7:1 |
| on-surface-variant on surface | 6.7:1 | 9.5:1 |
| primary on surface (links) | 5.6:1 | 7.0:1 |
| on-primary on primary | 6.6:1 | 7.0:1 |
| on-band on band | 5.3:1 | 9.1:1 |
| error on surface | 6.0:1 | 9.1:1 |

## Typography

Scale ratio 1.2, a minor third, from a 17 px body: 14, 17, 20, 24, 29, 35, 42, 51 and 61 px, with 13 px for the smallest labels. The display face is already heavy, so levels can sit close together and still be told apart.

- **Display, 61, 51 and 42 px:** a cover's title, a price on a shelf label and a section's title, tracked in by up to 0.02 em.
- **Headline, 35, 29 and 24 px:** a heading inside a section, a place in the menu and what a label names.
- **Title, 20, 17 and 14 px at 700:** in the text face, for a card's heading and a line in a list.
- **Body, 20, 17 and 15 px at 400:** 17 px at 1.55 is the reading size; 20 px for a lede; 15 px for notes and tables.
- **Label, 17 px at 700 and 14 and 13 px at 600:** buttons and the pill, table heads and field names.

The display face has one weight and no italic: never ask for bold or a slant in it, because a browser would fake both. Emphasis inside a sentence is the text face's own bold or italic. Receipts and price lists use figures of one width; a price alone on a label uses the display face, whose figures are of one width already. In print body is 10.5 pt and the smallest label 8 pt.

## Layout

Phone first: a column of 358 px with 16 px margins, then a 12-column grid, 1120 px wide with 24 px gutters. Prose keeps to about 64 characters a line. A letter is a US Letter sheet with 0.75 in margins, a receipt prints 80 mm wide, the width of a till roll, and a shelf label is at most 360 px across. A deck is 16:9 with one idea a slide.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 64 px. Anything a thumb must reach is in the lower third of the screen and at least 52 px high. Leave 108 px clear at the foot of any page with the menu, so the pill never lies on the last line. At 320 px the display sizes step down one level and margins stay at 16 px.

## Elevation & Depth

Three levels. The page is flat. A card lies on it with `--shadow-1`, a short tinted shade. The pill and its card float over everything with `--shadow-3`, because they are the one thing that does not scroll. Nothing has a border and a shadow at once.

The **surface gradient** behind every sheet is rings, 28 px apart, spreading from the bottom-right corner of the pale panel, as faint as the rings in a white turnip. Print drops them.

## Shapes

Nothing in a vegetable is square. Corners are sm 8 px, md 16 px and lg 32 px, and the pill, buttons and badges are fully round. A card inside a card has a smaller corner than the one around it, so the two curves run together. Slices are never perfect circles: each is drawn with a slight wobble, the same wobble at every ring.

The **pattern** is a quarter of a cut beet in a cover's top-right corner, inside the last 200 px of its 1600 px tile both ways, opaque, so it never runs under a title. The **ornament** is four slices of one beet, each turned further edge on.

## Motion & Micro-interaction

A section fades in and rises 10 px in 360 ms, once, easing out; `--motion-ambient` is `none`.

The menu is the one springy thing. At rest it is a dark pill 60 px high at the foot of the screen, where a thumb already is. Choose it and a pale card grows up out of it in 520 ms, goes about 16 px past its height and settles, while the links follow it up and the page dims behind. The pill stays where it was, now saying Close, so the thumb that opened the menu closes it without moving. Closing takes 300 ms, straight down, with no bounce. With reduced motion the card is there at once, and print leaves the menu out.

Pointing at a place in the menu turns its slice a sixth of a turn, as if rolled along the board. Everything else uses the motion tokens, which ease out and stop: 160 ms for a state change, 360 ms for something arriving, 300 ms for it leaving. The 520 ms and the spring are in the menu's own stylesheet and belong to it alone.

## Voice & Content Strategy

Cut Beet writes like the member on the desk tonight. `VOICE.md` holds the detail:

- **Tone:** neighbourly, quick and exact, because whoever is reading is also an owner.
- **Food:** name the kind and the grower: Chioggia beets, Long Row Farm.
- **Prices:** members' price first, then everyone's: $2.50 a lb, $2.95 for guests.
- **Headlines:** sentence case, the thing itself first.
- **Asking:** say what, when and how long: Two shifts open Thursday, 4 to 6:45 pm.
- **Dates:** Thursday, October 15; weights as 2.1 lb.

## Components

- **Menu:** the pill at the foot of the screen and the card that grows out of it, with up to five places: food with its slice, and plain lines for the rest. It needs no script to open or close. Its markup, styles and script are beside this file: `@components/navigation/menu.html`
- **This week's box:** what is in the box, a slice beside each line, the farm it came from, and when to pick it up: `@components/this-week/this-week.html`
- **Season ring:** what is in season month by month, a ring to each crop, with the same facts in words beside it: `@components/season-ring/season-ring.html`
- **Shelf label:** one thing, its two prices and who grew it: `@components/shelf-label/shelf-label.html`
- **Receipt:** a narrow strip, figures aligned, the shift discount on a line of its own: `@components/receipt/receipt.html`
- **Buttons:** magenta `button-primary` with white type and leaf-green `button-secondary` with white type; label-lg, fully round, 52 px high. One primary action a page.
- **Menu pill:** the pill colour with pale type by day, the reverse by night; nothing else uses it.
- **Link:** magenta, underlined; orchid by night.
- **Card:** the raised celery with `--shadow-1`, md corners and no border.
- **Callout:** surface-variant with md corners, for a note such as "Bring last week's crate back".
- **Table:** `table-header` in label-md on surface-variant; rows ruled 1.5 px in the outline colour; prices right-aligned.
- **Divider:** a 1.5 px rule, or the four slices between two parts of a page.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** label-sm in magenta on surface-variant, for a status such as New this week.
- **Status done:** label-md in leaf green beside Ready to pick up.
- **Highlight:** title-md in squash, for Two shifts open.
- **Icon:** neutral, line-drawn at text size; a slice is never used as an icon for an action.
- **Error text:** the error colour, saying what is wrong and what to do.
- **Code:** the text face on surface-variant; a co-op's documents rarely need it.

## Do's and Don'ts

- Do show food by its slice, flat, from `assets/`, and draw a new one the same way when the co-op sells something else.
- Do put the action at the foot of a phone screen, where the thumb is.
- Do give both prices, members' first.
- Do let the cut beet run off the edge of a cover; it is bigger than the page.
- Don't set words on the rings; keep them on the plain band or on a card.
- Don't ask the display face for bold or italic; it has neither.
- Don't make anything but the menu bounce.
- Don't use photographs of baskets, hands holding soil, or a leaf as a logo.
- Don't write "farm-fresh", "goodness", "nourish" or "guilt-free".

## Decisions

- The calling card is a beet cut across because it is the one produce drawing that is already a graphic: red and white rings, recognised at the size of a card, and nobody else's mark (Purpose, D-05, D-09).
- Every vegetable is its cross-section, so the pictures make one family with a rule anybody can follow, in place of a set of icons; a place in the menu that is not food has no slice (D-47).
- The menu is at the foot because a co-op's members use it on a phone with one hand full; the pill stays still and the card moves, so opening and closing are one tap in one place, on a target 60 px high (D-69).
- Waives D-91: the menu's card goes past its height once and settles. The movement says the card belongs to the pill, like something springing up from under the thumb; it happens only when a person asks for it, once, and reduced motion removes it.
- The menu opens by the browser's own popover and needs no script, so it works in a preview and on a page whose scripts are off (D-66).
- The band is beet pink `#c62f63`, bluer and deeper than a sale sign's red, with white at 5.3:1 (D-17).
- The ground `#eaefe2` is celery at a chroma of 0.019, the green a beet sits best on, and not the cream most food brands use (D-13).
- Stem magenta `#9e3378` is the one accent in documents, taken a step bluer than the band so a link is never mistaken for an error, which is tomato red (D-14).
- By night the page is the beet's own skin, nearly black, and links turn orchid; the pill turns pale so it still stands off the page (D-17).
- Sansita over Familjen Grotesk: the first is the heavy, sliced letter a market sign painter would reach for, the second is narrow, plain and has figures of one width (D-20, D-28, D-29).
- The scale ratio is 1.2: one heavy display weight already makes a level, and a phone has no room for bigger steps (D-24).
- Corners are round because the subject is, with smaller corners nested inside larger ones (D-38).
- `--shadow-3` belongs to the menu alone: it is the only thing that floats (D-41).
- `--initial-letter` is `normal`; a receipt has no drop cap. `--motion-enter` is a 360 ms rise with no bounce, once (D-42, D-43).
- The season ring says in words, beside it, everything it draws, because colour and angle alone would leave some readers out (D-71).
- The rings on the desk are a quarter as strong as the paper they are drawn in, because text can stand on the desk; the band deepens by one step toward its foot and holds no picture but the beet (D-51).
- The poster's cover shows the menu at rest, a pill on the beet, and the card's growth in three stills after it: a card drawn open over a pill that says Menu would be a state the menu never has (D-44).
- The co-op, its farms and its prices are invented (D-56).
- Rejected: a seed-packet look, engraved vegetables and small capitals on cream. Pretty, and it belongs to a garden shop from a hundred years ago instead of an app used this afternoon.
- Rejected: hand-cut paper shapes in six bright colours. Friendly, but every food start-up has them and nothing in them says whose food it is.
