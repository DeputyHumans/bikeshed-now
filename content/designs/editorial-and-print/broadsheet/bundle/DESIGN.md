---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Broadsheet
description: A newspaper front page. Covers on newsprint under a heavy masthead rule, a sober high-contrast serif for headlines over a sturdy text serif, press black with one dull red, and hairline rules between narrow columns. For newsletters, bulletins, reports and notices that should read like news.
colors:
  primary: "#7e4238"
  on-primary: "#ffffff"
  secondary: "#2f3a47"
  on-secondary: "#ffffff"
  tertiary: "#9a7633"
  neutral: "#77736b"
  surface: "#efeee9"
  on-surface: "#1d1b18"
  surface-variant: "#e6e4dc"
  on-surface-variant: "#55524b"
  outline: "#b9b4a8"
  error: "#b3261e"
  band: "#cdccbb"
  on-band: "#1d1b18"
  dark:
    primary: "#d8a69c"
    on-primary: "#1a1917"
    secondary: "#c3cbd4"
    on-secondary: "#1a1917"
    tertiary: "#a7833d"
    neutral: "#8a857b"
    surface: "#191a1a"
    on-surface: "#eae7df"
    surface-variant: "#24231f"
    on-surface-variant: "#b2ada2"
    outline: "#4a4740"
    error: "#f4a297"
    band: "#2a2925"
    on-band: "#eae7df"
typography:
  display-lg:
    fontFamily: Bikeshed Broadsheet Display, Georgia, serif
    fontSize: 48px
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: -0.015em
  display-md:
    fontFamily: Bikeshed Broadsheet Display, Georgia, serif
    fontSize: 40px
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.013em
  display-sm:
    fontFamily: Bikeshed Broadsheet Display, Georgia, serif
    fontSize: 33px
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: -0.011em
  headline-lg:
    fontFamily: Bikeshed Broadsheet Display, Georgia, serif
    fontSize: 28px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: -0.008em
  headline-md:
    fontFamily: Bikeshed Broadsheet Display, Georgia, serif
    fontSize: 23px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.005em
  headline-sm:
    fontFamily: Bikeshed Broadsheet Display, Georgia, serif
    fontSize: 19px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Broadsheet Display, Georgia, serif
    fontSize: 19px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Broadsheet Text, Georgia, serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Broadsheet Text, Georgia, serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.02em
  body-lg:
    fontFamily: Bikeshed Broadsheet Text, Georgia, serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Broadsheet Text, Georgia, serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Broadsheet Text, Georgia, serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Broadsheet Text, Georgia, serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.04em
  label-md:
    fontFamily: Bikeshed Broadsheet Text, Georgia, serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.06em
  label-sm:
    fontFamily: Bikeshed Broadsheet Text, Georgia, serif
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: 0.08em
rounded:
  sm: 0px
  md: 2px
  lg: 2px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 40px
motion:
  state-change:
    duration: 100ms
    timingFunction: ease-out
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 12px
    height: 44px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 12px
    height: 44px
  link:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.body-md}"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.sm}"
    padding: 16px
  callout:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.sm}"
    padding: 16px
  table-header:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.label-md}"
    padding: 8px
  divider:
    backgroundColor: "{colors.outline}"
    textColor: "{colors.on-surface}"
  byline:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.label-sm}"
  caption:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.body-sm}"
  kicker:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.label-md}"
  icon:
    textColor: "{colors.neutral}"
  error-text:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
    typography: "{typography.body-md}"
---

## Overview

**Purpose.** For people who read a community newsletter, a council bulletin, a monthly report or a notice written as news, on paper as often as on a screen. The first second should feel like unfolding the morning paper: a lot to read, set in order, and dated.

**Temperament.** Density 3, tempo 1, motion 0. A full page in narrow columns, an even march from headline to text with no sudden leaps of size, and nothing that moves.

**Stance.** Marked: newsprint carries the covers, a front page under its black masthead rule, and the rest is press black on paper; one dull red marks the kicker over a headline, links and one figure.

**Calling card.** The newspaper's rules, carried by `--gradient-brand` and `--rule-weight`: a heavy masthead rule over a hairline across the top of every cover, on newsprint, and inside every document one half-point hairline for every rule, between rows, columns and stories.

Broadsheet is the front page of a small paper. Headlines are set in Bikeshed Broadsheet Display, a renamed subset of Old Standard TT, a revival of the hard, high-contrast serifs that filled newspaper headlines a century ago. Text is set in Bikeshed Broadsheet Text, a renamed subset of PT Serif, a sturdy serif with open counters that holds up at small sizes and on cheap paper, with a true italic and bold.

The furniture is the compositor's: a masthead rule across the top of a cover, hairline column rules, a dateline strip under a section's heading, a kicker in dull red, and bylines in spaced roman. There are no shadows and no rounded boxes; a box is a ruled box, as in a classified column. The sample logo is a front page in miniature, a heavy nameplate bar, a red rule and three columns of type, with no letters, so it never contradicts the name a document carries.

## Colors

The page is newsprint, a grey-cream with a little warmth, and the ink is press black. The red is the dull red of a second ink run on a newspaper press, used as sparingly as a paper uses it.

- **Primary, dull red `#7e4238`:** links, the kicker above a headline, the rule under a nameplate, one figure a page.
- **On-primary, white:** text on the red, which is rare: a button at most.
- **Band, newsprint `#cdccbb`, and on-band press black `#1d1b18`:** the ground of a cover, a title slide or a masthead, a front page's grey with the heavy black masthead rule printed across its top.
- **Secondary, carbon blue `#2f3a47`:** a second button, the rule beside a fact box, the darkest bar in a chart. A cool slate, so it is never mistaken for the press black of the type.
- **Tertiary, ochre `#9a7633`:** the third series of a chart and nothing else; it is too light for text.
- **Neutral `#77736b`:** list markers, chart axes and icons.
- **Surface `#efeee9` and on-surface `#1d1b18`:** newsprint and press black, softer than white paper and pure black.
- **Surface-variant `#e6e4dc` and on-surface-variant `#55524b`:** a shaded box, a sidebar, a fact panel; bylines, captions, datelines and credits.
- **Outline `#b9b4a8`:** the hairline: column rules, table rules, the edge of a ruled box. Dark enough to read as a printed line rather than a tint.
- **Error `#b3261e`:** errors on screen and a correction's heading in print, a purer and brighter red than the primary, always with the word.

The dark scheme is the paper read under a lamp at night: a near-black `#191a1a`, newsprint ink `#eae7df`, and the red lifted to `#d8a69c` with its chroma lowered, so links read without glare. The band does not stay pale: by night it is `#2a2925`, a step above the page, with the masthead rule and the words in newsprint ink, so a cover is a front page read under a lamp, not a grey slab in a dark room. Print always uses the light scheme.

For charts, use the red, carbon blue and ochre, then the neutral, each at least 3:1 on newsprint. They sit at three lightnesses, the carbon blue darkest, the red between and the ochre lightest (by night the ochre `#a7833d` lowest, the red `#d8a69c` between and the pale slate `#c3cbd4` highest), so bars side by side stay apart in greyscale and without colour vision. A quantity is a ramp of red from the outline colour to the primary.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 14.7:1 | 14.1:1 |
| on-surface-variant on surface | 6.7:1 | 7.8:1 |
| primary on surface (links) | 6.2:1 | 8.1:1 |
| on-primary on primary | 7.2:1 | 8.2:1 |
| on-band on band | 10.5:1 | 11.7:1 |
| on-secondary on secondary | 11.5:1 | 10.7:1 |
| error on surface | 5.6:1 | 8.6:1 |

## Typography

Scale ratio 1.2, from a body size of 16 px: 13, 16, 19, 23, 28, 33, 40 and 48 px. A newspaper moves the eye by rank, not by leaps: each step up is one notch of importance, and the largest headline is 48 px so a page holds a story under it.

- **Display, 48, 40 and 33 px:** a nameplate, a cover headline, a lead story. Old Standard at 700, leading 1.08 to 1.12, tracked in a little, as hot metal headlines were set tight.
- **Headline, 28, 23 and 19 px at 700:** a story's headline, a section's heading. Sentence case, never capitals throughout.
- **Title, 19 px in the display face, 16 and 13 px in the text face at 700:** a crosshead in the middle of a story, a box's heading, a table's caption.
- **Body, 19, 16 and 14 px at 400:** 16 px at 1.5 is the reading size, untracked, in a column of about 60 characters; 19 px for a standfirst under a headline; 14 px for captions, sources and listings.
- **Label, 14 and 13 px at 700, tracked 0.04 to 0.06 em, and 12 px at 400 tracked 0.08 em:** kickers, table headers and section names in the first two; bylines and datelines in the third, set in capitals where the language has them, because neither face draws small capitals and a browser's imitation is not one.

Both faces draw lining figures of one width, which is what a column of results, prices or times needs. In print, body is 10.5 pt and the smallest label 8 pt.

## Layout

A six-column grid, 1104 px wide with 24 px gutters and a hairline rule in each gutter; text runs in columns of two (about 60 characters), and a lead story or a table may span four or six. A sheet for paper is US Letter with 0.75 in margins, set in one pair of size properties beside its `@page` rule, and holds three columns of text.

Spacing is tight, as a page that holds a lot must be: xs 4 px, sm 8 px, md 16 px, lg 24 px, xl 40 px. A headline sits sm above its standfirst and md above its byline; stories are separated by lg and a cut-off rule; sections by xl and the dateline strip. On a phone at 320 px the columns fall to one and the rules between them go, with the headline sizes one step down.

## Elevation & Depth

None. A newspaper is flat, so every shadow is `none`: a box is separated from the page by a hairline rule around it, a shaded panel by the surface-variant, and never both. Cards, notices and advertisements are ruled boxes. On paper nothing changes, because nothing depended on depth.

## Shapes

Square. Corners are 0 px for boxes, cards and tables, 2 px for buttons and inputs so a focus ring sits clean, and fully round only for an avatar. Rules are hairlines (`--rule-weight` 0.5 pt) in the outline colour; the heavier rules are the masthead's, 6 px over a hairline across the top of a cover, and the 3 px bar of the dateline strip.

The **ornament** is the dateline strip, under a section's heading: a heavy rule over a hairline, and between them a line of greyed type standing where a paper prints its date, edition and price, which a document writes in words beside it. The **pattern** stands two short column rules in the top right corner of a cover, 100 px apart in the outer fifth of a 1200 px tile, with cut-off rules where stories end, fading out by 100 px, before they reach the words or the edge of a card.

## Motion & Micro-interaction

None. A paper does not move, and nothing here does: `--motion-enter` and `--motion-ambient` are `none`, and a link changes only its underline on hover and focus, in 100 ms.

## Voice & Content Strategy

Broadsheet writes like a local paper's news desk: who, what, where and when first, then the detail, and every claim with a source. `VOICE.md` holds the detail:

- **Tone:** plain and exact; the news is the interest, not the adjectives.
- **Headlines:** sentence case, a verb, a place or a date; under twelve words.
- **Datelines:** place and date before the first sentence: "Harbourside, March 14".
- **Numbers:** digits for 10 and above, figures with units, times as 7:40 a.m.
- **Attribution:** a name and a role for anyone quoted, written by the person, never invented.

## Components

- **Buttons:** dull red `button-primary` and carbon-blue `button-secondary`, label-lg, 2 px corners, 44 px high. One a page.
- **Link:** dull red, underlined, in the body size.
- **Kicker:** label-md in the red over a headline: a section name or a place.
- **Byline:** label-sm in on-surface-variant, in capitals where the language has them, with the date after a middle dot.
- **Card:** a ruled box, the surface with a hairline edge and no shadow, for a notice, a listing or an advertisement.
- **Callout:** surface-variant, square corners, for a fact panel beside a story.
- **Table:** headers in label-md over a hairline, rows divided by hairlines, figures right-aligned in the text face's figures of one width.
- **Divider:** a hairline, or the dateline strip between major sections.
- **Caption:** body-sm in on-surface-variant under a photograph, with the credit after it.
- **Icon:** neutral, line-drawn, at text size.
- **Error text:** the error colour, with what is wrong and what to do.

## Do's and Don'ts

- Do date everything: a dateline on every story and the issue's date in words under the nameplate.
- Do keep stories in columns of about 60 characters, with hairline rules between them.
- Do use the red once or twice a page: a kicker, a link, one figure.
- Do give every quotation a name and a role the person supplied.
- Do run long tables across columns, with their header repeated on each printed page.
- Don't round corners, add shadows or tint boxes and rule them both.
- Don't set headlines in capitals throughout or in the red.
- Don't put the column-rule pattern under a story's text; keep it beside a cover's words.
- Don't invent a quotation, a source or a figure a reader would take as reported.
- Don't use the ochre for text; it is a chart colour.

## Decisions

- Newsprint `#efeee9` and press black `#1d1b18` as the ground and ink: the Purpose is a page read on paper as often as on screen, and a grey-cream with black that is not quite black is what a newspaper is printed in, and glares less than white.
- One dull red `#7e4238`, held to the kicker, links and one figure: a paper's second ink is used sparingly, and a dull red rather than a bright one keeps the page sober. By night it is `#d8a69c`, lifted and warmer, so a link reads on the dark page and the night page keeps apart from the other red-accented designs.
- Old Standard TT over PT Serif: the headline face is a revival of the modern serifs newspapers set their headlines in, and the text face is a sturdy serif with open counters drawn to hold up small and on cheap paper, with the true italic and bold the text face must ship (D-20, D-29).
- The scale ratio is 1.2 and the largest display 48 px (tempo 1): a newspaper ranks its stories in even steps, and a front page needs room for text under its biggest headline.
- Body at 16 px with leading 1.5 (density 3): a page that holds a lot sets its text a little tighter than a long read, and still within the reading range (D-23).
- The calling card is the newspaper's rules: the masthead rule, a heavy rule over a hairline across the top of every cover, in `--gradient-brand`, and the half-point hairline of `--rule-weight` for every rule inside, so an invoice's rows and header rule, a table and a deck's cover all carry it. A reader remembers a newspaper by its rules before its words.
- `--ornament` is the dateline strip under a section's heading, a heavy rule over a hairline with a line of greyed type between, the strip that sits under a paper's nameplate; the words of a dateline stay in the document as text, never in the image (D-77). It has its own file by night, in the night's ink.
- `--pattern` stands two short column rules and their cut-off rules in the outer fifth of a 1200 by 900 px tile, at its top, fading out by 100 px, above the hero card, so on a cover anchored top right they stand in the corner beside the logo and above the words, never under them (D-51); it has its own file by night.
- `--gradient-brand` lays the masthead rule, 6 px of press black over a 1 px hairline, across the top edge of the newsprint band, so every cover is a front page; by night the rule is in newsprint ink on the dark band. `--gradient-accent` is the same front page, so a social card is too (D-17).
- On a deck's section slide the side bar is painted with the band, so the masthead rule shows at its top as a short black notch, the same rule in miniature; it is kept, because a rule that moved off the band's top edge would sit over a cover's words.
- `--shadow-1` to `--shadow-3` are `none`: a newspaper has no depth, and a card's one edge is its hairline rule (D-35).
- `--logo`, `--logo-dark` and `--logo-on-primary` give the front-page mark in press black and red on newsprint, on the page and on the newsprint band alike, and in night ink on the dark page and the dark band.
- `--motion-enter` and `--motion-ambient` are `none` (motion 0): a paper does not move.
- The band is newsprint `#cdccbb` by day, the grey of a front page, darker than the page so a cover reads as a sheet of its own; by night it is `#2a2925`, deep, a step above the page, so a cover never lights up a dark room (D-17).
- The secondary is a carbon blue `#2f3a47`, so it has a job of its own beside the press black of the type: a second button, a fact box's rule, the darkest bar in a chart.
- Bylines are spaced roman capitals, not small capitals: neither face draws small capitals, and a browser's imitation is a shrunken capital of the wrong weight (D-29).
- Waives D-28: both faces draw only figures of one width, so a lone display figure keeps the space of a column figure after a 1; a newspaper sets its figures to the column for results, prices and times, and the gap is the cost of faces drawn for that.
- Rejected: a tabloid, a red masthead block and condensed sans headlines in capitals. Loud, and it belongs to a different kind of paper than the sober record this design is for.
- Rejected: a magazine layout, wide margins, one generous column and a light display serif. It is a long read's design, and Editorial already is one.
