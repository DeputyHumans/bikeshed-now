---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Nightglow
description: Drawn for the dark first. A northern-lights band of green into teal across the top of every cover, a deep night sky, frosted panels and one soft white glow. For launch decks, product announcements and release notes.
colors:
  primary: "#00745d"
  on-primary: "#ffffff"
  secondary: "#016770"
  on-secondary: "#ffffff"
  tertiary: "#8d621c"
  neutral: "#72838d"
  surface: "#f1f9f8"
  on-surface: "#121920"
  surface-variant: "#e5f0f0"
  on-surface-variant: "#455864"
  outline: "#c6d8da"
  error: "#ba2b2e"
  dark:
    primary: "#7ae3b4"
    on-primary: "#08101c"
    secondary: "#77cfcf"
    on-secondary: "#08101c"
    tertiary: "#f0d08f"
    neutral: "#728391"
    surface: "#08101c"
    on-surface: "#e4eff2"
    surface-variant: "#0f1a28"
    on-surface-variant: "#a8bfca"
    outline: "#253444"
    error: "#f98e8b"
typography:
  display-lg:
    fontFamily: Bikeshed Nightglow Display, Arial, sans-serif
    fontSize: 57px
    fontWeight: 700
    lineHeight: 1.06
    letterSpacing: -0.03em
  display-md:
    fontFamily: Bikeshed Nightglow Display, Arial, sans-serif
    fontSize: 48px
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: -0.027em
  display-sm:
    fontFamily: Bikeshed Nightglow Display, Arial, sans-serif
    fontSize: 40px
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: -0.022em
  headline-lg:
    fontFamily: Bikeshed Nightglow Display, Arial, sans-serif
    fontSize: 33px
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: -0.018em
  headline-md:
    fontFamily: Bikeshed Nightglow Display, Arial, sans-serif
    fontSize: 28px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: -0.012em
  headline-sm:
    fontFamily: Bikeshed Nightglow Display, Arial, sans-serif
    fontSize: 23px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: -0.006em
  title-lg:
    fontFamily: Bikeshed Nightglow Display, Arial, sans-serif
    fontSize: 19px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: -0.004em
  title-md:
    fontFamily: Bikeshed Nightglow Text, Arial, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Nightglow Text, Arial, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Nightglow Text, Arial, sans-serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Nightglow Text, Arial, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Nightglow Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Nightglow Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.04em
  label-md:
    fontFamily: Bikeshed Nightglow Text, Arial, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.05em
  label-sm:
    fontFamily: Bikeshed Nightglow Mono, ui-monospace, monospace
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: 0.08em
  code-md:
    fontFamily: Bikeshed Nightglow Mono, ui-monospace, monospace
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  code-sm:
    fontFamily: Bikeshed Nightglow Mono, ui-monospace, monospace
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.5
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
  lg: 32px
  xl: 48px
motion:
  state-change:
    duration: 120ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 320ms
    timingFunction: cubic-bezier(0.16, 1, 0.3, 1)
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
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.primary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: 4px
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

**Purpose.** For the people a launch is for, investors, customers and the team, reading a launch deck or release notes on a screen in a dim room. The first second should feel like stepping outside and seeing the northern lights: quiet, then bright.

**Temperament.** Density 2, tempo 2, motion 2. Room for one idea per slide, a clear jump from a big claim to the reading size, and one rise into focus as a section or slide arrives.

**Stance.** Bold: on covers and dividers the sky carries whole sections, green into teal over deep night; inside a document colour returns to links, one action and the glow.

**Calling card.** An aurora band across the top of every cover, carried by `--gradient-brand`: a curtain of green into teal, brightest at its lower edge, over a night sky by day and as light itself by night. On a cover drawn on the page rather than the brand ground, such as a deck's title slide, `--pattern` lays the same band across its top.

Nightglow is drawn for the dark scheme first. By night the page is a deep blue-black sky, panels are frosted, and the one number that matters has a soft white glow. Its light scheme is the same design seen by day, for print and for readers who prefer it: a pale, cool page with the aurora kept for covers, dividers and bands.

Three faces share the work. Bikeshed Nightglow Display, a renamed subset of Sora, sets headlines: a wide, open geometric face with even curves, tracked in at size. Bikeshed Nightglow Text, a renamed subset of Funnel Sans, sets everything read, with a true italic and tabular figures. Bikeshed Nightglow Mono, a renamed subset of JetBrains Mono, sets code, version numbers and the small kicker above a heading.

The sample logo is an orbit: a three-quarter ring from aurora green into teal with a gold star in its gap. It carries no letters, so it never contradicts the name a document gives its company; a team replaces it with its own mark.

## Colors

The palette is a sky: aurora green leads, teal answers, and a pale star gold is the rare third. By night each colour is lifted to a luminous version of itself, so it reads as light against the dark rather than paint on paper.

- **Primary, aurora green `#00745d`:** links, the main action, a stat's figure, the aurora's lower edge. By night it becomes `#7ae3b4`.
- **On-primary, white:** text on primary and on the night-sky cover. By night the aurora is luminous, so text on it is the night ink `#08101c`.
- **Secondary, deep teal `#016770`:** the aurora's upper reach, a second action, a result that shipped. By night `#77cfcf`.
- **Tertiary, star gold `#8d621c`:** a new feature's tag, the star in the mark. Once or twice a page. By night `#f0d08f`.
- **Neutral `#72838d`:** list markers, chart axes and icons.
- **Surface `#f1f9f8` and on-surface `#121920`:** by day a cool, faintly green-tinted page and a blue-black ink. By night the sky `#08101c` and a starlight white `#e4eff2`, kept short of pure white.
- **Surface-variant `#e5f0f0` and on-surface-variant `#455864`:** code, table headers and quiet panels; secondary text, captions and timestamps. By night `#0f1a28` and `#a8bfca`.
- **Outline `#c6d8da`:** hairlines and the edge of a frosted panel. By night `#253444`.
- **Error `#ba2b2e`:** errors and blocked items, always with the word. By night `#f98e8b`.

For charts, use green, teal, gold and the neutral, then dashed lines for a fifth series, each at least 3:1 on the page; a quantity is a ramp of green from the outline colour to the primary.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 16.6:1 | 16.3:1 |
| on-surface-variant on surface | 6.9:1 | 10.0:1 |
| primary on surface (links) | 5.4:1 | 12.2:1 |
| on-primary on primary | 5.7:1 | 12.2:1 |
| on-secondary on secondary | 6.6:1 | 10.5:1 |
| error on surface | 5.7:1 | 8.4:1 |

Every stop of the aurora keeps at least 4.5:1 with the text drawn over it: white over the day cover, whose brightest green is `#1a7f51` (5.0:1), and the night ink over the night cover, whose darkest stop is the dusk blue `#8aa9c4` (7.8:1).

## Typography

Scale ratio 1.2, from a body size of 16 px: 13, 16, 19, 23, 28, 33, 40, 48 and 57 px. A minor third gives a launch slide a big claim and a calm body, with enough steps between them that none looks like a mistake; a deck sets its title at one and a half times the largest.

- **Display, 57, 48 and 40 px:** a deck's title, a launch's one claim, a stat. Sora at 700 and 600, leading 1.06 to 1.1, tracked in by 0.022 to 0.03 em, because a wide geometric face set loose looks unfinished.
- **Headline, 33, 28 and 23 px at 600:** a slide's or section's heading, tracked in slightly. Short, a single line where it can be.
- **Title, 19 px in the display face, then 16 and 13 px in the text face at 700:** a card's heading, a feature's name, a table's caption.
- **Body, 19, 16 and 14 px at 400:** 16 px at 1.6 is the reading size, untracked; 19 px for a slide's body and the lede under a headline; 14 px for notes, sources and dense tables.
- **Label, 14 and 13 px in the text face at 600, tracked 0.04 to 0.05 em, and 12 px in the mono at 500, tracked 0.08 em:** buttons, table headers and field names in the first two; the small kicker above a heading ("v2.4 · Launch") in the third.
- **Code, 14 and 13 px:** the mono, for commands, ids and version strings.

In print, body is 10.5 pt and the smallest label 8 pt. The text face's figures are tabular by default, so prices and percentages line up in a table and a total sits under its column; the display face has tabular figures on request.

## Layout

A 12-column grid, 1120 px wide with 24 px gutters; prose keeps to about 68 characters a line (eight columns). A deck is 16:9 and holds one idea a slide: at most three cards in a row or one chart. A sheet for paper is US Letter with 0.75 in margins, set in one pair of size properties beside its `@page` rule.

Spacing is generous, so the frost has room: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 48 px. A slide or a section opens with a kicker, a headline and a lede, then lg before its content; cards in a row are separated by lg; a stat sits above its caption with xs between. On a phone at 320 px, margins fall to md, rows of cards stack and the display sizes step down one level.

## Elevation & Depth

By night, depth is light, not shadow: a raised panel is the surface-variant at 88 % over whatever is behind it, blurred by 14 px, with a hairline of starlight at its edge. By day, a panel is the surface at 88 % with a plain shadow from one light above, in the night ink. Nothing is lit in colour.

The **glow** is a soft, near-white halo, about 18 px wide, used by night on one figure a page: the stat a reader should remember, the amount due. By day there is none, as there is no glow in daylight. It is never used on body text.

The page behind a deck's slides or an invoice's sheet is the **surface gradient**: the surface-variant with green and teal light pooling faintly in the top corners. Print drops every shadow, the frost and the glow; gradients print as drawn, on covers only.

## Shapes

Soft corners: sm 6 px for code and badges, md 12 px for buttons, callouts and inputs, lg 20 px for cards, frosted panels and slides, full only for badges and avatars. Rules are hairlines of the outline colour.

The **pattern** is the aurora sky: on a 1600 by 1000 px tile, the aurora band across its top with faint vertical rays, over a still starfield of uneven near-white points and four-point stars. By day the band is a soft green wash on a light cover and the stars vanish; by night both show. It is transparent along its top and bottom edges and even along its sides, so it repeats without a seam, and its band sits behind a cover's top, never behind running text. The **ornament** is a line of light: it fades in green, passes through a four-point star and fades out in teal.

## Motion & Micro-interaction

Motion is one rise into focus. A section, card or slide comes in with `--motion-enter`: from 12 px below, blurred by 4 px and transparent, to its place in 560 ms on an ease that decelerates hard. Nothing drifts, loops or moves after that: the sky is still (`--motion-ambient` is `none`).

Interface feedback uses the motion tokens: state changes in 120 ms, a surface entering in 320 ms, one leaving in 200 ms. Print shows the page at rest, and a reader who asks for reduced motion sees no entrance, with every duration zero.

## Voice & Content Strategy

Nightglow writes like a good launch post from a team that ships: specific, confident, and measured in numbers. `VOICE.md` holds the detail:

- **Tone:** optimistic and exact. Excitement comes from what changed, never from adjectives.
- **Claims:** a number and a comparison: "Setup in 4 minutes, down from 40."
- **Headlines:** sentence case, one idea, under eight words on a slide.
- **Versions and dates:** `v2.4`, November 24, 2026; times in UTC for a release.
- **Product names:** as the product writes them, never in capitals for emphasis.

## Components

- **Buttons:** green `button-primary` and teal `button-secondary`, label-lg, md corners, 44 px high. One primary action per slide or section.
- **Link:** green in the body size, underlined. Luminous green by night.
- **Card:** a frosted panel: the raised surface, the outline as a hairline edge, lg corners, `--shadow-2`. On a slide, up to three in a row.
- **Callout:** surface-variant with md corners, for a note, a limitation or a "what's new".
- **Table:** `table-header` in label-md on surface-variant, hairline rows, numbers right-aligned in the text face's tabular figures.
- **Divider:** the outline hairline, or the ornament between major parts.
- **Caption:** body-sm in on-surface-variant, for a chart's source or a screenshot's note.
- **Badge:** the mono label-sm in green on surface-variant, full corners, for a version or a status such as Beta.
- **Status done:** label-md in teal, beside Shipped or Live.
- **Highlight:** label-md in star gold, for New.
- **Icon:** neutral, line-drawn, at text size.
- **Error text:** error colour with what failed and what to do.
- **Code:** the mono on surface-variant, sm corners inline.

## Do's and Don'ts

- Do keep the aurora for covers: a title slide's band, a divider, a header band, a screen's title bar.
- Do give each slide one idea and each page at most one glowing figure.
- Do check a deck in both schemes; the dark scheme is the one this design is drawn for.
- Do write every claim as a number and a comparison.
- Do keep frost to two panels a screen, and never under running text that is not on the panel itself.
- Don't put body text on the aurora; a heading, a kicker or a short line at most.
- Don't add a second glow, a coloured glow, a neon outline or a gradient on text.
- Don't animate anything that is not arriving, and never loop.
- Don't use the star gold for more than one or two highlights a page.
- Don't say "revolutionary", "next-gen", "seamless" or "game-changing".

## Decisions

- Drawn for the dark first: launch decks are shown on screens in dim rooms and read on phones at night (Purpose), so the night sky `#08101c` is the ground the design was made on, and the light scheme is the same design by day, kept for paper.
- The calling card is the aurora band in `--gradient-brand`. A real sky is a material, so its stops are the colours of the northern lights, green `#1a7f51` into teal `#017272` over a night of `#0a1d29` to `#040913`: about 37° of hue between its saturated stops, and no violet. By night the band becomes the light itself, luminous curtains of green into teal with faint vertical rays, falling into a low-chroma dusk blue, and carries the night ink.
- It replaces a violet-to-blue aurora, the gradient generators reach for first (D-15), with the sky the design is named for.
- Sora over Funnel Sans: Sora's wide, even geometry gives a launch claim presence at 57 px without the face every launch page wore last season, Space Grotesk, which it replaces (D-22). Funnel Sans replaces Manrope as the text face because it has a true italic, so emphasis is never faked (D-20, D-29), and tabular figures by default, so a price table lines up (D-28).
- JetBrains Mono for code and the small kicker only: a launch for a technical product names versions and commands, and the mono is that voice (D-27).
- Aurora green `#00745d` as the one accent, kept to links, one action and a figure; teal and star gold are the sky's second and third colours, each held to a job.
- `--glow` is a soft, near-white halo by night and none by day: the old coloured glow muddied on paper and halved nearby contrast (D-16), and a white one reads as starlight on the one figure that earns it.
- `--surface-raised` and `--backdrop` frost a panel at 88 % so text on it keeps its contrast, at most two a screen (D-40).
- `--shadow-1` to `--shadow-3` come from one light: by day plain shadows in the night ink, by night a hairline of starlight and a dark fall, never a coloured halo (D-41).
- `--pattern` carries the aurora band to covers the brand ground does not reach, such as a deck's title slide, and adds a still starfield in near-white that shows only on a dark ground; it has its own file by night, in luminous tones.
- `--ornament` is a line of light in green and teal, with its own file by night, because an image cannot read the scheme's colours.
- `--logo`, `--logo-dark` and `--logo-on-primary` give the orbit in deep tones by day, luminous by night, in white on the night-sky cover and in ink on the luminous one.
- `--motion-enter` is one 560 ms rise into focus, within the 700 ms a slide may take (motion 2), and `--motion-ambient` is `none`: the old starfield drifted for ever, and a document has no way to pause it (D-43).
- Rejected: a light, airy launch page, white ground with a single green accent and a rounded sans. Friendly, but it is what every product page looks like, and it throws away the night this design is for.
- Rejected: an immersed neon night, a black ground with glowing type and outlines in several colours. Striking for a second, then loud, and it fails on paper and beside body text.
