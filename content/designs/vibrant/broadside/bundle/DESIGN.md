---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Broadside
description: Oversized condensed capitals, saturated blocks of red and cobalt on newsprint, a hard grid and hard shadows. For case studies, announcements and one-pagers.
colors:
  primary: "#c42a1b"
  on-primary: "#ffffff"
  secondary: "#1f3fcf"
  on-secondary: "#ffffff"
  tertiary: "#0d6b47"
  neutral: "#7a7466"
  surface: "#f5f0e6"
  on-surface: "#151310"
  surface-variant: "#ebe3d2"
  on-surface-variant: "#4d4840"
  outline: "#b9b09d"
  error: "#b3261e"
  dark:
    primary: "#ff6a52"
    on-primary: "#131211"
    secondary: "#8fa5ff"
    on-secondary: "#131211"
    tertiary: "#5fd3a0"
    neutral: "#8f8879"
    surface: "#131211"
    on-surface: "#f5f0e6"
    surface-variant: "#1f1d1a"
    on-surface-variant: "#c9c1b2"
    outline: "#4a453d"
    error: "#ff8b80"
typography:
  display-lg:
    fontFamily: Bikeshed Broadside Display, sans-serif
    fontSize: 72px
    fontWeight: 900
    lineHeight: 0.92
    letterSpacing: 0em
  display-md:
    fontFamily: Bikeshed Broadside Display, sans-serif
    fontSize: 60px
    fontWeight: 900
    lineHeight: 0.95
    letterSpacing: 0em
  display-sm:
    fontFamily: Bikeshed Broadside Display, sans-serif
    fontSize: 48px
    fontWeight: 800
    lineHeight: 1
    letterSpacing: 0.005em
  headline-lg:
    fontFamily: Bikeshed Broadside Display, sans-serif
    fontSize: 42px
    fontWeight: 800
    lineHeight: 1.02
    letterSpacing: 0.005em
  headline-md:
    fontFamily: Bikeshed Broadside Text, sans-serif
    fontSize: 27px
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: -0.015em
  headline-sm:
    fontFamily: Bikeshed Broadside Text, sans-serif
    fontSize: 21px
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: -0.01em
  title-lg:
    fontFamily: Bikeshed Broadside Text, sans-serif
    fontSize: 19px
    fontWeight: 800
    lineHeight: 1.25
    letterSpacing: -0.005em
  title-md:
    fontFamily: Bikeshed Broadside Text, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Broadside Text, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Broadside Text, sans-serif
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: -0.005em
  body-md:
    fontFamily: Bikeshed Broadside Text, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Broadside Text, sans-serif
    fontSize: 14.5px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Broadside Text, sans-serif
    fontSize: 14px
    fontWeight: 800
    lineHeight: 1.3
    letterSpacing: 0.04em
  label-md:
    fontFamily: Bikeshed Broadside Text, sans-serif
    fontSize: 13px
    fontWeight: 800
    lineHeight: 1.3
    letterSpacing: 0.05em
  label-sm:
    fontFamily: Bikeshed Broadside Text, sans-serif
    fontSize: 12px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.08em
  code-md:
    fontFamily: ui-monospace, monospace
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
rounded:
  sm: 0px
  md: 0px
  lg: 0px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 32px
  xl: 56px
motion:
  state-change:
    duration: 90ms
    timingFunction: cubic-bezier(0.3, 0, 0, 1)
  surface-enter:
    duration: 240ms
    timingFunction: cubic-bezier(0.2, 0.8, 0.2, 1)
  surface-exit:
    duration: 160ms
    timingFunction: cubic-bezier(0.4, 0, 1, 1)
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.sm}"
    padding: 14px
    height: 44px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.sm}"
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
  block-red:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.display-sm}"
    padding: 32px
  block-cobalt:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.display-sm}"
    padding: 32px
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
    backgroundColor: "{colors.on-surface}"
    textColor: "{colors.surface}"
    typography: "{typography.label-sm}"
  caption:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.body-sm}"
  badge:
    backgroundColor: "{colors.on-surface}"
    textColor: "{colors.surface}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: 4px
  status-done:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.tertiary}"
    typography: "{typography.label-md}"
  icon:
    textColor: "{colors.neutral}"
  rule:
    backgroundColor: "{colors.outline}"
    textColor: "{colors.on-surface}"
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

Broadside is the poster on the wall outside the hall: condensed capitals as tall as the page allows, a block of signal red and a block of cobalt meeting on a hard edge, black rules on warm newsprint, and shadows that are not soft at all but printed blocks set off by a few pixels. It is loud on purpose and orderly underneath: every element sits on a strict grid, and the colour comes in large flat areas rather than in many small accents.

Use it for documents that have to stop someone: a case study with one headline number, an announcement, a one-pager handed out at an event, a launch's press page, a manifesto or a programme. It is the wrong choice for a long report, a contract or anything read for an hour; Editorial and Plain suit those.

Two widths of one family carry it. Bikeshed Broadside Display is Archivo at its extra condensed width, at 800 and 900, for display and the larger headlines, always in capitals on a title. Bikeshed Broadside Text is Archivo at its normal width, 400 to 800 with an italic, for everything that is read. One family in two widths keeps the poster coherent: the shouting and the explaining are the same voice.

The sample logo is a disc of red over a square of cobalt, their overlap printed yellow, as if two inks had crossed on the press. It has no letters, so it never fights the name a document carries.

## Colors

Three inks and paper, as a screen printer would mix them.

- **Primary, signal red `#c42a1b`:** the main colour block, links, kickers, the headline figure. In the dark scheme it brightens to a red-orange `#ff6a52`.
- **On-primary, white:** text on red. On the dark scheme's red-orange it is the ink `#131211`.
- **Secondary, cobalt `#1f3fcf`:** the second block, a secondary action, a pull quote's band. Dark: `#8fa5ff`.
- **Tertiary, racing green `#0d6b47`:** a result, a "done", a positive figure. Dark: `#5fd3a0`.
- **Neutral `#7a7466`:** markers and axes.
- **Surface `#f5f0e6` and on-surface `#151310`:** warm newsprint and a true ink black. Dark: the ink becomes the ground `#131211` and the newsprint the text.
- **Surface-variant `#ebe3d2` and on-surface-variant `#4d4840`:** a fact box, a table's band; captions, credits and dates. Dark: `#1f1d1a` and `#c9c1b2`.
- **Outline `#b9b09d`:** light grid lines between rows. Heavy rules are drawn in on-surface, the ink itself.
- **Error `#b3261e`:** errors, always with the word. Dark: `#ff8b80`.
- **The fourth ink, a press yellow `#ffd23f`,** lives only in the effects: the offset under a headline figure and the overlap in the logo. It never carries text.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 16.3:1 | 16.5:1 |
| on-surface-variant on surface | 8.0:1 | 10.5:1 |
| primary on surface (links) | 5.0:1 | 6.6:1 |
| on-primary on primary | 5.7:1 | 6.6:1 |
| on-secondary on secondary | 7.9:1 | 8.0:1 |
| error on surface | 5.8:1 | 8.3:1 |

## Typography

- **Display, 72, 60 and 48 px:** extra condensed at 900 and 800, set solid (0.92 line height) and in capitals on titles. A deck's title (which a deck scales up again), a case study's headline number, a section opener. Never more than six words; at 72 px a nine-letter word still fits a phone's width.
- **Headline, 42 px in the condensed face at 800, then 27 and 21 px in the text face at 800:** a document's title in condensed capitals; section headings and a slide's lede in the normal width, mixed case, so a sentence-long heading stays easy to read.
- **Title, 19, 16 and 14 px in the text face at 800 and 700:** a card's heading, a speaker's name, a column head.
- **Body, 20, 17 and 14.5 px at 400:** 17 px at 1.55 for reading; 20 px for a standfirst or a slide's body; 14.5 px for captions and notes.
- **Label, 14, 13 and 12 px at 800 and 700, tracked 0.04 to 0.08 em:** kickers, table headers and badges. Bold and spaced, the way a poster sets its small print.

Archivo's figures are near-tabular at every width and fully tabular with `tabular-nums`, so a headline number and a results table both work without a second face. Code, rare here, uses the reader's monospace.

## Layout

A hard grid: twelve columns on a page, six on a slide, with lg (32 px) gutters. Blocks of colour span whole columns and meet edge to edge, never floating. Spacing is xs 4 px, sm 8 px, md 16 px, lg 32 px and xl 56 px; a section opener takes xl above and lg below.

Rules do structural work: a 2 px ink rule under a title and above a total, 1 px outline rules between rows. A section opener is a band: the ornament, a kicker, then a display headline in capitals. On a phone at 320 px, columns stack, display sizes step down two levels and the bands run full width.

## Elevation & Depth

Depth here is printed, not lit. A raised card or sheet carries a **hard shadow**: the ink itself, offset 3 px for a card (`--shadow-1`), 8 px for a page (`--shadow-2`), and a 12 px red offset for the one element that must lift off the page (`--shadow-3`). There is no blur anywhere and no glass. In the dark scheme the offset is the newsprint colour at 85 %, so a card still reads as a block set off the page.

The **glow** is not a glow: it is a press-yellow offset of 0.07 em under a headline figure or the amount due, the way a two-colour poster misregisters on purpose. It is used once a page.

Print drops every shadow and the offset; the colour blocks, the rules and the halftone pattern print as drawn.

## Shapes

Square. Every corner is 0 except a pill (`full`) for badges and avatars. Rules are 2 px (`--rule-weight`), solid.

The **pattern** is a halftone: ink dots on a 10 px grid at low strength, a light version for the dark scheme, for the texture of a printed block. The **ornament** is a marquee of three bold stars, for a section opener or a divider.

## Motion & Micro-interaction

Motion is a slap, not a drift. A block, card or slide arrives with `--motion-enter`: from 28 px to the left and transparent, into place in 480 ms on a fast-out ease, the way a poster is slapped flat on a wall. The halftone behind a title creeps sideways with `--motion-ambient`, like a ticker, one tile every two seconds.

Interface feedback is quick: 90 ms for a state change, 240 ms for something opening, 160 ms for something closing. All of it is screen only: print is still, and a reader who asks for reduced motion sees no entrance and no ticker.

## Voice & Content Strategy

Broadside writes headlines first and earns them in the body. `VOICE.md` has the detail:

- **Tone:** bold, direct, warm. Short sentences. A verb in every headline.
- **Headlines:** five words or fewer on a poster or slide; one number where there is one.
- **Proof:** every big claim gets a sourced fact in the line under it.
- **Case:** capitals only through the design's display case; never typed in capitals.
- **Numbers:** digits always; a headline figure is rounded honestly ("3×", "41%").

## Components

- **Buttons:** red `button-primary` and cobalt `button-secondary`, label-lg in tracked capitals, square, 44 px.
- **Link:** red, body size, underlined with a 2 px rule.
- **Card:** newsprint with a 2 px ink border, square corners and the 3 px hard shadow.
- **Colour blocks:** `block-red` and `block-cobalt`, display-sm in capitals on a full-bleed band; the hero of a case study or the opener of an announcement.
- **Callout:** surface-variant, square, for a fact box beside a story.
- **Table:** `table-header` in tracked label-md over a 2 px ink rule, 1 px outline rules between rows, tabular figures.
- **Divider:** the ink rule, 2 px, or the star ornament before a new section.
- **Caption:** body-sm in on-surface-variant, with a credit.
- **Badge:** label-sm in newsprint on an ink pill, for a category such as Case study.
- **Status done:** label-md in green.
- **Icon:** neutral, solid, square-ended.
- **Error text:** error colour with what went wrong.
- **Code:** the reader's monospace on surface-variant.

## Do's and Don'ts

- Do give each page or slide one display headline and let it be big.
- Do lay colour in blocks that span whole columns, and let red and cobalt meet on a hard edge.
- Do put a sourced fact directly under every big claim.
- Do keep body text in the normal-width face at 17 px or larger.
- Do check the dark scheme, where the blocks become luminous and the text on them dark.
- Don't set body text, captions or anything longer than a line in the condensed face.
- Don't round a corner, blur a shadow or add a gradient that fades.
- Don't put the press yellow behind text; it is an offset and an overlap, never a ground.
- Don't use more than two colour blocks on one screen.
- Don't type words in capitals; the display case does it, and a screen reader then reads words, not letters.
