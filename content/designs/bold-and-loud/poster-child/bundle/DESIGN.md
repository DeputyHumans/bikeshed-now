---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Poster Child
description: A cycling club's race poster. Club violet covers finished with a black and white chequer along their foot, tall condensed headlines, paper white, heavy rules and nothing else. For race posters, event programmes, start lists and club announcements.
colors:
  primary: "#6e1c84"
  on-primary: "#ffffff"
  secondary: "#171513"
  on-secondary: "#f9f8f4"
  tertiary: "#8b8680"
  neutral: "#8b8680"
  surface: "#f9f8f4"
  on-surface: "#171513"
  surface-variant: "#efeee9"
  on-surface-variant: "#4d4a46"
  outline: "#2b2927"
  error: "#b3261e"
  band: "#6e1c84"
  on-band: "#ffffff"
  dark:
    primary: "#e6b0ff"
    on-primary: "#1d1b20"
    secondary: "#f1efeb"
    on-secondary: "#1d1b20"
    tertiary: "#7a756f"
    neutral: "#8a857f"
    surface: "#1d1b20"
    on-surface: "#f1efeb"
    surface-variant: "#28252b"
    on-surface-variant: "#bdb8b1"
    outline: "#7d7872"
    error: "#ff9a8f"
    band: "#3f0f4d"
    on-band: "#f1efeb"
typography:
  display-lg:
    fontFamily: Bikeshed Poster Child Display, Arial, sans-serif
    fontSize: 64px
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: -0.01em
  display-md:
    fontFamily: Bikeshed Poster Child Display, Arial, sans-serif
    fontSize: 43px
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: -0.01em
  display-sm:
    fontFamily: Bikeshed Poster Child Display, Arial, sans-serif
    fontSize: 28.5px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Poster Child Display, Arial, sans-serif
    fontSize: 43px
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: 0em
  headline-md:
    fontFamily: Bikeshed Poster Child Display, Arial, sans-serif
    fontSize: 28.5px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: 0.005em
  headline-sm:
    fontFamily: Bikeshed Poster Child Display, Arial, sans-serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: 0.01em
  title-lg:
    fontFamily: Bikeshed Poster Child Text, Arial, sans-serif
    fontSize: 28.5px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Poster Child Text, Arial, sans-serif
    fontSize: 19px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Poster Child Text, Arial, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.04em
  body-lg:
    fontFamily: Bikeshed Poster Child Text, Arial, sans-serif
    fontSize: 22px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Poster Child Text, Arial, sans-serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Poster Child Text, Arial, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Poster Child Text, Arial, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: 0.04em
  label-md:
    fontFamily: Bikeshed Poster Child Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: 0.06em
  label-sm:
    fontFamily: Bikeshed Poster Child Text, Arial, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: 0.08em
rounded:
  sm: 0px
  md: 0px
  lg: 0px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 40px
  xl: 80px
motion:
  state-change:
    duration: 100ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 380ms
    timingFunction: cubic-bezier(0.2, 0.8, 0.2, 1)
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
    padding: 40px
  poster:
    backgroundColor: "{colors.band}"
    textColor: "{colors.on-band}"
    typography: "{typography.display-lg}"
    padding: 40px
  callout:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 16px
  table-header:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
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
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.sm}"
    padding: 4px
  status-done:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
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

**Purpose.** For riders, members and passers-by reading a cycling club's race posters, event programmes and start lists, on a noticeboard, a lamp post or a phone at the roadside. In the first second they should feel the punch of a good race poster: one big headline in the club's colour, the date, and the finish line underneath.

**Temperament.** Density 1, tempo 3, motion 1. A page holds very little and gives it room; the eye is thrown from a headline taller than anything else to small steady facts; the only motion is a block rising once into place.

**Stance.** Bold: the club's violet carries every cover, band and post, and the page itself is paper white with black type.

**Calling card.** The finish line, carried by `--gradient-brand`: a row of black and paper-white squares, 12 px each, closed in between the violet above and a black keyline below, along the foot of every cover, band, title slide and post; and the same row, framed by two keylines, across the top of the ground every sheet lies on, from `--gradient-surface`.

Poster Child is the poster a club pins up before race night: a strict grid, flush-left type, the club's colour and the confidence to leave most of the sheet empty. Its materials are the club's own: the violet of the jersey, the chequer painted across the road at the finish, and the chainset of a racing bike. There are no shadows, no gradients and no pattern. The headline is the picture.

Use it for documents that announce one thing: a race night, a club ride, a season's start list, a gig, a talk, a closing-down notice. It is the wrong choice for a report, a proposal or anything with more than a handful of facts on a page; Plain and Spec Sheet suit those.

Two faces share the work. Bikeshed Poster Child Display, a renamed subset of Anton, sets every display size and headline: a very tall, very narrow grotesque, in the case the words are typed in. Bikeshed Poster Child Text, a renamed subset of Asap Condensed, sets everything read, in regular and bold with their italics; it is narrow enough to sit beside Anton and open enough to read at 19 px.

The sample logo is a racing bicycle's chainset: two cranks in the club's violet, opposite each other with a pedal at each end, turning a small open chainring of shallow teeth on five spider arms in black, so the cranks and pedals lead and the ring reads as a serrated edge, not a cog or a magnifier. It has no letters, so it never contradicts the name a document carries; a club replaces it with its own badge.

## Colors

The club's violet, black and paper white, as a two-colour poster is printed.

- **Primary, club violet `#6e1c84`:** links, the main action, the one figure and the cover. 9.1:1 on the paper. By night it lifts to `#e6b0ff`.
- **On-primary, white:** text on a violet button, 9.7:1. By night the ink `#1d1b20`.
- **Secondary, poster black `#171513`:** the second button, a badge, the dark squares of the chequer, the second series of a chart. By night the paper ink `#f1efeb`.
- **Tertiary, warm grey `#8b8680`:** the third series of a chart, at 3.4:1. By night `#7a756f`.
- **Neutral `#8b8680`:** list markers and chart axes.
- **Surface `#f9f8f4` and on-surface `#171513`:** poster paper and poster black, each with a breath of warmth. By night a near-black page with a touch of the violet, `#1d1b20`, and a paper ink `#f1efeb`.
- **Surface-variant `#efeee9` and on-surface-variant `#4d4a46`:** a fact box, code, the ground behind a sheet; captions and credits. By night `#28252b` and `#bdb8b1`.
- **Outline `#2b2927`:** rules, nearly black, because the rules on a club programme are printed in the black. By night `#7d7872`.
- **Error `#b3261e`:** errors, always with the word. By night `#ff9a8f`.
- **Band `#6e1c84` and on-band `#ffffff`:** the club's violet a cover, a masthead or a title slide is printed on, with the chequer along its foot. By night it deepens to `#3f0f4d`, still violet and still finished with the chequer, so a cover stays the darkest colour on the screen.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 17.1:1 | 14.9:1 |
| on-surface-variant on surface | 8.3:1 | 8.7:1 |
| primary on surface (links) | 9.1:1 | 9.8:1 |
| on-primary on primary | 9.7:1 | 9.8:1 |
| on-band on band | 9.7:1 | 13.2:1 |
| on-secondary on secondary | 17.1:1 | 14.9:1 |
| error on surface | 6.2:1 | 8.4:1 |

The chequer's black and paper squares keep 17.1:1 against each other, so the finish line holds on a photocopy.

**Charts** take violet, black and warm grey, in that order, far apart in lightness so a photocopy keeps them; each is at least 3.4:1 on the paper. A quantity is a ramp from the surface-variant to the violet.

## Typography

Scale ratio 1.5, from a 19 px body: 13, 19, 28.5, 43 and 64 px. A perfect fifth throws the eye from step to step, which is what tempo 3 and density 1 ask for: few sizes, far apart.

- **Display, 64, 43 and 28.5 px:** Anton, leading 1.05 to 1.1, tracked in by 0.01 em, in the case the words are typed in. A cover's headline, a date, a slide's one figure. Anton's figures are lining and proportional, so a lone 1 sits tight to the next figure and a 0 is clearly a figure, and its weight makes a figure plainly the focal point.
- **Headline, 43, 28.5 and 19 px in Anton:** a slide's, section's and subsection's heading, untracked or a hair open, in sentence case, so a sentence-length slide title reads as a sentence.
- **Title, 28.5, 19 and 13 px in Asap Condensed at 700:** a race's name in a list, a column head, a small caption title tracked 0.04 em.
- **Body, 22, 19 and 16 px at 400:** 19 px at 1.5 for reading, untracked, because a condensed face needs the size to read easily; 22 px for a lede or a slide's body; 16 px for notes and credits.
- **Label, 16, 14 and 13 px at 700:** tracked 0.04 to 0.08 em, for buttons, table headers and the small print of a poster.

Asap Condensed's figures are all one width, so a start list lines up without asking. In print, body is 12.5 pt and the smallest label 8.5 pt.

## Layout

A 6-column grid, 1120 px wide with 40 px gutters and margins of at least 40 px; prose keeps to about 60 characters (four columns), flush left and ragged right, never centred. A cover gives its headline the whole width and its facts one narrow column below it, and keeps 14 px clear above its foot for the chequer and its keyline.

Spacing is wide: xs 4 px, sm 8 px, md 16 px, lg 40 px, xl 80 px. A headline takes xl above it and lg below; facts are grouped by space, then by the heavy rule.

On a phone at 320 px the columns stack and display sizes step down one level; a headline breaks between words, never inside one. On paper a poster or a programme is a Letter sheet with 0.6 in margins; the violet band and its chequer print on a cover, and inside pages keep the colour to type and rules.

## Elevation & Depth

None. A poster is printed flat, so nothing casts a shadow: `--shadow-1` to `--shadow-3` are `none`, and a raised card is white `#ffffff` on the paper with the 2 px black rule as its only edge. A sheet or a slide lies on the ground of `--gradient-surface`, the surface-variant with the finish line across it, set in 12 px from the top between two 2 px keylines. By night a card is lifted by lightness, `#28252b` on the `#1d1b20` page, with the rule in a warm grey. There is no glow, no glass and no blur, on screen or on paper.

## Shapes

Square: sm, md and lg are 0, and full is kept only for an avatar. Rules are 2 px solid (`--rule-weight`) in the near-black outline, under a headline, above a total and between the rows of a start list.

The chequer is drawn in the band itself, as its last 14 px, a 12 px row of squares closed by a 2 px black keyline, inside the smallest padding a band is given, so it reaches every cover at full strength and nothing is ever set on it. There is no pattern. The **ornament** is a short length of the same chequer, three rows of 8 px squares, for a section title inside a document; a cover keeps the chequer at its foot and takes no ornament.

## Motion & Micro-interaction

A block arrives with `--motion-enter`: from 24 px below and transparent, it rises into place in 380 ms on a fast-out ease, the way a sheet is smoothed onto a wall. Then everything is still (`--motion-ambient: none`).

Interface feedback is plain: 100 ms for a state change, 380 ms for something opening, 180 ms for something closing. Print is still, and a reader who asks for reduced motion sees no entrance at all.

## Voice & Content Strategy

Poster Child says the thing, then the time and the place. `VOICE.md` has the detail:

- **Tone:** brief, warm and certain. The headline is the event; the line under it is when and where.
- **Headlines:** five words or fewer on a cover, a verb where there is one.
- **Dates and times:** Tuesday, April 7, 7 pm. A weekday always.
- **Case:** sentence case everywhere; the size does the shouting.
- **Facts:** a list of three to six short lines, each one fact.

## Components

- **Buttons:** violet `button-primary` with white type and black `button-secondary`, label-lg, square, 48 px high.
- **Link:** violet, body size, underlined.
- **Card:** white, square, edged by the 2 px black rule, lg padding, no shadow.
- **Poster:** the violet band with a display-lg headline and the chequer along its foot, for a cover or a section opener.
- **Callout:** surface-variant, square, for the one fact box on a page.
- **Table:** `table-header` in label-md over a 2 px black rule, the same rule between rows, figures in their own column.
- **Divider:** the 2 px black rule, or the chequer ornament once a page before a new section.
- **Caption:** body-sm in on-surface-variant, for a credit or a route.
- **Badge:** label-sm in paper white on black, square, for a category such as Juniors.
- **Status done:** label-md in black beside a filled square, never colour alone.
- **Highlight:** label-md in violet, for New.
- **Icon:** neutral, solid, square-ended, at text size.
- **Error text:** error colour with what went wrong.
- **Code:** label-md on surface-variant, square.

## Do's and Don'ts

- Do give every cover one headline in display-lg, set across the full width, and the chequer along its foot.
- Do put the date and the place directly under the headline, in the text face.
- Do keep to the club's violet, black and paper white.
- Do set text flush left and ragged right, on the grid.
- Do check the dark scheme, where the cover deepens and keeps its chequer.
- Don't add a shadow, a gradient, a pattern or a rounded corner.
- Don't set anything on the chequer, or put the chequer ornament under a cover's title.
- Don't type words in capitals for emphasis; the size does the work.
- Don't set body text or captions in Anton.
- Don't centre a headline.

## Decisions

- Ground: a poster paper `#f9f8f4` with a breath of warmth and a poster black `#171513`, because the Purpose is a printed sheet read on a noticeboard and pure white beside pure black glares.
- Type pair: Anton for display and Asap Condensed for reading. Anton is the tallest, narrowest common grotesque, so a five-word headline fills a cover's width at size; Asap Condensed keeps the narrow rhythm in running text and has a true italic and bold.
- Accent: the club's violet `#6e1c84`, as the cover, the links, the main action and the one figure, because a club's poster is printed in its own colour and the Purpose's readers know the club by it; one colour, black and paper keep it a two-colour print.
- Calling card: the finish line in `--gradient-brand`, a row of 12 px black and paper squares closed by a black keyline along the foot of every cover and post, because the chequer at the finish is the club's own material and it reaches every cover, title slide and post at full strength; `--gradient-surface` lays the same row, framed by two keylines and set in from the page's edge, across the ground under every sheet, so the invoice and the deck carry it as a finish line, not a strip at the edge.
- `--gradient-accent`: the same violet poster with its chequer, so a post is a sibling of the cover.
- The chequer is one row of squares, because a band is drawn in layers that each run in one direction; the ornament, drawn as an image, gives a section title the full three-row chequer.
- `--shadow-1` to `--shadow-3` and `--glow` are `none`: a poster is printed flat, and a card's one edge is the rule.
- `--surface-raised`: white on the paper by day, and a lifted violet-black by night.
- `--rule-weight: 2px`: the rules on a club programme are printed heavy and do structural work.
- `--display-case: none`: slide titles and section heads are sentences, and Anton reads them in the case they are typed in; its height does the shouting.
- `--ornament`: a short three-row chequer for a section title inside a document, never under a cover's title.
- No `--pattern`: violet, black and paper, nothing else.
- The logo properties: the chainset in black with violet cranks and pedals on the paper, in paper white alone on the violet band, and in the paper ink with light violet cranks on the dark page; two cranks opposite each other, each with its pedal, lead, so that at 16 px and in a deck's footer it is a bicycle's part, not an interface's cog or magnifier.
- `--motion-enter`: one 380 ms rise into place, because motion 1 allows an arrival; `--motion-ambient: none`.
- The dark scheme deepens the band to `#3f0f4d` and keeps the chequer, because by night the cover must stay the darkest block on the screen and the finish line is what identifies it.
- Scale ratio 1.5 from a 19 px body, because tempo 3 and density 1 want few sizes far apart, and the fifth step lands on 64 px.
- Rejected: a red poster with white capitals across the whole cover. Striking, but red is a warning colour on a noticeboard, and it is not this club's colour.
- Rejected: a playbill in a wood-type slab, centred, in black and violet on cream. Warm, but centring breaks a long start list and the look is nostalgia, where this design is the present.
