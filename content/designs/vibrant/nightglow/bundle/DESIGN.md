---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Nightglow
description: Aurora gradients, frosted glass and a soft glow, drawn for the dark first. For startup pitch decks, launches and product docs.
colors:
  primary: "#5a3ef0"
  on-primary: "#ffffff"
  secondary: "#0a7c8a"
  on-secondary: "#ffffff"
  tertiary: "#b5246f"
  neutral: "#737a96"
  surface: "#f7f7fc"
  on-surface: "#0e1124"
  surface-variant: "#ecedf8"
  on-surface-variant: "#4a4f6e"
  outline: "#d4d7ea"
  error: "#c22a35"
  dark:
    primary: "#aa9cff"
    on-primary: "#0b0b1e"
    secondary: "#5fe0d0"
    on-secondary: "#062421"
    tertiary: "#ff9fd2"
    neutral: "#8188a8"
    surface: "#090b17"
    on-surface: "#eceeff"
    surface-variant: "#131729"
    on-surface-variant: "#a9afd2"
    outline: "#272c4a"
    error: "#ff8f96"
typography:
  display-lg:
    fontFamily: Bikeshed Nightglow Display, sans-serif
    fontSize: 58px
    fontWeight: 700
    lineHeight: 1.02
    letterSpacing: -0.035em
  display-md:
    fontFamily: Bikeshed Nightglow Display, sans-serif
    fontSize: 46px
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: -0.03em
  display-sm:
    fontFamily: Bikeshed Nightglow Display, sans-serif
    fontSize: 38px
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: -0.025em
  headline-lg:
    fontFamily: Bikeshed Nightglow Display, sans-serif
    fontSize: 32px
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Bikeshed Nightglow Display, sans-serif
    fontSize: 25px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: -0.015em
  headline-sm:
    fontFamily: Bikeshed Nightglow Display, sans-serif
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: -0.01em
  title-lg:
    fontFamily: Bikeshed Nightglow Display, sans-serif
    fontSize: 19px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: -0.005em
  title-md:
    fontFamily: Bikeshed Nightglow Text, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Nightglow Text, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.005em
  body-lg:
    fontFamily: Bikeshed Nightglow Text, sans-serif
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.65
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Nightglow Text, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.65
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Nightglow Text, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Nightglow Text, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.01em
  label-md:
    fontFamily: Bikeshed Nightglow Text, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.02em
  label-sm:
    fontFamily: Bikeshed Nightglow Mono, monospace
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: 0.06em
  code-md:
    fontFamily: Bikeshed Nightglow Mono, monospace
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  code-sm:
    fontFamily: Bikeshed Nightglow Mono, monospace
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
rounded:
  sm: 6px
  md: 12px
  lg: 22px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 28px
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
    rounded: "{rounded.full}"
    padding: 14px
    height: 44px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.full}"
    padding: 14px
    height: 44px
  link:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.body-md}"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.lg}"
    padding: 24px
  callout:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 16px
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

Nightglow is a product launch at night: a deep indigo sky, an aurora of violet, teal and magenta across the brand ground, frosted-glass panels in front of it and one soft glow on the number that matters. It is drawn for the dark scheme first, and its light scheme is the same light seen by day: a pale, cool page with the aurora kept for bands and headers.

Use it for documents that announce something and want to feel current: a startup's pitch deck, a launch plan, a product requirements document, release notes, a product page written as a document, an investor update with momentum to show. For a document a reader prints and files, or one that must look sober, Classic or Plain serve better.

Three faces share the work. Bikeshed Nightglow Display, a renamed subset of Space Grotesk, sets headlines with tight tracking and a slightly technical edge. Bikeshed Nightglow Text, a renamed subset of Manrope, sets everything that is read. Bikeshed Nightglow Mono, a renamed subset of JetBrains Mono, sets code, version numbers and the small mono labels above a heading.

The sample logo is an abstract orbit: a three-quarter ring in the aurora's colours and a small star in its gap. It carries no letters, so it never contradicts the name a document gives its company; a team replaces it with its own mark.

## Colors

The palette is an aurora: violet leads, teal answers, magenta is the rare third. In the dark scheme each colour is lifted to a luminous version of itself, so it reads as light on a night sky rather than paint on paper.

- **Primary, electric violet `#5a3ef0`:** links, the main action, the aurora's core, a stat's figure. In the dark scheme it becomes lavender `#aa9cff`.
- **On-primary, white:** text on primary and on the aurora. In the dark scheme the aurora is luminous, so text on it is the night ink `#0b0b1e`.
- **Secondary, deep teal `#0a7c8a`:** the aurora's second colour, a second action, a result that shipped. Dark: `#5fe0d0`.
- **Tertiary, magenta `#b5246f`:** a highlight, a new feature's tag, the aurora's warm edge. Once or twice a page. Dark: `#ff9fd2`.
- **Neutral `#737a96`:** list markers, chart axes and icons.
- **Surface `#f7f7fc` and on-surface `#0e1124`:** a cool off-white page and an indigo-black ink. Dark: the night sky `#090b17` and a lavender-white `#eceeff`.
- **Surface-variant `#ecedf8` and on-surface-variant `#4a4f6e`:** code, table headers and quiet panels; secondary text, captions and timestamps. Dark: `#131729` and `#a9afd2`.
- **Outline `#d4d7ea`:** hairlines and the edge of a glass panel. Dark: `#272c4a`.
- **Error `#c22a35`:** errors and blocked items, always with the word. Dark: `#ff8f96`.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 17.5:1 | 17.0:1 |
| on-surface-variant on surface | 7.5:1 | 9.1:1 |
| primary on surface (links) | 5.8:1 | 8.3:1 |
| on-primary on primary | 6.2:1 | 8.2:1 |
| on-secondary on secondary | 4.9:1 | 10.2:1 |
| error on surface | 5.4:1 | 9.0:1 |

Every colour in the aurora keeps at least 4.5:1 with the text drawn over it, in both schemes, so a headline on the brand ground stays legible wherever the gradient puts it.

## Typography

- **Display, 58, 46 and 38 px:** a deck's title, a launch's one big claim, a stat. Space Grotesk at 700 with tracking pulled in to −0.035 em, because a geometric display face set loose looks unfinished.
- **Headline, 32, 25 and 20 px at 600:** a slide's or section's heading. Short, a single line where it can be.
- **Title, 19 px in the display face, then 16 and 14 px in the text face at 700:** a card's heading, a feature's name, a table's caption.
- **Body, 18, 16 and 14 px at 400:** 16 px at 1.65 is the reading size; 18 px for a slide's body and the lede under a headline; 14 px for notes, sources and dense tables.
- **Label, 14 and 13 px in the text face at 600, and 12 px in the mono at 500, tracked to 0.06 em:** table headers, buttons and field names in the first two; the small mono kicker above a heading ("v2.4 · Launch") in the third.
- **Code, 14 and 13 px:** the mono, for commands, ids and version strings.

The display and text faces have proportional figures by default and tabular figures on request, so a price in a headline sits naturally and a column of numbers lines up with `font-variant-numeric: tabular-nums`. The mono's figures are always tabular.

## Layout

Spacing is generous so the glass has room to breathe: xs 4 px, sm 8 px, md 16 px, lg 28 px, xl 48 px. A slide or a section opens with a kicker, a headline and a lede, then lg before its content. Cards in a row are separated by lg; a stat sits above its caption with xs between.

Keep prose to about 68 characters a line. Decks are 16:9; a slide holds one idea, at most three cards or one chart. On a phone at 320 px, margins fall to md, rows of cards stack, and the display sizes step down.

## Elevation & Depth

Depth is light, not shadow. Raised panels are frosted glass: the surface (by night, the surface-variant) at 84 % over whatever is behind it, blurred by 16 px and saturated by 1.6, so the aurora shows through as a soft wash. In the light scheme the shadows are cast in the brand's violet, faint and long (`--shadow-2` is a 40 px blur pulled 16 px in); in the dark scheme a panel gets a hairline of lavender light at its edge and a halo of violet beneath it, as if lit from below.

The **glow** is a violet halo, about 20 px wide, used on one figure per page: the stat a reader should remember, the amount due. It is never used on body text.

The page behind a deck's slides or an invoice's sheet is the **surface gradient**: the surface-variant with violet and teal light pooling in the top corners. Print drops every shadow, the glass blur and the glow; gradients and the pattern print as drawn.

## Shapes

Soft, modern corners: sm 6 px for code and badges, md 12 px for callouts and inputs, lg 22 px for cards, glass panels and slides, full for buttons, pills and avatars. Rules are hairlines of the outline colour.

The **pattern** is a sparse starfield: uneven dots of lavender light at a few sizes and two four-point sparkles, on a 240 px tile, faint enough to sit behind text and the same file on either ground. The **ornament** is a line of light: it fades in from nothing, passes through a four-point spark and fades out in teal.

## Motion & Micro-interaction

Motion is a slow rise into focus. A section, card or slide comes in with `--motion-enter`: from 14 px below, slightly scaled down, blurred by 6 px and transparent, to its place in 640 ms on an ease that decelerates hard (`cubic-bezier(0.16, 1, 0.3, 1)`). The starfield drifts with `--motion-ambient`, one tile every 60 seconds, behind a title slide and the design's own specimen; it is too faint and too slow to pull the eye from a headline.

Interface feedback uses the motion tokens: state changes in 120 ms, a surface entering in 320 ms, one leaving in 200 ms. All motion is on screen only: print shows the page at rest, and a reader who asks for reduced motion sees no entrance and no drift, with every duration zero.

## Voice & Content Strategy

Nightglow writes like a good launch post from a team that ships: specific, confident, and measured in numbers. `VOICE.md` holds the detail:

- **Tone:** optimistic and exact. Excitement comes from what changed, never from adjectives.
- **Claims:** a number and a comparison: "Setup in 4 minutes, down from 40."
- **Headlines:** sentence case, one idea, under eight words on a slide.
- **Versions and dates:** `v2.4`, 24 November 2026; times in UTC for a release.
- **Product names:** as the product writes them, never in capitals for emphasis.

## Components

- **Buttons:** violet `button-primary` and teal `button-secondary`, label-lg, full corners, 44 px high. One primary action per slide or section.
- **Link:** violet in the body size, underlined. Lavender in the dark scheme.
- **Card:** a glass panel: the raised surface, the outline as a hairline edge, lg corners, `--shadow-2`. On a slide, up to three in a row.
- **Callout:** surface-variant with md corners, for a note, a limitation or a "what's new".
- **Table:** `table-header` in label-md on surface-variant, hairline rows, numbers right-aligned in tabular figures.
- **Divider:** the outline hairline, or the ornament between major parts.
- **Caption:** body-sm in on-surface-variant, for a chart's source or a screenshot's note.
- **Badge:** the mono label-sm in violet on surface-variant, full corners, for a version or a status such as Beta.
- **Status done:** label-md in teal, beside Shipped or Live.
- **Highlight:** label-md in magenta, for New.
- **Icon:** neutral, line-drawn, at text size.
- **Error text:** error colour with what failed and what to do.
- **Code:** the mono on surface-variant, sm corners inline.

## Do's and Don'ts

- Do keep the aurora for brand grounds: a title slide, a header band, an avatar, a screen's title bar.
- Do give each slide one idea and each page at most one glowing figure.
- Do put text on glass only where the panel is at least 84 % surface, as the raised surface is.
- Do check a deck in both schemes; the dark scheme is the one this design is drawn for.
- Do write every claim as a number and a comparison.
- Don't put body text directly on the aurora; use a heading, a kicker or a short line at most.
- Don't add a second glow, a neon outline or a gradient on text.
- Don't animate anything that is not entering, and keep the starfield's drift behind titles, never behind body text.
- Don't use the magenta for more than one or two highlights a page.
- Don't say "revolutionary", "next-gen", "seamless" or "game-changing".
