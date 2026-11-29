---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Editorial
description: A display serif over a reading serif on warm paper, an asterism between sections and a rust opener, set for long reading. For articles, case studies, research and announcements.
colors:
  primary: "#a2361d"
  on-primary: "#ffffff"
  secondary: "#1e4038"
  on-secondary: "#ffffff"
  tertiary: "#80570f"
  neutral: "#8a8072"
  surface: "#fbf9f4"
  on-surface: "#211d18"
  surface-variant: "#f1ece2"
  on-surface-variant: "#5d554a"
  outline: "#ddd5c7"
  error: "#a8261d"
  dark:
    primary: "#f1977f"
    on-primary: "#1b1815"
    secondary: "#9ccfc1"
    on-secondary: "#1b1815"
    tertiary: "#e2b866"
    neutral: "#8f8576"
    surface: "#1b1815"
    on-surface: "#efe8dc"
    surface-variant: "#26221d"
    on-surface-variant: "#bcb2a3"
    outline: "#3d362e"
    error: "#ff9d90"
typography:
  display-lg:
    fontFamily: Bikeshed Editorial Display, serif
    fontSize: 56px
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: -0.02em
  display-md:
    fontFamily: Bikeshed Editorial Display, serif
    fontSize: 46px
    fontWeight: 600
    lineHeight: 1.08
    letterSpacing: -0.018em
  display-sm:
    fontFamily: Bikeshed Editorial Display, serif
    fontSize: 38px
    fontWeight: 600
    lineHeight: 1.12
    letterSpacing: -0.015em
  headline-lg:
    fontFamily: Bikeshed Editorial Display, serif
    fontSize: 32px
    fontWeight: 600
    lineHeight: 1.18
    letterSpacing: -0.012em
  headline-md:
    fontFamily: Bikeshed Editorial Display, serif
    fontSize: 26px
    fontWeight: 600
    lineHeight: 1.22
    letterSpacing: -0.008em
  headline-sm:
    fontFamily: Bikeshed Editorial Display, serif
    fontSize: 21px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: -0.004em
  title-lg:
    fontFamily: Bikeshed Editorial Text, serif
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Editorial Text, serif
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Editorial Text, serif
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0em
  body-lg:
    fontFamily: Bikeshed Editorial Text, serif
    fontSize: 22px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Editorial Text, serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Editorial Text, serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Editorial Text, serif
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0.01em
  label-md:
    fontFamily: Bikeshed Editorial Text, serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0.04em
  label-sm:
    fontFamily: Bikeshed Editorial Text, serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.06em
  code-md:
    fontFamily: ui-monospace, monospace
    fontSize: 15px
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
  lg: 28px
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
    padding: 12px
    height: 40px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 12px
    height: 40px
  link:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.body-md}"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.lg}"
    padding: 28px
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

Editorial is the long read: a characterful display serif for headlines over a calm reading serif for text, on warm paper, with one rust accent. It is set for people who will read every paragraph, and it rewards them with a generous size and measure.

Use it for documents meant to be read through and remembered: an article, a case study, a research report, an announcement, a client proposal, a job description, a one-pager. When the reader skims for a status or a number, Plain or Technical serves better.

Bikeshed Editorial Display is a renamed subset of Fraunces, fixed at a moderate optical size and without its wonky and soft variants, so headlines are confident rather than quirky. Bikeshed Editorial Text is a renamed subset of Newsreader, drawn for reading on screens, with a true italic for quotes and emphasis.

It has the furniture of a good magazine: an asterism between sections, a rust opener with an engraved hatch for a new chapter or a deck's divider, and pages that sit on the desk with a soft shadow on screen. The sample logo is two quarter discs, rust and green, meeting point to point like an opened folio, with an ochre dot; it has no letters, so it never contradicts the name a document carries.

## Colors

The page is warm off-white, like uncoated paper, and the ink is a warm near-black. One rust accent leads the eye; a deep green is held in reserve.

- **Primary, rust `#a2361d`:** links, a kicker above a headline, a drop rule, the one highlighted figure in a case study.
- **On-primary, white:** text on primary.
- **Secondary, deep green `#1e4038`:** a pull quote's rule, a secondary button, a band behind an announcement's key date.
- **Tertiary, ochre `#80570f`:** a result the customer approved, a small distinction. Sparingly.
- **Neutral `#8a8072`:** list markers, chart gridlines, the rule between byline and date.
- **Surface `#fbf9f4` and on-surface `#211d18`:** warm paper and ink, softer than white and black for long reading.
- **Surface-variant `#f1ece2` and on-surface-variant `#5d554a`:** a sidebar, a fact box or a table header on the first; bylines, captions, credits and dates in the second.
- **Outline `#ddd5c7`:** hairlines between sections and around figures.
- **Error `#a8261d`:** an error on screen; in an article, a correction notice's heading.

In the dark scheme the paper becomes `#1b1815` and the ink `#efe8dc`; the rust lightens to `#f1977f` and the green to `#9ccfc1`. Print uses the light scheme, and the paper prints white because browsers drop backgrounds.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 15.9:1 | 14.5:1 |
| on-surface-variant on surface | 7.0:1 | 8.5:1 |
| primary on surface (links) | 6.5:1 | 8.0:1 |
| on-primary on primary | 6.8:1 | 8.0:1 |
| on-secondary on secondary | 11.4:1 | 10.2:1 |
| error on surface | 6.7:1 | 8.8:1 |

## Typography

Two serifs with distinct jobs. Bikeshed Editorial Display (weights 500 to 700) sets display and headline roles only. Bikeshed Editorial Text (weights 400 to 700, with italic) sets everything else: titles, body, labels and captions.

- **Display, 56, 46 and 38 px at 600:** the article's headline and a case study's lead figure. Tight leading and slight negative tracking, because large serifs set loose look unfinished.
- **Headline, 32, 26 and 21 px at 600:** section headings. Keep them short; a headline that wraps to three lines is a paragraph.
- **Title, 20, 18 and 16 px at 600:** a sidebar's heading, a fact box, a pull quote's attribution.
- **Body, 22, 19 and 16 px at 400:** 19 px at 1.6 is the reading size; 22 px for the standfirst under a headline; 16 px for notes and captions.
- **Label, 16, 14 and 13 px at 600:** kickers, bylines and table headers, tracked out; set kickers in capitals.

Use the italic for pull quotes, titles of works and the occasional stressed word. The text face has tabular figures by default, so a results table aligns; the display face has proportional figures, which suit a single large number in a headline.

## Layout

Spacing is a little looser than the other designs: xs 4 px, sm 8 px, md 18 px, lg 28 px, xl 48 px. Paragraphs are separated by md; a section heading has lg above it; the headline block (kicker, headline, standfirst, byline) is followed by xl.

Keep body text to about 66 characters a line (roughly 680 px at 19 px). Figures, pull quotes and tables may break out wider, up to about 960 px. A pull quote sits between paragraphs, never inside one. On a phone at 320 px, margins fall to md, the display sizes step down one level and breakouts return to the text column.

## Elevation & Depth

On paper, flat, as print is. On screen, a page-like document sits on the surface-variant like a page on a desk, with a soft paper shadow (`--shadow-2`: a 1 px contact shade and a 32 px fall pulled 16 px in); a card or a pull quote gets the faintest contact shade (`--shadow-1`). A sidebar or fact box is still a surface-variant panel and a figure is still framed by a hairline. Print drops every shadow.

A **section opener** is the brand ground: rust deepening to oxblood (`--gradient-brand`) with the engraved hatch (`--pattern`) over it, white text, and the sample mark or the company's own. Use it for a deck's divider slides, a report's part titles or the band at the top of an announcement, never behind body text.

## Shapes

Mostly square, as a magazine is: sm 2 px for badges, md 4 px for buttons and panels, lg 8 px for photographs and cards, full for an author's portrait. Rules are hairlines, not boxes.

The **ornament** is an asterism, three small six-spoked stars between two fine rules, in rust: the typographer's sign for a break in the story. Put it between the parts of a long read, or under a section opener's headline. The **pattern** is a fine diagonal hatch in a warm grey, like the ground of an engraving, faint enough for a heading to sit on.

## Motion & Micro-interaction

Quiet. A page settles in once, with a 500 ms fade (`--motion-enter`), and nothing slides: a long read never moves its text about as the reader scrolls. Links change colour in 120 ms; a panel that opens takes 240 ms and settles. Print is still, and under reduced motion the fade and every duration are gone.

## Voice & Content Strategy

Editorial writes the way a good feature writer does: a story with a point, told in concrete detail. `VOICE.md` has the detail:

- **Tone:** warm, curious and clear. Confident, never breathless.
- **Lead:** start with what changes for the reader, or the most surprising true thing.
- **Evidence:** every number and quote is sourced; a customer's quote is what they said and approved.
- **Headlines:** sentence case, specific, no clickbait.
- **Numbers and dates:** digits for 10 and above and for all measurements; dates as November 24, 2026.

## Components

- **Buttons:** rust `button-primary` and green `button-secondary`, label-lg, md corners. Rare in an article; at most one call to action at the end.
- **Link:** rust, body size, underlined.
- **Card:** paper with an outline and lg corners, for a related article or a team member.
- **Callout:** a surface-variant fact box with md corners, for the numbers of a case study or a "what changes for you" summary.
- **Table:** `table-header` in label-md on surface-variant, hairline `divider` rules, figures in the text face.
- **Divider:** the outline hairline between sections and under the byline.
- **Caption:** body-sm in on-surface-variant under every figure, with its credit.
- **Badge:** label-sm on surface-variant with full corners, for a category such as Research or Case study.
- **Status done:** label-md in ochre, for a result the customer approved.
- **Icon:** neutral, sparing; an article rarely needs one.
- **Error text:** error colour, for a correction notice's heading and what was corrected.
- **Code:** the reader's monospace on surface-variant, for the rare command or formula.

## Do's and Don'ts

- Do open with a headline that says something specific, then a standfirst that says why it matters.
- Do give every figure a caption and a credit, and every quote a name.
- Do keep body text at 19 px or larger, at about 66 characters a line.
- Do use the display face only for headlines and display numbers.
- Don't set body text in the display face, or headlines in the text face.
- Don't use the accent for more than links, a kicker and one highlighted figure.
- Don't publish a number or a quote the source has not approved.
- Don't slide or scale text into view; the design's one motion is a fade, once.
- Don't use the asterism more than once between two sections, or the opener behind body text.
- Don't use clickbait, exclamation marks or superlatives in headlines.
