---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Earthen
description: Moss, clay and ochre on oat paper, a soft round serif with a warm sans, and hand-cut blob shapes behind every cover. For the proposals, quotes and invoices a small studio sends its clients.
colors:
  primary: "#39501b"
  on-primary: "#fbf7ee"
  secondary: "#a3482a"
  on-secondary: "#fbf7ee"
  tertiary: "#b3822e"
  on-tertiary: "#28221b"
  neutral: "#8a7b67"
  surface: "#f8f3e9"
  on-surface: "#28221b"
  surface-variant: "#efe7d8"
  on-surface-variant: "#5c4d3d"
  outline: "#ddd0ba"
  error: "#9c2b22"
  band: "#4f672c"
  on-band: "#fbf7ee"
  dark:
    primary: "#a2bc81"
    on-primary: "#1d1914"
    secondary: "#ba7658"
    on-secondary: "#1d1914"
    tertiary: "#f2d084"
    on-tertiary: "#1d1914"
    neutral: "#978a77"
    surface: "#1d1914"
    on-surface: "#f1e8da"
    surface-variant: "#28231c"
    on-surface-variant: "#cdbea9"
    outline: "#433a2f"
    error: "#ff9e8a"
    band: "#364b25"
    on-band: "#f1e8da"
typography:
  display-lg:
    fontFamily: Bikeshed Earthen Display, serif
    fontSize: 51px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.02em
    fontFeature: '"lnum"'
  display-md:
    fontFamily: Bikeshed Earthen Display, serif
    fontSize: 42px
    fontWeight: 400
    lineHeight: 1.12
    letterSpacing: -0.015em
    fontFeature: '"lnum"'
  display-sm:
    fontFamily: Bikeshed Earthen Display, serif
    fontSize: 35px
    fontWeight: 400
    lineHeight: 1.15
    letterSpacing: -0.01em
    fontFeature: '"lnum"'
  headline-lg:
    fontFamily: Bikeshed Earthen Display, serif
    fontSize: 29.5px
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: -0.01em
    fontFeature: '"lnum"'
  headline-md:
    fontFamily: Bikeshed Earthen Display, serif
    fontSize: 24.5px
    fontWeight: 400
    lineHeight: 1.25
    letterSpacing: -0.005em
    fontFeature: '"lnum"'
  headline-sm:
    fontFamily: Bikeshed Earthen Display, serif
    fontSize: 20.5px
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: 0em
    fontFeature: '"lnum"'
  title-lg:
    fontFamily: Bikeshed Earthen Text, sans-serif
    fontSize: 20.5px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
    fontFeature: '"lnum"'
  title-md:
    fontFamily: Bikeshed Earthen Text, sans-serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
    fontFeature: '"lnum"'
  title-sm:
    fontFamily: Bikeshed Earthen Text, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.01em
    fontFeature: '"lnum"'
  body-lg:
    fontFamily: Bikeshed Earthen Text, sans-serif
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Earthen Text, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Earthen Text, sans-serif
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Earthen Text, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.04em
    fontFeature: '"lnum"'
  label-md:
    fontFamily: Bikeshed Earthen Text, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.04em
    fontFeature: '"lnum"'
  label-sm:
    fontFamily: Bikeshed Earthen Text, sans-serif
    fontSize: 12px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.06em
    fontFeature: '"lnum"'
  code-md:
    fontFamily: ui-monospace, monospace
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
rounded:
  sm: 8px
  md: 16px
  lg: 28px
  full: 999px
spacing:
  xs: 4px
  sm: 10px
  md: 18px
  lg: 30px
  xl: 52px
motion:
  state-change:
    duration: 140ms
    timingFunction: ease-out
  surface-enter:
    duration: 360ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
  surface-exit:
    duration: 220ms
    timingFunction: ease-in
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 18px
    height: 44px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 18px
    height: 44px
  link:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.body-md}"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.lg}"
    padding: 30px
  callout:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 18px
  table-header:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.label-md}"
    padding: 10px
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
    backgroundColor: "{colors.tertiary}"
    textColor: "{colors.on-tertiary}"
    typography: "{typography.label-md}"
  clay-note:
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
    typography: "{typography.code-md}"
    rounded: "{rounded.sm}"
    padding: 4px
---

## Overview

**Purpose.** For the proposals, quotes and invoices a small garden studio sends its clients. In the first second the reader should feel something made by a person, unhurried and warm; in the next, that every number is exact.

**Temperament.** Density 2, tempo 1, motion 1. A page holds a proposal's worth without crowding; the eye moves slowly, through gentle steps of size and plenty of air; and the only motion is a sheet settling once.

**Stance.** Marked: colour comes in a few blocks, a moss cover, a clay second cover and the figure that matters, while the pages themselves are oat paper and brown ink.

**Calling card.** Hand-drawn blobs behind covers: soft shapes cut from sage, clay and ochre paper, each with a pencil line drawn a little off its edge, laid along a cover's top and right edges beside its words and never under them, carried by `--pattern` on every cover, title slide and header band.

Earthen is a garden studio's potting bench: oat paper, moss and clay, a soft serif with a little weight to it, and shapes cut by hand with scissors and traced round with a pencil that never quite follows the edge. It is warm without being twee, and it keeps every amount as exact as an accountant would. Its materials come from the work itself: terracotta pots, moss on a wall, the ochre of a gravel path and the kraft envelope a planting plan arrives in.

Use it for what a studio, a gardener, a florist or a maker sends a client: a proposal, a quote, an invoice, a planting plan, a project brief, a welcome pack, a seasonal price list. For a technical document or a board pack, Technical or Plain suit better.

Two faces. Bikeshed Earthen Display, a renamed subset of Young Serif, sets display and headline roles at its one weight; its soft, slightly heavy serifs do the work bold would do elsewhere. Bikeshed Earthen Text, a renamed subset of Rosario, sets everything read: a humanist sans whose strokes swell and taper a little, as if drawn with a broad nib, in regular and bold with their italics.

The sample logo is a cairn: three pebbles, clay, ochre and moss, balanced one on another. It has no letters, so it never contradicts the studio name a document carries; a studio replaces it with its own.

## Colors

Earth pigments on unbleached paper.

- **Primary, deep moss `#39501b`:** links, the main action and the figure that matters. Dark: sage `#a2bc81`, its chroma close to the light scheme's because moss is already quiet.
- **On-primary, cream `#fbf7ee`:** text on moss. In the dark scheme, the soil ink `#1d1914` on sage.
- **Band, moss `#4f672c`, and on-band cream:** the cover, a title slide and a header band, and their words. Dark: a deeper moss `#364b25` with cream `#f1e8da`, so a cover stays a planted bed at night rather than turning pale.
- **Secondary, clay `#a3482a`:** a second cover, a second action, a deposit or a note on a total. Dark: `#ba7658`.
- **Tertiary, ochre `#b3822e`:** the ochre paper in the blobs, a chart's third series and the tag on a discount, where the ink `#28221b` sits on it (on-tertiary). Never as text on paper. Dark: `#f2d084`, with the soil ink on it.
- **Neutral `#8a7b67`:** list markers, icons, chart axes.
- **Surface `#f8f3e9` and on-surface `#28221b`:** oat paper and a deep earth-brown ink, both tinted warm. Dark: soil `#1d1914` and a cream `#f1e8da`.
- **Surface-variant `#efe7d8` and on-surface-variant `#5c4d3d`:** a panel, a table header, the backdrop behind a sheet; captions, dates and terms. Dark: `#28231c` and `#cdbea9`.
- **Outline `#ddd0ba`:** soft rules between rows and around cards. Dark: `#433a2f`.
- **Error `#9c2b22`:** an overdue line or a missing detail, always with the word. Dark: `#ff9e8a`.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 14.2:1 | 14.4:1 |
| on-surface-variant on surface | 7.4:1 | 9.6:1 |
| primary on surface (links) | 8.1:1 | 8.4:1 |
| primary on surface-variant | 7.3:1 | 7.5:1 |
| on-primary on primary | 8.4:1 | 8.4:1 |
| on-band on band | 5.9:1 | 7.9:1 |
| on-secondary on secondary | 5.6:1 | 4.8:1 |
| on-tertiary on tertiary | 4.6:1 | 11.8:1 |
| error on surface | 6.8:1 | 8.8:1 |

The moss cover runs from `#3a5022` to `#5c7234`, and cream keeps at least 5.0:1 on its lightest stop; the clay cover keeps 5.6:1. By night the cover stays moss, a shade deeper, from `#26371b` to `#435a2e`, and cream keeps at least 6.3:1; the clay cover deepens to `#5e2a17` and `#7a3720`, with 7.2:1.

**Charts** take moss, clay and ochre, then the brown ink. They sit a clear step of lightness apart (OKLCH 0.40, 0.52 and 0.64; by night clay 0.63, sage 0.76 and ochre 0.87), so bars side by side are told apart by tone as well as hue, by a reader without colour vision and on a greyscale printer; each keeps at least 3:1 on its ground. Label each series directly. Quantities use a ramp from the moss.

## Typography

Scale ratio 1.2, a minor third, from a 17 px body: 14, 17, 20.5, 24.5, 29.5, 35, 42 and 51 px. Small steps keep the tempo slow; the top size stops at 51 px, because a proposal's title should invite rather than announce.

- **Display, 51, 42 and 35 px:** Young Serif at its one weight, leading 1.1 to 1.15, tracked in by 0.01 to 0.02 em. A proposal's title, a studio's name on a cover, a total in a quote's summary.
- **Headline, 29.5, 24.5 and 20.5 px:** the same face, for section headings. Its weight carries a heading without bold.
- **Title, 20.5, 17 and 14 px:** Rosario at 700, for a line item's name, a card's heading, a plant's name.
- **Body, 20, 17 and 15 px at 400:** 17 px at 1.6 is the reading size; 20 px for an introduction; 15 px for terms and notes. Running text is never tracked.
- **Label, 14, 13 and 12 px at 700, tracked 0.04 to 0.06 em:** table headers, field names, tags.

Figures are set for their job. In running text Rosario's own old-style figures sit in the line like the words round them, as in a hand-set letter. Young Serif's own figures are old-style too, so the display and headline roles ask for its lining figures (`fontFeature: "lnum"`), which the face ships: a total reads $3,140.00, with no gap after the 1 and no o for a nought. The serif carries no tabular figures, so a lone total set in it is never spaced out to fit a column. Titles and labels ask for Rosario's lining figures the same way, and Rosario keeps its tabular figures for columns, so a column that asks for lining and tabular figures aligns. Use the italic for a plant's Latin name, a quoted client and the occasional stress. Three weights in all: Young Serif at 400, Rosario at 400 and 700.

## Layout

A twelve-column grid with 30 px (lg) gutters and margins of at least lg on screen; a cover may break it. Spacing is relaxed: xs 4 px, sm 10 px, md 18 px, lg 30 px, xl 52 px. A proposal opens with its title, a short introduction and the sprig, then xl before the first section. Cards sit in the grid with lg gutters; line items in a table have sm padding.

Keep body text to about 64 characters a line. A page-like document sits as a sheet on the backdrop on screen, with its margins as padding, and prints as a Letter sheet with margins of at least 0.6 in. On a phone at 320 px, margins fall to md, the grid stacks and the display sizes step down.

## Elevation & Depth

Soft, warm depth, as a sheet of paper casts it on a wooden bench. `--shadow-1` is a close, faint shade for a card; `--shadow-2` lifts a page or a panel with a longer, softer one; `--shadow-3` is for a single floating element. All three come from one light above, in the brown of the ink at low strength, never in a colour. By lamplight nothing casts a long shade: a card or a sheet is lifted by lightness onto the surface-variant, over a backdrop of the soil itself, and `--shadow-2` becomes one line of the outline colour round it, its only edge.

There is no glow. Print drops every shadow; the covers, the blobs and the sprig print as drawn.

## Shapes

Round and soft: sm 8 px for tags and code, md 16 px for buttons, callouts and boxes, lg 28 px for cards and images, and a pill only for a badge or an avatar. Rules are 1.5 px, solid, in the outline colour.

The **pattern** is the calling card: seven shapes cut from sage, clay and ochre paper at 70 % strength, so they read as pieces of paper laid on the moss rather than as tints of it, each traced with a pale pencil line that wanders off its edge and stops short of closing. They sit along the top, the right and the foot of a 1600 × 1000 tile, so one cover never shows a repeat, and a cover's words, which start at its left and run along its foot, keep plain moss under them. Shapes that cross the tile's top or foot are drawn again on the far side, so the tile has no seam. The dark scheme's tile draws the same shapes at half strength for the deeper night cover. The **ornament** is a wavy, hand-drawn rule with a sprig of two leaves at its centre, for the break between a proposal's parts.

## Motion & Micro-interaction

Motion is a sheet settling. A section, a card or a slide arrives with `--motion-enter`: from 10 px below and transparent, to its place in 420 ms on a gentle ease-out. Then nothing moves; there is no ambient motion (`--motion-ambient: none`).

Interface feedback uses the tokens: 140 ms for a state change, 360 ms for something opening, 220 ms for something closing. All of it is screen only: print is still, and a reader who asks for reduced motion sees nothing move.

## Voice & Content Strategy

Earthen writes as a small studio writes to a client it likes: warm, plain and precise about money and dates. `VOICE.md` has the detail:

- **Tone:** friendly and grounded; never cute.
- **Scope:** what the client gets, by when, for how much, in that order.
- **Money:** exact amounts with currency, tax said plainly, terms in one sentence.
- **We and you:** the studio is "we", the client "you".
- **Dates:** March 9, or Monday, March 9 for a visit.

## Components

- **Buttons:** moss `button-primary` and clay `button-secondary`, label-lg, md corners, 44 px.
- **Link:** moss, body size, underlined.
- **Card:** paper with an outline, lg corners and `--shadow-1`, for a service, a phase or a planting bed.
- **Callout:** surface-variant with md corners, for what is included, what is not, or a note on payment.
- **Table:** `table-header` in label-md on surface-variant, soft outline rules, figures right-aligned in tabular figures.
- **Divider:** the outline rule, or the sprig ornament between major parts.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** label-sm in moss on surface-variant, a pill, for Paid or Accepted.
- **Status done:** label-md in moss, beside the word.
- **Highlight:** label-md in ink on an ochre tag, for a discount.
- **Clay note:** label-md in clay, for a deposit or a date to keep.
- **Icon:** neutral, rounded line icons.
- **Error text:** error colour with what is missing and what to do.
- **Code:** the reader's monospace on surface-variant, rarely needed.

## Do's and Don'ts

- Do keep every amount exact, with its currency, and every total checked.
- Do let the blobs sit behind a cover's heading, and keep them off running text.
- Do use the sprig once or twice a document, between its main parts.
- Do let the display face carry headings at its one weight; it needs no bold.
- Do replace the sample mark with the studio's own before a document goes out.
- Don't put body text on a cover; a title, a name or a total at most.
- Don't add illustrations, emoji or more ornaments; the blobs and the sprig are enough.
- Don't use the ochre or the clay for links.
- Don't add a glow, or motion that keeps going.
- Don't let warmth blur the terms: dates, amounts and what happens if a payment is late are always plain.

## Decisions

- Ground: oat paper `#f8f3e9` with an earth-brown ink, both tinted warm, because the Purpose is a letter from a person's bench and pure white reads as an office.
- Type pair: Young Serif for display and Rosario for text, because Young Serif's soft weight carries a heading with no bold and Rosario's tapering strokes keep the hand in the body without the rounded sans every interface already wears.
- Accent: moss, the one colour with jobs (the cover, links, the main action and one figure), because it is the colour of the garden the studio works in. Clay and ochre are pigments in the blobs, notes and charts, not voices.
- Chart colours: deep moss, clay and a lighter ochre, a clear step of lightness apart, because the earlier three sat at one lightness and a client reading a printed quote in greyscale could not tell their bars apart. The ochre is too light for words on paper, so a discount is an ochre tag with ink on it.
- Calling card: blobs behind covers, carried by `--pattern`, because a shape cut by hand and traced by pencil is the one thing a client remembers of the studio's paperwork, and it reaches every cover and title slide through one property.
- `--pattern`: seven shapes cut from sage, clay and ochre at 70 % strength, along the edges of a 1600 × 1000 tile. Stronger, lighter papers read as cut paper laid on the moss, where the earlier faint ones mixed with it into olive and khaki; a tile that size never repeats on one cover; and laying the shapes along the edges keeps them beside a cover's words, never under them.
- `--gradient-brand`: moss in its own range, deep to light, so the cover has the depth of a planted bed without leaving one hue. By night the same moss a shade deeper, with the same cream words, because a cover that turned pale sage at night was the brightest thing in a dim room.
- `--gradient-accent`: clay in its own range, for a second cover or a post, so a studio has a second colour that is still earth; deeper by night like the moss.
- `--gradient-surface`: the surface-variant, flat, so a sheet sits on darker oat and the covers keep the colour; by night the soil itself, so a sheet or a slide is lifted by lightness.
- `--shadow-1` to `--shadow-3`: low, soft and brown, from one light above, because paper on a bench casts a soft shade, and the Temperament is unhurried. By night no long shade: `--shadow-2` is one line of the outline, the card's only edge, as a heavy black shadow would be the one loud thing on a dark page.
- `--surface-raised`: the surface, and in the dark scheme the surface-variant, so a raised panel is lifted by lightness at night.
- `--glow: none`: the earlier ochre halo read as a screen effect, not as anything on a bench, and it muddied the totals on paper.
- `--rule-weight: 1.5px` and `--rule-style: solid`: a rule drawn with a soft pencil, heavier than a hairline and lighter than ink.
- `--display-case: none`: the serif's lower case is where its warmth is.
- `--ornament`: the sprig rule, for the break between a proposal's parts, the only drawn line besides the blobs' pencil.
- `--logo`, `--logo-on-primary` and `--logo-dark`: the cairn in its pigments, in one colour (cream, on the moss cover by day and by night) and lifted for the dark ground.
- `--motion-enter`: one settle into place in 420 ms, because motion 1 allows an arrival; `--motion-ambient: none`, because nothing on a proposal should keep moving, and the earlier drifting pattern did.
- Figures: old-style in running text, where they keep an invoice's letter in one hand; lining in the serif's display and headline roles and in Rosario's titles and labels, which ask for them through `fontFeature`, because an old-style nought in a total reads as an o; and no tabular figures in the serif, because a tabular 1 in a lone total leaves a gap after it. Both faces ship the lining figures, and Rosario keeps its tabular ones for columns.
- Scale ratio 1.2 from a 17 px body, because tempo 1 asks for small steps, and a minor third still gives each heading level its own size.
- Waives D-14: the cover is a block of moss, more than a tenth of a first screen, because the blobs need a ground; away from covers, moss is only links, the main action and one figure.
- Rejected: kraft-brown paper with a brush script for headings and a loose scrapbook layout, because a script tires over a three-page proposal and a scrapbook loses the line items the Purpose needs exact.
- Rejected: a deep forest-green ground with a crisp grotesque on a strict grid, like a nursery's signage, because a dark ground prints as toner and the grotesque loses the hand the Temperament asks for.
