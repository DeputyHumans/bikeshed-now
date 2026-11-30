---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Neo Brutal
description: A studio wall of cut card. Thick black edges, every card pinned over a sheet of hot-pink card that never blurs, flat acid-lime covers, and not one rounded corner. For pitches, campaign plans, one-pagers and invoices from a studio that wants to be remembered.
colors:
  primary: "#8c0066"
  on-primary: "#ffffff"
  secondary: "#1a1b16"
  on-secondary: "#f6f5ee"
  tertiary: "#23238f"
  neutral: "#77786d"
  surface: "#f6f5ee"
  on-surface: "#1a1b16"
  surface-variant: "#ecebe1"
  on-surface-variant: "#4c4d44"
  outline: "#26271f"
  error: "#b3261e"
  band: "#c4f03b"
  on-band: "#1a1b16"
  dark:
    primary: "#ff6fb0"
    on-primary: "#1b1c18"
    secondary: "#efefe6"
    on-secondary: "#1b1c18"
    tertiary: "#6b6bf0"
    neutral: "#8a8b80"
    surface: "#1b1c18"
    on-surface: "#efefe6"
    surface-variant: "#26271f"
    on-surface-variant: "#b9baae"
    outline: "#e9e9df"
    error: "#ff8a80"
    band: "#5a1040"
    on-band: "#efefe6"
typography:
  display-lg:
    fontFamily: Bikeshed Neo Brutal Display, Arial, sans-serif
    fontSize: 54px
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: -0.02em
  display-md:
    fontFamily: Bikeshed Neo Brutal Display, Arial, sans-serif
    fontSize: 40px
    fontWeight: 400
    lineHeight: 1.06
    letterSpacing: -0.02em
  display-sm:
    fontFamily: Bikeshed Neo Brutal Display, Arial, sans-serif
    fontSize: 30px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.015em
  headline-lg:
    fontFamily: Bikeshed Neo Brutal Display, Arial, sans-serif
    fontSize: 30px
    fontWeight: 400
    lineHeight: 1.15
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Bikeshed Neo Brutal Display, Arial, sans-serif
    fontSize: 23px
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: -0.005em
  headline-sm:
    fontFamily: Bikeshed Neo Brutal Text, Arial, sans-serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Neo Brutal Text, Arial, sans-serif
    fontSize: 23px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Neo Brutal Text, Arial, sans-serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Neo Brutal Text, Arial, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.02em
  body-lg:
    fontFamily: Bikeshed Neo Brutal Text, Arial, sans-serif
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Neo Brutal Text, Arial, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Neo Brutal Text, Arial, sans-serif
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Neo Brutal Text, Arial, sans-serif
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: 0.04em
  label-md:
    fontFamily: Bikeshed Neo Brutal Text, Arial, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: 0.05em
  label-sm:
    fontFamily: Bikeshed Neo Brutal Text, Arial, sans-serif
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: 0.06em
rounded:
  sm: 0px
  md: 0px
  lg: 0px
  full: 0px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 32px
  xl: 56px
motion:
  state-change:
    duration: 80ms
    timingFunction: cubic-bezier(0.3, 0, 0.2, 1)
  surface-enter:
    duration: 260ms
    timingFunction: cubic-bezier(0.3, 1.5, 0.6, 1)
  surface-exit:
    duration: 120ms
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
  block:
    backgroundColor: "{colors.band}"
    textColor: "{colors.on-band}"
    typography: "{typography.headline-lg}"
    padding: 32px
  callout:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 16px
  table-header:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-md}"
    padding: 8px
  divider:
    backgroundColor: "{colors.outline}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-sm}"
  caption:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.body-sm}"
  badge:
    backgroundColor: "{colors.band}"
    textColor: "{colors.on-band}"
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
    typography: "{typography.label-md}"
    rounded: "{rounded.sm}"
    padding: 4px
---

## Overview

**Purpose.** For the clients, landlords and festival bookers who open a small studio's pitch, campaign plan or invoice between thirty other emails. In the first second they should feel a jolt of fun and certainty: this studio makes things people notice, and it knows exactly what it is charging for.

**Temperament.** Density 2, tempo 3, motion 1. A page holds a plan and a price without crowding; the eye is moved fast, by heavy black display type, flat colour blocks and hard edges; the only motion is a card dropping once into place.

**Stance.** Bold: colour carries whole sections as flat blocks of acid lime and hot pink, each held in a thick black frame.

**Calling card.** A six-pixel hard offset in a second card stock, carried by `--shadow-2`: every card, panel and sheet is pinned over a sheet of hot-pink card, 6 px down and 6 px right, with no blur at all, and both sheets are edged in 3 px of black marker, the card's ring being its only edge.

Neo Brutal is a page built like a cut-paper collage on a studio wall: flat sheets of fluorescent card, black marker round every edge, and each piece pinned slightly proud of the one under it. Nothing is rounded, nothing is soft, nothing pretends to be lit from anywhere. The offset is not a shadow at all but the next sheet down, which is why it is pink: it says "this is a thing you could pick up". And on every cover, post and phone screen a square-cut scrap of the same pink card is taped into the top-right corner, the way a studio wall collects them.

Use it for documents that should feel made rather than generated: a pitch, a campaign plan, a one-pager, a price list, an invoice from a design or events studio. It is the wrong choice for a board report, a legal letter or anything read for an hour; Plain and Classic suit those.

Two faces carry it. Bikeshed Neo Brutal Display, a renamed subset of Archivo Black, sets every display size and headline in one heavy weight, mixed case, tight. Bikeshed Neo Brutal Text, a renamed subset of Rubik, sets everything read, at 400, 600 and 700 with its italic; its slightly rounded corners keep long text friendly beside so much black.

The sample logo is a bang cut from acid-lime card, pinned over its own sheet of hot pink, both edged in black marker: a loud noise without a word in it. It has no letters, so it never fights the name a document carries; a studio replaces it with its own.

## Colors

Two fluorescent card stocks, black marker and off-white paper.

- **Primary, magenta ink `#8c0066`:** links, the main action and the headline figure. The hot pink pressed dark enough to read as ink on the page, 8.3:1. By night it lifts back to the hot pink `#ff6fb0`.
- **On-primary, white:** text on a magenta button, 9.1:1. By night the ink `#1b1c18`.
- **Secondary, black `#1a1b16`:** the second button, table headers, the edge of everything. By night the light ink `#efefe6`, which takes over the edges too.
- **Tertiary, ultramarine `#23238f`:** a done status and the third series of a chart. By night `#6b6bf0`.
- **Neutral `#77786d`:** list markers and chart axes.
- **Surface `#f6f5ee` and on-surface `#1a1b16`:** an off-white with the faintest lean toward lime, and a black with the same lean. By night the black becomes the page `#1b1c18` and the off-white the ink `#efefe6`.
- **Surface-variant `#ecebe1` and on-surface-variant `#4c4d44`:** a callout, code, the backdrop behind a sheet; captions and notes. By night `#26271f` and `#b9baae`.
- **Outline `#26271f`:** rules and input edges, nearly black, because every edge here is drawn. By night the light ink `#e9e9df`.
- **Error `#b3261e`:** errors, always with the word, never in pink. By night `#ff8a80`.
- **Band `#c4f03b` and on-band `#1a1b16`:** the acid-lime block a cover, a masthead or a title slide is drawn on, in a 3 px black frame. By night the cover is a second card, deep magenta `#5a1040`, with the light ink on it at 11.5:1 and its 3 px frame drawn in the acid lime, so it stays a framed sheet of card and is never a light slab on a dim screen.

The pink card stock itself, `#ff5fa2`, is the sheet under every card and the ground of `--gradient-accent`, where black type sits on it at 6.1:1; by night it is `#ff6fb0` under a card and on the scrap, and a post takes the night cover's deep magenta in its lime frame.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 15.8:1 | 14.8:1 |
| on-surface-variant on surface | 7.8:1 | 8.7:1 |
| primary on surface (links) | 8.3:1 | 6.7:1 |
| on-primary on primary | 9.1:1 | 6.7:1 |
| on-band on band | 13.1:1 | 11.5:1 |
| on-secondary on secondary | 15.8:1 | 14.8:1 |
| error on surface | 6.0:1 | 7.5:1 |

**Charts** take magenta, ultramarine and black, a step apart in lightness as well as hue, so a greyscale printer keeps them apart; each is at least 7:1 on the page, and a bar may take a 2 px black edge. A quantity is a ramp of magenta from the surface-variant to the primary.

## Typography

Scale ratio 1.333, from a 17 px body: 13, 17, 23, 30, 40 and 54 px. A perfect fourth gives tempo 3 its jumps: each display size is clearly a step above the last, and the largest is three times the body.

- **Display, 54, 40 and 30 px:** Archivo Black at its only weight, mixed case, leading 1.05 to 1.1, tracked in by 0.015 to 0.02 em. A cover, a campaign's one line, a figure. Its figures have a foot under the 1, so a lone 1 never leaves a gap and a 0 is narrower than an O.
- **Headline, 30 and 23 px in Archivo Black, then 17 px in Rubik at 700:** a slide's or section's heading, a short line where it can be.
- **Title, 23, 17 and 13 px in Rubik at 700:** a card's heading, a deliverable's name, a column head.
- **Body, 20, 17 and 15 px in Rubik at 400:** 17 px at 1.55 for reading, untracked; 20 px for a lede or a slide's body; 15 px for captions and notes.
- **Label, 15, 13 and 12 px in Rubik at 600:** tracked 0.04 to 0.06 em, for buttons, badges and table headers, typed in the case the words take.

Rubik's figures are tabular on request, so a price list lines up under its column. In print, body is 11.25 pt and the smallest label 8 pt.

## Layout

A 12-column grid, 1120 px wide with 32 px gutters, so every hard shadow has room to land; prose keeps to about 66 characters. Blocks span whole columns and sit square to the grid; nothing is tilted. A slide is 16:9 and holds one idea and at most two cards side by side.

Spacing is xs 4 px, sm 8 px, md 16 px, lg 32 px and xl 56 px. A card's padding is lg; the gap between cards is lg, never less, or two shadows collide. A section opens with xl above its heading.

On a phone at 320 px blocks run full width, display sizes step down one level and shadows keep their 6 px. On paper a one-pager or an invoice is a Letter sheet with 0.6 in margins; the frames and rules print, the hard shadows do not, and the lime band prints only on a cover.

## Elevation & Depth

Depth is pinned, not lit. Every raised thing has a black ring and, under it, a sheet of hot-pink card with its own black edge, always down and to the right: `--shadow-1` is a 2 px ring over a sheet 5 px out, for a slide, a badge or a summary box; `--shadow-2` a 3 px ring over a sheet 6 px out, for a card or an invoice; `--shadow-3` the same 10 px out, for the one thing that must lift. None of them blurs. The ring is the card's only edge, so a card never also takes a border.

By night the rings and the pink sheet's edge turn to the light ink, the pink lifts to `#ff6fb0`, and the card is lifted by lightness, `#2a2b23` on a `#1b1c18` page; there is still no blur and no glow. Print drops the sheets and keeps the edges as rules.

## Shapes

Square. Every radius is 0, full included, so even a badge is a rectangle. Rules are 2 px solid (`--rule-weight`), in the near-black outline.

The **pattern** is a pinned scrap: a piece of hot-pink card about 130 by 65 px, cut square, edged in black marker and held by a strip of tape, drawn in the top-right corner of a 1600 by 1000 px tile and nowhere else. On a cover it sits above the card, clear of the headline; on a phone it sits beside the logo. By night its edge turns to the light ink. There is no ornament: a title needs nothing under it when every card already sits on its pink sheet.

## Motion & Micro-interaction

A card arrives with `--motion-enter`: from 8 px up and left and transparent, it drops into place in 260 ms on an ease that overshoots once, the way a sticker is slapped down. Then everything is still (`--motion-ambient: none`).

Interface feedback is quick: 80 ms for a state change, 260 ms for something opening, 120 ms for something closing. A pressed button can lose its sheet, as if pushed flat. Print is still, and a reader who asks for reduced motion sees no entrance at all.

## Voice & Content Strategy

Neo Brutal talks like a studio that is good at its job and enjoys it. `VOICE.md` has the detail:

- **Tone:** cheeky in the names, straight in the facts. Short sentences. A joke in a heading at most once a page.
- **Headlines:** under eight words, with a verb.
- **Prices:** every line item with its number and unit, totals that add up, no "from".
- **Dates:** March 2, 2027; a weekday for a deadline.
- **Case:** sentence case everywhere; no capitals typed for shouting, because the type is already shouting.

## Components

- **Buttons:** magenta `button-primary` with white type and black `button-secondary`, label-lg, square, 48 px high, each on the small pink sheet of `--shadow-1`; pressed, the sheet goes.
- **Link:** magenta, body size, underlined with a 2 px line.
- **Card:** white on `--surface-raised`, the `--shadow-2` ring over its pink sheet, square, lg padding.
- **Block:** the acid-lime band, headline-lg in black, framed, for a cover or a section opener; `--gradient-accent` is its pink twin.
- **Callout:** surface-variant, square, for a note beside a plan.
- **Table:** `table-header` in label-md on black, 2 px near-black rules between rows, tabular figures right-aligned.
- **Divider:** the 2 px rule.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** label-sm in black on lime, square, with `--shadow-1`, for a status such as Booked.
- **Status done:** label-md in ultramarine, beside the word.
- **Highlight:** label-md in magenta, for New.
- **Icon:** neutral, solid, square-ended, at text size.
- **Error text:** error colour with what went wrong.
- **Code:** label-md on surface-variant, square.

## Do's and Don'ts

- Do give every card the ring and its pink sheet 6 px out, and leave lg between cards so the sheets never touch.
- Do keep one lime block and at most one pink block on a screen.
- Do set every display size in Archivo Black, mixed case, and let it be the loudest thing on the page.
- Do write prices that add up, with the unit on every line.
- Do check the dark scheme, where every edge turns to the light ink and the lime deepens.
- Don't blur a shadow, round a corner, or give a card a border and a ring.
- Don't tilt blocks, stack three colours on one card or put text on the pink sheet.
- Don't set body text in Archivo Black or anything longer than two lines in capitals.
- Don't use pink for errors; errors are red and say what went wrong.
- Don't animate anything that has already landed.

## Decisions

- Ground: an off-white `#f6f5ee` leaning faintly lime, with a black that leans the same way, because the Purpose is a studio's printed and pinned material and pure white beside fluorescent card glares.
- Type pair: Archivo Black for display and Rubik for reading. One heavy weight carries every headline with no decisions left to make, which is the point of the look, and Rubik's softened corners keep a page of body text readable beside so much black (tempo 3 without fatigue).
- Accent: acid lime as the block colour and hot pink pressed to a magenta ink. Fluorescent pink fails as text on a light page, so links and the main action use the magenta at 8.3:1, and the card-stock pink appears only as blocks with black type; by night the links take the hot pink itself.
- Calling card: the offset in `--shadow-2`, a 3 px black ring over a sheet of hot-pink card 6 px out with its own black edge, because the Purpose is a studio's pinned-up collage and a second card stock is what turns a card into an object you could pick up; it reaches the first screen, every invoice sheet and every deck slide.
- `--shadow-1` and `--shadow-3`: the same ring and sheet at 2 px over 5, and 3 px over 10, so there are three depths from one light.
- `--gradient-brand`: four layers that draw a 3 px black frame round a flat lime fill, because a band here is a block of card with a marker edge, and the grammar draws a frame only as gradients; `--gradient-accent` is the same frame round pink.
- `--surface-raised`: white by day, so a card stands off the off-white page; by night `#2a2b23`, lifted by lightness.
- `--rule-weight: 2px`: every edge is drawn, so rules are heavy; 2 px rather than 3 keeps a 30-row table legible.
- `--display-case: none`: Archivo Black is loud enough in mixed case, and capitals would turn a headline into a wall.
- `--pattern`: a square-cut scrap of pink card taped into the top-right corner, because the Purpose is a studio's collage and the offset alone shows only a card's edge, while a cut piece shows the cutting; it reaches every cover, post and phone screen, and stays clear of words.
- `--glow: none` and no `--ornament`: flat card has no light, and a title has its weight without a bar under it.
- The three logo properties: the cut-card bang in lime over pink with black edges on the page, in white over pink on the lime band, and with light-ink edges on the dark page and the night cover; a bang is the studio's noise drawn in its own material, and at 16 px it is a cut shape, not an interface icon.
- `--motion-enter`: one 260 ms drop with a single overshoot, because motion 1 allows an arrival and the slap of a sticker is this style's arrival; `--motion-ambient: none`.
- The dark scheme makes the cover a deep magenta card in a lime frame, `#5a1040`, with the light ink, because by night a lime slab would be the brightest thing on a dim screen, while a second card stock keeps the collage; every other edge turns to the light ink so it still shows on the dark page.
- Scale ratio 1.333 from a 17 px body, because tempo 3 needs big steps and the top display size reaches 54 px in five.
- Waives D-41: the offsets are a solid sheet of pink card with a black edge, coloured and at full strength rather than a low-opacity neutral shade, because the second card stock is the calling card; they keep one light, three depths and no blur, and print drops them.
- Rejected: a soft two-ink print look, overprinted lime and pink with grain and rounded shapes. Friendly, but grain reads as printed paper, not as pinned card, and it fights the hard edges a studio's collage is made of.
- Rejected: a black page with fluorescent outlines and glowing type. Striking for a second, but it fails on paper, and glow is what this design defines itself against.
