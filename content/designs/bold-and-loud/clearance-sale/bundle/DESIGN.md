---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Clearance Sale
description: A discount warehouse flyer. A canary-yellow page, a hot-red sunburst on every cover, fat signwriter lettering and red price tags. For sale flyers, price lists, quotes and the invoice that follows a bargain.
colors:
  primary: "#b5121b"
  on-primary: "#ffdc3c"
  secondary: "#1b1810"
  on-secondary: "#ffdc3c"
  tertiary: "#0f3087"
  neutral: "#6b5a1e"
  surface: "#ffdc3c"
  on-surface: "#1b1810"
  surface-variant: "#fff1a8"
  on-surface-variant: "#4a3d12"
  outline: "#8f7716"
  error: "#8a1538"
  band: "#f41752"
  on-band: "#0d0b07"
  dark:
    primary: "#f2cf45"
    on-primary: "#17140b"
    secondary: "#d81e26"
    on-secondary: "#ffffff"
    tertiary: "#8fb0ff"
    neutral: "#9c8f62"
    surface: "#17140b"
    on-surface: "#f6efd3"
    surface-variant: "#262011"
    on-surface-variant: "#d8cc9e"
    outline: "#6e6233"
    error: "#ff8fa6"
    band: "#7a0b22"
    on-band: "#ffdc3c"
typography:
  display-lg:
    fontFamily: Bikeshed Clearance Sale Display, Verdana, sans-serif
    fontSize: 49px
    fontWeight: 400
    lineHeight: 1.06
    letterSpacing: -0.01em
  display-md:
    fontFamily: Bikeshed Clearance Sale Headline, Verdana, sans-serif
    fontSize: 39px
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: -0.01em
  display-sm:
    fontFamily: Bikeshed Clearance Sale Headline, Verdana, sans-serif
    fontSize: 31px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Clearance Sale Headline, Verdana, sans-serif
    fontSize: 25px
    fontWeight: 400
    lineHeight: 1.15
    letterSpacing: 0em
  headline-md:
    fontFamily: Bikeshed Clearance Sale Headline, Verdana, sans-serif
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: 0em
  headline-sm:
    fontFamily: Bikeshed Clearance Sale Headline, Verdana, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Clearance Sale Text, Tahoma, sans-serif
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Clearance Sale Text, Tahoma, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Clearance Sale Text, Tahoma, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Clearance Sale Text, Tahoma, sans-serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Clearance Sale Text, Tahoma, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Clearance Sale Text, Tahoma, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Clearance Sale Text, Tahoma, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.04em
  label-md:
    fontFamily: Bikeshed Clearance Sale Text, Tahoma, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.05em
  label-sm:
    fontFamily: Bikeshed Clearance Sale Text, Tahoma, sans-serif
    fontSize: 12px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.06em
rounded:
  sm: 2px
  md: 4px
  lg: 8px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 20px
  xl: 32px
motion:
  state-change:
    duration: 100ms
    timingFunction: ease-out
  surface-enter:
    duration: 260ms
    timingFunction: cubic-bezier(0.2, 0.9, 0.3, 1)
  surface-exit:
    duration: 160ms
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
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 20px
  callout:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.sm}"
    padding: 12px
  table-header:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-md}"
    padding: 8px
  divider:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-sm}"
  caption:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.body-sm}"
  price-tag:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.headline-md}"
    rounded: "{rounded.sm}"
    padding: 8px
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
    typography: "{typography.body-sm}"
    rounded: "{rounded.sm}"
    padding: 4px
---

## Overview

**Purpose.** For the people a discount warehouse wants through its doors this weekend, reading a sale flyer on a phone in the car park, a price list taped to the counter or the quote and invoice that follow a bargain. In the first second they should feel the shove of a shop window plastered with sale posters; in the next, that every price is plain and every total adds up.

**Temperament.** Density 3, tempo 3, motion 1. A page holds as many lines and prices as a flyer can carry; the eye is pushed hard, from capitals as fat as a signwriter paints them down to small, steady text; and the only motion is a price tag stuck on once.

**Stance.** Immersed: the ground itself is colour, a canary-yellow page with red price tags and black type on it, as a flyer is printed on yellow stock.

**Calling card.** The sunburst of a sale sign: hot-red rays fanning from a cover's top corner behind black signwriter capitals, carried by `--gradient-brand` on every cover, title slide and masthead, and by `--gradient-surface` in two yellows behind every sheet and slide, so an invoice and a deck sit on the same rays.

Clearance Sale is the flyer pushed under every door in the street the week before the warehouse clears its back room. It shouts on purpose: a yellow page, a hot-red sunburst, red tags and fat lettering. Under the shouting it is strict, because a bargain nobody can read is no bargain. Every price sits in a column, every total is checked, and the small print is the same size as the rest of the small print.

Use it for what a discount shop, a market trader or a warehouse sends out: a sale flyer, a price list, a "last few" notice, a quote for fitting, the invoice after it, a stock-clearance deck for the team. It is the wrong design for a contract, a long report or anything read for an hour; Plain or Classic suit those.

Three faces, each with one job. Bikeshed Clearance Sale Display, a renamed subset of Bungee, sets the largest display size alone, a cover's title and a flyer's one headline: a fat, square-shouldered face drawn after the letters painted on shop signs, in capitals whatever is typed. Bikeshed Clearance Sale Headline, a renamed subset of Lilita One, sets every other display and headline size: fat and round like a sign-writer's brush, with a lower case, so a slide's heading reads as a sentence and a figure stays fat. Bikeshed Clearance Sale Text, a renamed subset of Bai Jamjuree, sets everything read: a squarish sans with open counters, regular and bold with their italics, so a price list stays legible at 14 px.

The sample logo is a swing tag: a red price tag with its punched hole and a loop of black string. It has no letters, so it never contradicts the name a document carries; a shop replaces it with its own.

## Colors

Two inks on canary stock, as a jobbing printer runs a sale flyer: red for prices and black for everything else, with a blue kept for the odd tag.

- **Primary, price-tag red `#b5121b`:** links, prices that matter, the main action, the tag in the mark. By night it hands its job to the yellow `#f2cf45`, because a deep red does not read as a link on a dark ground.
- **On-primary, canary `#ffdc3c`:** the price printed on a red tag. By night, the warehouse dark `#17140b` on yellow.
- **Secondary, press black `#1b1810`:** the second action, table headers, badges and chart bars, printed in the flyer's second ink. By night a lit red `#d81e26` with white on it.
- **Tertiary, bargain blue `#0f3087`:** "in stock", "new line" and a chart's third series. Sparingly. By night `#8fb0ff`.
- **Neutral `#6b5a1e`:** icons, list markers and chart axes, an olive that reads on yellow.
- **Surface `#ffdc3c` and on-surface `#1b1810`:** the canary page and an ink tinted warm. By night a warehouse with the lights off, `#17140b`, and a warm white `#f6efd3`.
- **Surface-variant `#fff1a8` and on-surface-variant `#4a3d12`:** a pale tag panel, a callout, a quote; captions, dates and terms in a deep olive. By night `#262011` and `#d8cc9e`.
- **Outline `#8f7716`:** rules between rows and the edge of an input, dark enough to read on yellow. By night `#6e6233`.
- **Error `#8a1538`:** an out-of-stock line or a missing detail, in a crimson apart from the price red, always with the word. By night `#ff8fa6`.
- **Band `#f41752` and on-band `#0d0b07`:** a sale sign's hot red, which covers, title slides and the design's own page open on, with black capitals. By night a deep red `#7a0b22` with yellow capitals, so a cover is never a bright slab in a dark room.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 13.13:1 | 15.95:1 |
| on-surface-variant on surface | 7.91:1 | 11.43:1 |
| primary on surface (links) | 5.07:1 | 12.08:1 |
| primary on surface-variant | 6.00:1 | 10.63:1 |
| on-primary on primary | 5.07:1 | 12.08:1 |
| on-secondary on secondary | 13.13:1 | 5.08:1 |
| on-band on band | 4.77:1 | 8.19:1 |
| error on surface | 6.93:1 | 8.53:1 |

The hot-red sunburst runs between `#f41752` and a lighter `#f72f64`, and the black on it keeps at least 4.77:1 on the darker ray; by night it runs between `#7a0b22` and `#86102a`, and the yellow keeps at least 7.33:1. The yellow rays behind a sheet run between `#ffdc3c` and `#ffd42a`, and nothing is read on them but a sheet's edge.

**Charts** take press black, price-tag red and bargain blue, then the olive neutral and a hatched red for a fifth series. Black, blue and red step apart in lightness as well as hue (OKLCH 0.21, 0.35 and 0.49), so a colour-blind reader and a greyscale copy still tell them apart; label each bar with its figure all the same. Quantities use a ramp of red from the pale tag yellow.

## Typography

Scale ratio 1.25, a major third, from a 16 px body: 13, 16, 20, 25, 31, 39 and 49 px. Big steps keep the tempo high, as a flyer jumps from "SALE" to the price to the small print. The top size stops at 49 px because Bungee is wide: a ten-letter word in its capitals still fits across a phone, and at that weight 49 px shouts as loud as 64 px would in another face.

- **Display large, 49 px:** Bungee at its one weight, leading 1.06, tracked in by 0.01 em, for a cover's title and a flyer's one headline only. Bungee draws capitals whatever is typed, so no text is transformed and German or Turkish keeps its letters; it never sets a sentence.
- **Display, 39 and 31 px, and headline, 25, 20 and 16 px:** Lilita One at its one weight, leading 1.08 to 1.3, tracked in by 0.01 em at display sizes. A slide's heading, a section head, a statement and every lone figure, in mixed case as typed, so a sentence reads as a sentence.
- **Title, 20, 16 and 13 px:** Bai Jamjuree at 700, for a product's name, a card's heading or a line item.
- **Body, 19, 16 and 14 px at 400:** 16 px at 1.5 is the reading size, untracked; 19 px for the lede under a headline; 14 px for terms, footnotes and dense price lists.
- **Label, 14, 13 and 12 px at 700, tracked 0.04 to 0.06 em:** table headers, buttons, field names and badges.

Figures: Bungee's and Lilita One's figures are lining and proportional, so a lone price ("$1,186.00") sits fat and tight, with no gap after a 1 and a 0 that never reads as an O; a figure on a slide wins by Lilita's weight and the price red. Bai Jamjuree's figures are proportional only: a price column is set right-aligned with every amount to two decimals, so the cents and the decimal point line up even where the dollars do not. Four styles in all: Bungee and Lilita One at 400, Bai Jamjuree at 400 and 700. In print, body is 10.5 pt and the smallest label 8 pt.

## Layout

A twelve-column grid with 20 px (lg) gutters and margins of at least lg on screen. Spacing is tight, as a flyer is: xs 4 px, sm 8 px, md 12 px, lg 20 px, xl 32 px. A flyer or a price list opens on the hot-red sunburst with the headline and the dates, then lg before the list; items in a list have sm between them, a price and its label share one line.

Body text keeps to about 66 characters a line even beside a full-width price block, and a price list runs in two columns on a wide screen and one on a phone. A page-like document sits on the yellow sunburst as a pale sheet on screen and prints as a Letter sheet with margins of at least 0.6 in, the yellow left off the paper: the sheet itself is pale tag stock, with colour in the band, the rules and the prices. On a phone at 320 px, margins fall to md, columns stack and the display sizes step down a level.

## Elevation & Depth

Flat, as print is. Nothing on a flyer floats, so there are no soft shadows: `--shadow-1` is none, and `--shadow-2` is a 2 px ring of press black, the box a printer draws round a coupon or a price panel, which is the card's only edge. `--shadow-3` is a heavier 3 px ring for the one panel that has to stand out, such as a "today only" box. By night the rings become the outline colour and raised panels are lifted by lightness, with no drop shadow on the dark. Print keeps the ring as a rule.

There is no glow.

## Shapes

Nearly square: sm 2 px for badges, code and tags, md 4 px for buttons, inputs and callouts, lg 8 px for cards and slides, and a pill only for an avatar. Rules are heavy: `--rule-weight` is 2 px, solid, in the outline colour between rows and in press black under a title and above a total.

The **sunburst** is the calling card: on the band, two hot reds in alternating rays of 6° from its top corner, one hue's own range, the backdrop every sale sign is printed on; behind a sheet or a slide, the same rays in two yellows, so the page around an invoice is the flyer itself. The **pattern** is one whole starburst in black outline, a smaller one inside it, kept to the top right of a 1600 by 1000 tile, where a cover's corner is: on the design's page, a phone, a title slide and a post it sits whole in the corner, and no word ever sits on it. By night it is drawn again in yellow for the deep red band. There is no ornament: a cover carries the band, the pattern and the logo, and a section is opened by its heading and a black rule.

## Motion & Micro-interaction

Motion is a price tag stuck on. A section, a card or a slide arrives with `--motion-enter`: from a touch larger and transparent to its place in 280 ms, slowing hard at the end, as a sticker is pressed flat. Then nothing moves; there is no ambient motion (`--motion-ambient: none`).

Interface feedback is quick: 100 ms for a state change, 260 ms for something opening, 160 ms for something closing. All of it is screen only: print is still, and a reader who asks for reduced motion sees nothing move.

## Voice & Content Strategy

Clearance Sale writes like the owner of a warehouse who has bought too much stock and is cheerful about it: loud in the headline, exact in the price, honest in the small print. `VOICE.md` has the detail:

- **Tone:** cheerful and blunt. The jokes are in the names and the headlines, never in a price or a date.
- **Prices:** every one with its currency and two decimals, the old price struck through beside the new only when it was really charged.
- **Dates:** the last day of a sale named outright: "until Sunday, March 15".
- **Headlines:** short, sentence case as typed, set in capitals by the face; a pun is allowed, an exclamation mark once a page.
- **Small print:** the same size as all other small print, never hidden.

## Components

- **Buttons:** red `button-primary` with a yellow label and black `button-secondary`, label-lg, md corners, 44 px high. One red button a section.
- **Link:** red in the body size, underlined. Yellow by night.
- **Card:** the pale tag panel with md corners and `--shadow-2`'s black ring as its only edge: a coupon, an offer or a product.
- **Callout:** surface-variant with sm corners, for "while stocks last", delivery terms or what a fitting includes.
- **Table:** `table-header` in yellow capitals on press black, outline rules between rows, prices right-aligned to two decimals.
- **Price tag:** a price in the headline face, yellow on red with sm corners, for the one figure on a page that sells.
- **Divider:** a 2 px black rule between a document's main parts.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** label-sm in yellow on black, sm corners: "Last 3", "Remnant", "Ex-display".
- **Status done:** label-md in bargain blue, beside "In stock" or "Paid".
- **Highlight:** label-md in red, for "Save $96.00".
- **Icon:** neutral olive, chunky line icons.
- **Error text:** crimson with what is out of stock or missing and what to do.
- **Code:** the text face on the pale panel; a flyer has no code.

## Do's and Don'ts

- Do keep every price exact, with its currency and two decimals, and every total checked.
- Do give a page one red price and one red button; let everything else be black on yellow.
- Do name the last day of a sale outright, and keep the terms in the same small print as the rest.
- Do strike through an old price only when it was really charged.
- Do replace the sample tag with the shop's own mark before a flyer goes out.
- Don't put body text on the band or the sunburst; a headline, a date and a button at most.
- Don't add a burst under a price, a glow, a drop shadow or a gradient across hues.
- Don't use red for anything but prices, links and the one action; it stops pointing at the bargain.
- Don't let the jokes touch a figure, a date or a term.
- Don't animate anything that is not arriving, and never loop.

## Decisions

- Ground: canary yellow `#ffdc3c`, because the Purpose is a flyer and flyers are printed on yellow stock; the Stance is immersed, so the ground is the colour, and the ink is a warm near-black at OKLCH 0.21 so the page shouts without glaring.
- Paper: `--surface-raised` is a pale tag stock `#fffbe3`, so a sheet prints on a light ground with colour in its rules, band and prices (D-18), while on screen it sits on the yellow sunburst.
- Type pair: Bungee for the largest display and Bai Jamjuree for text, because the Purpose is signage read from a car park, and Bungee is drawn after painted shop letters; Bai Jamjuree's square, open forms keep a price list legible at 14 px where a condensed face would close up.
- Lilita One for every other display and headline size, because Bungee has no lower case and a slide's heading or a statement is a sentence: set in capitals throughout, a deck becomes a wall of shouting nobody reads. Lilita is as fat and as cheerful, with a lower case and lining figures, so a figure on a slide stays the focal point by weight (D-20: three families, each with one job).
- Accent: price-tag red, the one colour with jobs (prices, links, the main action, a chart's first series and the tag), because the Temperament is loud and only a single red can stay loud without becoming noise; it is deeper than the band, as ink on a tag is deeper than a fluorescent sign. By night the link colour is the yellow, because a deep red has too little contrast to be a link on a dark ground.
- Second ink: press black `#1b1810` for table heads, badges and the second action, because a sale flyer is a two-ink job and black is the second ink.
- Third: bargain blue `#0f3087`, held to "in stock" and a chart's third series, chosen far in lightness and hue from the red and the black so three bars side by side stay apart.
- Calling card: the sale sign's sunburst, because rays fanning from a corner behind a price are the one thing anyone remembers of a sale flyer, and the two properties that carry it reach every surface a reader sees: `--gradient-brand` every cover, title slide and masthead, and `--gradient-surface` the page behind every invoice, quote and slide.
- `--gradient-brand`: a sunburst of two hot reds, `#f41752` and `#f72f64`, a sale sign's colour, kept within one hue (D-15) and close in lightness so the black words over it keep 4.77:1 on every ray; by night two deep reds with yellow words, so a cover stays deep in a dark room (D-17).
- `--gradient-accent`: the same sunburst in two yellows, for a post or a second cover, so a "last day" notice is black on yellow, as the flyer is; by night in two blacks with yellow words.
- `--gradient-surface`: the sunburst in two yellows, close enough in lightness that a sheet's edge never vibrates, behind every sheet and slide; by night in two warehouse blacks. Templates print no backdrop, so paper never carries it.
- `--pattern`: one whole starburst in black outline, with a smaller one inside it, in the top right of a 1600 by 1000 tile (x from 1456, y to 104, so it ends before a cover's figure card), because covers, title slides and posts show a pattern in their corner and no word sits there (D-51), and a single whole burst survives a phone's crop where several cut off read as zigzags; by night in yellow, in a file of its own.
- `--ornament: none`: the card is the band, and a cover or a section heading needs no second mark under its words.
- `--shadow-1` to `--shadow-3`: none, a 2 px black ring and a 3 px black ring, because print has no soft shadows and a printer boxes an offer with a rule; one edge to a card, and by night the outline colour and lift by lightness (D-41, D-17).
- `--surface-raised` by night is the surface-variant, so a raised panel is lifted by lightness in the dark.
- `--glow: none`: a glow is a screen effect, and a flyer is print.
- `--rule-weight: 2px` and `--rule-style: solid`: flyer rules are heavy, so a row and a total read from arm's length.
- `--display-case: none`: Bungee draws capitals itself, so no text is transformed and every language keeps its letters (D-65).
- `--logo`, `--logo-on-primary` and `--logo-dark`: the swing tag in red and black on yellow, in yellow with a black edge and string on the hot-red band, in yellow alone on the deep red band by night, and in yellow and warm white on the dark ground.
- The swing tag at 16 and 24 px: it comes close to the stock price-tag icon, and a mark should not read as an app icon at those sizes. It is kept, because the swing tag is the shop's own object, tied by its string to every item on a clearance rail, and it is the one thing a reader of a sale flyer expects to see; from 48 px its string and punched eyelet make it this shop's tag rather than an icon.
- `--motion-enter`: one 280 ms press into place, because motion 1 allows one arrival; `--motion-ambient: none`, because nothing on a price list should keep moving (D-43).
- Scale ratio 1.25 from a 16 px body, because tempo 3 asks for big jumps and density 3 for a body no larger than it needs to be; the top size is 49 px, so a ten-letter word in Bungee's wide capitals fits across a phone.
- Waives D-28: Bai Jamjuree has no tabular figures, so price columns align on their right edge and decimal point, every amount to two decimals, rather than digit by digit; its square, open figures are what keep a price legible from the aisle, which the Purpose ranks above a ledger's alignment.
- Rejected: a white page with a single red "SALE" stamp and a grotesque on a strict grid, because it reads as any shop's receipt and loses the yellow that makes a flyer a flyer.
- Rejected: a black page with neon yellow type and glowing tags, like a late-night shop sign, because it fails on paper, glares in daylight on a phone, and a glow is the one thing a printed flyer never has.
