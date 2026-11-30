---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Nightglow
description: Drawn for the dark first. Every cover is a night sky with a northern-lights curtain of green into teal across its top, by day and by night, and the same light falls along the top of the desk under every sheet. Frosted panels and one soft white glow by night. For launch decks, product announcements and launch-night programmes.
colors:
  primary: "#00634c"
  on-primary: "#ffffff"
  secondary: "#083f4c"
  on-secondary: "#ffffff"
  tertiary: "#93691f"
  neutral: "#72838d"
  surface: "#f1f9f8"
  on-surface: "#121920"
  surface-variant: "#e5f0f0"
  on-surface-variant: "#455864"
  outline: "#c6d8da"
  error: "#ba2b2e"
  band: "#00324a"
  on-band: "#ffffff"
  dark:
    primary: "#5fd3a0"
    on-primary: "#08101c"
    secondary: "#3c9fa3"
    on-secondary: "#08101c"
    tertiary: "#f3dca8"
    neutral: "#728391"
    surface: "#08101c"
    on-surface: "#e4eff2"
    surface-variant: "#0f1a28"
    on-surface-variant: "#a8bfca"
    outline: "#253444"
    error: "#f98e8b"
    band: "#00324a"
    on-band: "#ffffff"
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

**Purpose.** For the people a launch is for, investors, customers and the team, watching a launch deck in a dim room, reading the product announcement on a phone that evening, or holding the programme for the launch night itself. The first second should feel like stepping outside and seeing the northern lights: quiet, then bright.

**Temperament.** Density 2, tempo 2, motion 2. Room for one idea per slide, a clear jump from a big claim to the reading size, and one rise into focus as a section or slide arrives.

**Stance.** Bold: on covers, title slides and mastheads the night sky carries whole sections, green into teal over deep night, in either scheme; inside a document colour returns to links, one action and, by night, the glow.

**Calling card.** The aurora over a night sky: a curtain of green into teal, brightest at its lower edge and folded by darker rays, over the sky's deep blue `#00324a`. It fills every cover, carried by `--gradient-brand`, the same by day and by night, and its light falls along the top of the desk every sheet and slide lies on, carried by `--gradient-surface`.

Nightglow is drawn for the dark scheme first. By night the page is a deep blue-black, panels are frosted, the one number that matters has a soft white glow, and every cover is the night sky itself. Its light scheme is the same design seen by day, for print and for readers who prefer it: a pale, cool page around the same night-sky covers, which is how a launch deck looks when the room's lights are up.

Three faces share the work. Bikeshed Nightglow Display, a renamed subset of Sora, sets headlines: a wide, open geometric face with even curves, tracked in at size. Bikeshed Nightglow Text, a renamed subset of Funnel Sans, sets everything read, with a true italic and tabular figures. Bikeshed Nightglow Mono, a renamed subset of JetBrains Mono, sets code, version numbers and the small kicker above a heading.

The sample logo is a long, low horizon glowing from aurora green into teal, more than six times as wide as it rises, with the ornament's four-pointed spark in star gold high above its far end, as the sky looks from a dark field. It carries no letters, so it never contradicts the name a document gives its company; a team replaces it with its own mark.

## Colors

The palette is a sky: aurora green leads, teal answers, and a pale star gold is the rare third. By night each colour is lifted to a luminous version of itself, so it reads as light against the dark rather than paint on paper.

- **Primary, aurora green `#00634c`:** links, the main action, a stat's figure. By night it becomes the luminous `#5fd3a0`.
- **On-primary, white:** text on primary. By night the primary is luminous, so text on it is the night ink `#08101c`.
- **Band, night sky `#00324a`, and on-band white:** the ground of every cover, title slide and masthead, in both schemes; the aurora is drawn over it, and white type keeps at least 5:1 on its brightest green and 13.5:1 on the sky.
- **Secondary, deep teal `#083f4c`:** a second action, a result that shipped, the second series of a chart. By night `#3c9fa3`.
- **Tertiary, star gold `#93691f`:** a new feature's tag, the star in the mark. Once or twice a page. By night `#f3dca8`.
- **Neutral `#72838d`:** list markers, chart axes and icons.
- **Surface `#f1f9f8` and on-surface `#121920`:** by day a cool, faintly green-tinted page and a blue-black ink. By night the sky `#08101c` and a starlight white `#e4eff2`, kept short of pure white.
- **Surface-variant `#e5f0f0` and on-surface-variant `#455864`:** code, table headers and quiet panels; secondary text, captions and timestamps. By night `#0f1a28` and `#a8bfca`.
- **Outline `#c6d8da`:** hairlines and the edge of a frosted panel. By night `#253444`.
- **Error `#ba2b2e`:** errors and blocked items, always with the word. By night `#f98e8b`.

For charts, use green, teal, gold and the neutral, then dashed lines for a fifth series, each at least 3:1 on the page. The first three sit at three lightnesses, the teal darkest, the green between and the gold lightest by day, and by night the teal lowest and the gold highest again, so bars side by side stay apart without colour vision and on a greyscale printout. A quantity is a ramp of green from the outline colour to the primary.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 16.6:1 | 16.3:1 |
| on-surface-variant on surface | 6.9:1 | 10.0:1 |
| primary on surface (links) | 6.8:1 | 10.3:1 |
| on-primary on primary | 7.3:1 | 10.3:1 |
| on-band on band | 13.5:1 | 13.5:1 |
| on-secondary on secondary | 11.5:1 | 6.1:1 |
| error on surface | 5.7:1 | 8.4:1 |

Every stop of the aurora keeps at least 4.5:1 with the white type drawn over it, in either scheme: its brightest green is `#1a7f51` (5.0:1) and its sky `#00324a` (13.5:1). The folds only darken it.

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

By night, depth is light, not shadow: a raised panel is the surface-variant at 88 % over whatever is behind it, blurred by 14 px, with a hairline of starlight at its edge, and the page behind a deck's slides is the darker surface. By day, a panel is the page itself, opaque, with a plain shadow from one light above, in the night ink; frost over a pale page only turns it grey. Nothing is lit in colour, and nothing casts a black shadow by night.

The **glow** is a soft, near-white halo round the letters of one figure a page, 18 px wide at a fifth of its strength, used by night only: the stat a reader should remember, the amount due. By day there is none, as there is no glow in daylight. It is never used on body text.

The page behind a deck's slides or an invoice's sheet is the **surface gradient**: by day the surface-variant, by night the surface, with the aurora's light falling along its top, green to the left and teal to the right, so the margin round an invoice carries the sky the cover is made of. Print drops every shadow, the frost, the glow and the desk; gradients print as drawn, on covers only.

## Shapes

Soft corners: sm 6 px for code and badges, md 12 px for buttons, callouts and inputs, lg 20 px for cards, frosted panels and slides, full only for badges and avatars. Rules are hairlines of the outline colour.

Nightglow has no **pattern**: the aurora and the folds of its curtain live in `--gradient-brand`, so nothing is laid over a page, a panel or a word. The **ornament** is a shooting star under a section title: the four-pointed spark trailing a long tapering tail, more than 160 px of it on the design page. It is drawn in two tones, a deep green edge that holds on the pale page and a bright core and near-white spark that glow on the night page and the night sky, so one file reads on every ground. It stands alone, with no rule either side of it.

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
- **Card:** the raised surface, opaque by day with `--shadow-2`, frosted by night with `--shadow-2` as its hairline edge, lg corners. On a slide, up to three in a row.
- **Callout:** surface-variant with md corners, for a note, a limitation or a "what's new".
- **Table:** `table-header` in label-md on surface-variant, hairline rows, numbers right-aligned in the text face's tabular figures.
- **Divider:** the outline hairline between parts; the shooting star only under a section title.
- **Caption:** body-sm in on-surface-variant, for a chart's source or a screenshot's note.
- **Badge:** the mono label-sm in green on surface-variant, full corners, for a version or a status such as Beta.
- **Status done:** label-md in teal, beside Shipped or Live.
- **Highlight:** label-md in star gold, for New.
- **Icon:** neutral, line-drawn, at text size.
- **Error text:** error colour with what failed and what to do.
- **Code:** the mono on surface-variant, sm corners inline.

## Do's and Don'ts

- Do keep the aurora for covers and the desk: a title slide, a closing slide, a social post, a masthead, the top of the page round a sheet; a section slide shows it only as the band's edge down its side, with the shooting star under its title.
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

- Drawn for the dark first: launch decks are shown on screens in dim rooms and announcements are read on phones at night (Purpose), so the night sky is the ground the design was made on, and the light scheme is the same design by day, kept for paper.
- The calling card is the aurora over the night sky in `--gradient-brand`. A real sky is a material, so its stops are the colours of the northern lights, green `#1a7f51` into teal `#017272` over the sky's blue `#00324a`: about 37° of hue between its saturated stops, and no violet (D-15).
- The cover is the same night sky in both schemes, with white type: a sky at night is dark, the aurora reads as light only against it, and a pale cover would be the brightest thing in a dim room (Purpose, D-17).
- The curtain is folded by darker rays that fan a few degrees apart, from about 92° to 100° across a cover, on an uneven period, and the sky below the curtain is laid over them, so they stop at its bright lower edge instead of running down the cover; because they only darken it, white type keeps its contrast wherever a fold falls.
- The aurora's light also falls along the top of `--gradient-surface`, the desk under every sheet and slide, so an invoice or a deck carries the sky even where no cover is drawn.
- Sora over Funnel Sans: Sora's wide, even geometry gives a launch claim presence at 57 px (D-22). Funnel Sans has a true italic, so emphasis is never faked (D-20, D-29), and tabular figures by default, so a price table lines up (D-28).
- JetBrains Mono for code and the small kicker only: a launch for a technical product names versions and commands, and the mono is that voice (D-27).
- Aurora green `#00634c` as the one accent, kept to links, one action and a figure; teal and star gold are the sky's second and third colours, each held to a job.
- Green `#00634c`, teal `#083f4c` and gold `#93691f` each sit at a lightness of their own, and by night `#5fd3a0`, `#3c9fa3` and `#f3dca8` do the same: a launch chart is read in a dim room and printed in grey, so its first three colours differ in lightness, not only in hue (D-19).
- `--glow` is one soft, near-white halo round a figure's letters by night, 18 px at a fifth of its strength, and none by day: starlight on the one number that earns it, never colour, which would muddy on paper and halve the contrast beside it (D-16).
- `--surface-raised` and `--backdrop` frost a panel at 88 % by night, so text on it keeps its contrast, at most two a screen (D-40). By day the panel is the opaque page and there is no backdrop, because frost over a pale page only turns it grey.
- `--shadow-1` to `--shadow-3` come from one light: by day plain shadows in the night ink, by night only a hairline of starlight round a panel lifted by lightness, never a coloured halo or a black drop shadow (D-17, D-41).
- `--pattern` is `none`: the aurora lives in the cover and the desk, and nothing is laid over a panel or a word (D-51).
- `--ornament` is a shooting star, a spark with a long tapering tail and no rule either side, in two tones: a deep green edge for the pale page and a bright core for the night, so one drawing serves a deck's section slides by day and by night and holds at 3:1 on both.
- `--logo`, `--logo-dark` and `--logo-on-primary` give the horizon and its spark in the sky's green and teal with a gold spark on the page by day, luminous on the night page, and in white with a pale gold spark on the night-sky cover in either scheme. A long, low horizon under one star is what the reader sees on the night this design is named for, and the spark is the ornament's own (D-45).
- `--gradient-accent` is the same curtain leaning to its teal reach, for a social post, so a post in a feed carries the aurora as a cover does, the same in both schemes.
- `--motion-enter` is one 560 ms rise into focus, within the 700 ms a slide may take (motion 2), and `--motion-ambient` is `none`: the sky is still, and a document has no way to pause anything that moves (D-43).
- Rejected: a light, airy launch page, white ground with a single green accent and a rounded sans. Friendly, but it is what every product page looks like, and it throws away the night this design is for.
- Rejected: an immersed neon night, a black ground with glowing type and outlines in several colours. Striking for a second, then loud, and it fails on paper and beside body text.
