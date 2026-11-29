---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Editorial
description: A long-read magazine on ivory paper. Large, finely drawn headlines over a calm reading serif, one oxblood ink, and a gilt printer's flower at the start of every section. For features, essays, case studies and research meant to be read to the end.
colors:
  primary: "#7b242e"
  on-primary: "#fbf6f0"
  secondary: "#1d2632"
  on-secondary: "#fbf6f0"
  tertiary: "#8c6223"
  neutral: "#91837c"
  surface: "#fbf6f0"
  on-surface: "#221817"
  surface-variant: "#f4ebe4"
  on-surface-variant: "#61514d"
  outline: "#e0d3cb"
  error: "#b6351b"
  band: "#5a1822"
  on-band: "#fbf6f0"
  dark:
    primary: "#ce8a85"
    on-primary: "#191211"
    secondary: "#71839a"
    on-secondary: "#191211"
    tertiary: "#e8cd98"
    neutral: "#8b7d77"
    surface: "#191211"
    on-surface: "#ede7df"
    surface-variant: "#241c1a"
    on-surface-variant: "#bfb1a8"
    outline: "#403532"
    error: "#fca07c"
    band: "#42171d"
    on-band: "#ede7df"
typography:
  display-lg:
    fontFamily: Bikeshed Editorial Display, Georgia, serif
    fontSize: 57px
    fontWeight: 400
    lineHeight: 1.06
    letterSpacing: -0.02em
  display-md:
    fontFamily: Bikeshed Editorial Display, Georgia, serif
    fontSize: 47px
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: -0.018em
  display-sm:
    fontFamily: Bikeshed Editorial Display, Georgia, serif
    fontSize: 39px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.015em
  headline-lg:
    fontFamily: Bikeshed Editorial Display, Georgia, serif
    fontSize: 33px
    fontWeight: 400
    lineHeight: 1.15
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Bikeshed Editorial Display, Georgia, serif
    fontSize: 27px
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: -0.008em
  headline-sm:
    fontFamily: Bikeshed Editorial Display, Georgia, serif
    fontSize: 23px
    fontWeight: 400
    lineHeight: 1.25
    letterSpacing: -0.005em
  title-lg:
    fontFamily: Bikeshed Editorial Text, Georgia, serif
    fontSize: 23px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Editorial Text, Georgia, serif
    fontSize: 19px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Editorial Text, Georgia, serif
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0.005em
  body-lg:
    fontFamily: Bikeshed Editorial Text, Georgia, serif
    fontSize: 23px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Editorial Text, Georgia, serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Editorial Text, Georgia, serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Editorial Text, Georgia, serif
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.04em
  label-md:
    fontFamily: Bikeshed Editorial Text, Georgia, serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.06em
  label-sm:
    fontFamily: Bikeshed Editorial Text, Georgia, serif
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.08em
  code-md:
    fontFamily: ui-monospace, monospace
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
rounded:
  sm: 2px
  md: 4px
  lg: 8px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 18px
  lg: 30px
  xl: 48px
motion:
  fast:
    duration: 120ms
    timingFunction: ease-out
  normal:
    duration: 240ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 8px
    height: 40px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 8px
    height: 40px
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
    textColor: "{colors.on-surface}"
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
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: 4px
  status-done:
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

**Purpose.** For readers who sit down with a long piece and mean to finish it: a magazine feature, an essay, a case study told as a story. The first second should feel like opening a well-printed quarterly, unhurried and sure of itself.

**Temperament.** Density 2, tempo 2, motion 1. Room around the text but no wasted page, a clear jump from a large headline to the reading size, and one fade when the page opens.

**Stance.** Marked: oxblood appears in a few places only, the section openers, links and one highlighted figure, with the fleuron in gilt, while the text stays in a warm near-black on ivory.

**Calling card.** A printer's ornament at every opening: an eight-petalled fleuron between two swelled rules, in gilt like the tooling on a cloth binding, carried by `--ornament`, under every opener's headline and at every break in the text.

Editorial is the long read. Its headlines are set in Bikeshed Editorial Display, a renamed subset of Libre Caslon Display, a Caslon drawn for large sizes, with the fine hairlines and bracketed serifs of an English book face. Its text is set in Bikeshed Editorial Text, a renamed subset of Newsreader, drawn for reading on screens, with a true italic for quotes and titles of works.

The furniture is a printer's and a binder's: a gilt flower between swelled rules at the parts of a story, a deep oxblood opener for a cover or a deck's title with the faint hatch of an engraved plate over it, and pages that sit on the desk with a soft shadow on screen. The sample logo is two quarter discs, oxblood and ink, meeting point to point like an opened folio, with an ochre dot; it has no letters, so it never contradicts the name a document carries.

## Colors

The page is ivory, like uncoated book paper, and the ink is a warm near-black that leans toward the oxblood. One accent leads the eye; a slate ink is held in reserve.

- **Primary, oxblood `#7b242e`:** links, a kicker above a headline, the one highlighted figure in a case study.
- **On-primary, paper `#fbf6f0`:** text on oxblood.
- **Band, binding oxblood `#5a1822`, and on-band paper `#fbf6f0`:** the opener's ground, a shade deeper than the accent, so an opener's headline is printed in the page's own paper colour.
- **Secondary, slate ink `#1d2632`:** a pull quote's rule, a secondary button, a social card, the second quarter of the mark.
- **Tertiary, ochre `#8c6223`:** a result the subject approved, a small distinction. Sparingly. Its lighter gilt, `#b3863f`, draws the fleuron.
- **Neutral `#91837c`:** list markers, chart gridlines, the rule between byline and date.
- **Surface `#fbf6f0` and on-surface `#221817`:** ivory paper and warm ink, softer than white and black for twenty minutes of reading.
- **Surface-variant `#f4ebe4` and on-surface-variant `#61514d`:** a sidebar, a fact box or a table header on the first; bylines, captions, credits and dates in the second.
- **Outline `#e0d3cb`:** hairlines between sections and around figures.
- **Error `#b6351b`:** an error on screen; in an article, a correction notice's heading. Brighter and warmer than the oxblood, and always with the word.

The dark scheme is a reading room at night: a warm near-black `#191211`, ink `#ede7df`, and the oxblood lifted to a claret `#ce8a85` with its chroma lowered by about a third, so links stay legible without glare. The opener does not follow the links: it stays a binding, a deeper oxblood `#4a1a20` falling to `#3a1419`, with paper-coloured type, and the gilt fleuron reads on it as it does by day. Print uses the light scheme, and the paper prints white because browsers drop backgrounds.

For charts, use oxblood, slate, ochre and the neutral, in that order, each at least 3:1 on the paper. The first three sit at three lightnesses (the slate darkest, the oxblood between and the ochre lightest by day; by night the slate `#71839a` lowest, the claret between and the gold `#e8cd98` highest), so bars side by side stay apart without colour vision and in grey. A quantity is a ramp of oxblood from the outline colour to the primary.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 16.1:1 | 15.1:1 |
| on-surface-variant on surface | 7.0:1 | 8.9:1 |
| primary on surface (links) | 9.2:1 | 6.7:1 |
| on-primary on primary | 9.2:1 | 6.7:1 |
| on-band on band | 12.3:1 | 12.4:1 |
| on-secondary on secondary | 14.2:1 | 4.8:1 |
| error on surface | 5.6:1 | 9.2:1 |

## Typography

Scale ratio 1.2, from a body size of 19 px: 16, 19, 23, 27, 33, 39, 47 and 57 px. A minor third gives the long read enough steps for a headline, a standfirst and three levels of heading without any two looking alike.

Two serifs with distinct jobs. Bikeshed Editorial Display has one weight, its regular, and sets display and headline roles only; its contrast is drawn for size, so it sets headings down to 23 px, and only a Markdown document's fourth-level heading takes it smaller, at 19 px. Bikeshed Editorial Text (weights 400 to 700, with italic) sets everything else.

- **Display, 57, 47 and 39 px at 400:** the article's headline and a case study's lead figure. Leading 1.06 to 1.1 and tracking pulled in by 0.015 to 0.02 em, because a large serif set loose looks unfinished.
- **Headline, 33, 27 and 23 px at 400:** section headings, tracked in slightly. Keep them short; a headline that wraps to three lines is a paragraph.
- **Title, 23, 19 and 16 px at 600 in the text face:** a sidebar's heading, a fact box, a pull quote's source.
- **Body, 23, 19 and 16 px at 400:** 19 px at 1.6 is the reading size, untracked; 23 px at 1.5 for the standfirst under a headline; 16 px for notes and captions.
- **Label, 16, 13 and 12 px at 600:** kickers, bylines and table headers, tracked 0.04 to 0.08 em; set a kicker in capitals only where it names a section.

In print, sizes are set in points at about two thirds of the screen: body is 12.5 pt and the smallest label 8 pt. Use the italic for pull quotes, titles of works and the occasional stressed word. The text face has lining figures that align in a table; the display face has old-style figures on request, which suit a single large number in a headline.

## Layout

A long read sits in one column of about 66 characters (roughly 680 px at 19 px), centred on a 12-column grid of 1040 px with 24 px gutters; figures, pull quotes and tables may break out to 10 columns, about 860 px. A sheet for paper is US Letter with 0.75 in margins, set in one pair of size properties beside its `@page` rule.

Spacing follows the line of text: xs 4 px, sm 8 px, md 18 px (about two thirds of a line), lg 30 px (one line of body text), xl 48 px. Paragraphs are separated by md; a section heading has lg above it; the headline block (kicker, headline, standfirst, byline) is followed by xl, then the fleuron.

On a phone at 320 px, margins fall to md, the display sizes step down one level and breakouts return to the text column.

## Elevation & Depth

On paper, flat, as print is. On screen, by day, a page-like document sits on the surface-variant like a page on a desk, with a soft paper shadow in the warm ink (`--shadow-2`: a 1 px contact shade and a 32 px fall pulled 16 px in); a card or a pull quote gets the faintest contact shade (`--shadow-1`). By night a shadow cannot be seen, so the desk (`--gradient-surface`) is darker than the page and the page's edge is a hairline ring. A sidebar or fact box is a surface-variant panel and a figure is framed by a hairline, never both. Print drops every shadow.

An **opener** is the brand band: oxblood a shade deeper than the accent, darkening like a cloth binding (`--gradient-brand`), with the hatch of an engraved plate (`--pattern`) over it, paper-coloured text, the mark and the gilt fleuron. Use it for a cover, a deck's title and closing slides, a report's part titles or the band at the top of an announcement, never behind body text. A deck's section slide is paper with the binding's edge down its side and the fleuron under its title.

## Shapes

Mostly square, as a magazine is: sm 2 px for badges, md 4 px for buttons and panels, lg 8 px for photographs and cards, full for an author's portrait only. Rules are hairlines, not boxes.

The **ornament** is the fleuron: a small eight-petalled flower between two swelled rules that thicken toward it and taper to a point, in gilt `#b3863f`, the colour of tooling on a cloth binding, which holds at 3:1 or more on ivory, on the oxblood band and on the night page, so one drawing serves all three. It goes under an opener's headline and in place of a plain rule between the parts of a long read. The **pattern** is the ground of an engraving: fine diagonal hatching in a warm grey, every line a hair at a fifth of its strength, so it gives an opener its texture and stays faint wherever a template lays it under a word. It is drawn on a 1600 by 1000 px tile, so no cover shows a repeat.

## Motion & Micro-interaction

Quiet. A page settles in once, with a 480 ms fade (`--motion-enter`), and nothing slides: a long read never moves its text about as the reader scrolls. Links change colour in 120 ms; a panel that opens takes 240 ms and settles. Print is still, and under reduced motion the fade and every duration are gone.

## Voice & Content Strategy

Editorial writes the way a good feature writer does: a story with a point, told in concrete detail. `VOICE.md` has the detail:

- **Tone:** warm, curious and clear. Confident, never breathless.
- **Lead:** start with a scene, or the most surprising true thing.
- **Evidence:** every number and quote is sourced; a quote is what the person said and approved.
- **Headlines:** sentence case, specific, no clickbait.
- **Numbers and dates:** words for one to nine in prose, digits for 10 and above and for all measurements; dates as November 24, 2026.

## Components

- **Buttons:** oxblood `button-primary` and slate `button-secondary`, label-lg, md corners. Rare in an article; at most one call to action at the end.
- **Link:** oxblood, body size, underlined.
- **Card:** paper with an outline and lg corners, for a related article or a contributor.
- **Callout:** a surface-variant fact box with md corners, for the numbers of a case study or a "what changes for you" summary.
- **Table:** `table-header` in label-md on surface-variant, hairline `divider` rules, lining figures in the text face.
- **Divider:** the fleuron between the parts of a story; the outline hairline under the byline.
- **Caption:** body-sm in on-surface-variant under every figure, with its credit.
- **Badge:** label-sm on surface-variant with full corners, for a category such as Essay or Case study.
- **Status done:** label-md in ochre, for a result the subject approved.
- **Icon:** neutral, sparing; an article rarely needs one.
- **Error text:** error colour, for a correction notice's heading and what was corrected.
- **Code:** the reader's monospace on surface-variant, for the rare command or formula.

## Do's and Don'ts

- Do open with a headline that says something specific, then a standfirst that says why it matters.
- Do give every figure a caption and a credit, and every quote a name.
- Do keep body text at 19 px or larger, at about 66 characters a line.
- Do use the fleuron once at each opener and once at each break between parts, always in its gilt.
- Don't set body text, captions or labels in the display face.
- Don't use the accent for more than links, a kicker and one highlighted figure.
- Don't turn the opener pale by night; it stays a deep binding with paper-coloured type.
- Don't publish a number or a quote the source has not approved.
- Don't slide or scale text into view; the design's one motion is a fade, once.
- Don't put the opener or the engraved ruling behind body text.
- Don't use clickbait, exclamation marks or superlatives in headlines.

## Decisions

- Ivory ground and warm ink, both tinted: readers stay for twenty minutes (Purpose), and full white under black glares over that time; the ink leans toward the oxblood so the page reads as one printing.
- Libre Caslon Display over Newsreader: a Caslon drawn for display sizes gives headlines the authority of a printed quarterly (Purpose), and Newsreader was drawn for long reading on screens. It replaces Fraunces, the face every launch page wore in the same season (D-22).
- One weight of the display face: its hairlines do the work that bold would do elsewhere, and keeping headlines at 400 makes a document that tries to bold one look wrong before it ships.
- Oxblood as the one accent: the colour of a cloth binding and of the long table's wine, deep enough to carry paper-coloured text at 9:1, and kept to openers, links and one figure (Stance, marked).
- Slate ink as the second colour: a second printing ink, not a second accent, so the page still reads as one colour plus black. It is darker than the oxblood and the ochre is lighter, and by night the slate `#71839a` sits below the claret and the gold `#e8cd98` above it: a case study's chart is often printed in grey, so its first three colours differ in lightness, not only in hue (D-19).
- The calling card is the fleuron in `--ornament`: a printer's flower between swelled rules is what a reader remembers from a well-set magazine, and it appears at every opener and break, where a long read needs a pause (Temperament, tempo 2).
- The fleuron is gilt, not oxblood: an oxblood flower vanished on the oxblood opener, under the very headline it marks, while gilt is what a binder tools onto oxblood cloth and still reads at 3:1 on ivory and on the night page, so one drawing serves every ground (D-05).
- The opener's ground, `--gradient-brand`, runs a shade deeper than the accent within its own hue, so the accent itself stays free for links and the one highlighted figure. By night it stays a binding, `#4a1a20` to `#3a1419` with paper-coloured type: the claret opener it replaces was a dusty pink slab, the brightest thing in a reading room at night (D-17).
- `--gradient-accent` is a second binding in slate ink, so a social card stays deep by night instead of turning powder blue.
- `--pattern`, the hatch of an engraved plate, gives the opener the texture of a printed plate; every line is a faint hair, so where a panel puts it under a figure it reads as a tint, not as stripes (D-51). A ruled sky, heavy along the top and clear below, was tried and dropped: a panel always starts at the top of the tile, and its heaviest lines ran straight through the panel's first words. Its 1600 px tile shows no repeat, and on paper it prints as fine lines.
- `--shadow-1` to `--shadow-3` are paper shadows in the warm ink from one light above, on screen only: a page on a desk, never a card floating. By night they are hairline rings over a darker desk (`--gradient-surface`), because a black drop shadow on a dark page is mud (D-17, D-41).
- `--logo`, `--logo-dark` and `--logo-on-primary` give the mark on paper, on the dark ground and in paper on the opener by day and by night, because a sample logo that vanishes on a dark cover is a broken cover.
- `--motion-enter` is a single 480 ms fade: motion 1 allows an arrival, and a long read must never move its text (Temperament).
- Spacing follows the line of body text (lg is one line), so the vertical rhythm of a long page holds over forty paragraphs.
- Rejected: a dark, immersed edition, paper-coloured type on an oxblood ground throughout with a condensed sans for headlines. Striking on a cover, tiring over three thousand words, and it would print as slabs of toner.
- Rejected: a newspaper structure, three narrow columns and a slab serif with hairline column rules. It suits news read in fragments, not a story read from the first line to the last.
