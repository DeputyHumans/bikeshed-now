---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Blueprint
description: An architect's blueprint. Drafting white on cyanotype blue for covers, blue linework on pale whiteprint paper for pages, a squared technical display face, and a fragment of plan drawn in the corner of every cover. For drawing sets, design proposals, site reports and specifications.
colors:
  primary: "#1c4f93"
  on-primary: "#ffffff"
  secondary: "#23324a"
  on-secondary: "#ffffff"
  tertiary: "#c2462a"
  neutral: "#6b7a8c"
  surface: "#e4edf7"
  on-surface: "#1a2029"
  surface-variant: "#d6e2f0"
  on-surface-variant: "#44546a"
  outline: "#aebfd4"
  error: "#a61e3a"
  band: "#1b5394"
  on-band: "#ffffff"
  dark:
    primary: "#a8d2f6"
    on-primary: "#0c1e38"
    secondary: "#6f8fb5"
    on-secondary: "#0c1e38"
    tertiary: "#f08a6c"
    neutral: "#7f93ab"
    surface: "#0c1e38"
    on-surface: "#e8f0fa"
    surface-variant: "#143058"
    on-surface-variant: "#b6c8dd"
    outline: "#2c4a74"
    error: "#ff9cab"
    band: "#1b5394"
    on-band: "#ffffff"
typography:
  display-lg:
    fontFamily: Bikeshed Blueprint Display, Arial, sans-serif
    fontSize: 48px
    fontWeight: 500
    lineHeight: 1.08
    letterSpacing: -0.02em
  display-md:
    fontFamily: Bikeshed Blueprint Text, Arial, sans-serif
    fontSize: 40px
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: -0.018em
  display-sm:
    fontFamily: Bikeshed Blueprint Display, Arial, sans-serif
    fontSize: 33px
    fontWeight: 500
    lineHeight: 1.12
    letterSpacing: -0.015em
  headline-lg:
    fontFamily: Bikeshed Blueprint Display, Arial, sans-serif
    fontSize: 28px
    fontWeight: 500
    lineHeight: 1.18
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Bikeshed Blueprint Display, Arial, sans-serif
    fontSize: 23px
    fontWeight: 500
    lineHeight: 1.22
    letterSpacing: -0.005em
  headline-sm:
    fontFamily: Bikeshed Blueprint Display, Arial, sans-serif
    fontSize: 19px
    fontWeight: 500
    lineHeight: 1.25
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Blueprint Display, Arial, sans-serif
    fontSize: 19px
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: 0.01em
  title-md:
    fontFamily: Bikeshed Blueprint Text, Arial, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Blueprint Text, Arial, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.02em
  body-lg:
    fontFamily: Bikeshed Blueprint Text, Arial, sans-serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Blueprint Text, Arial, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Blueprint Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0.01em
  label-lg:
    fontFamily: Bikeshed Blueprint Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.04em
  label-md:
    fontFamily: Bikeshed Blueprint Text, Arial, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.06em
  label-sm:
    fontFamily: Bikeshed Blueprint Text, Arial, sans-serif
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.08em
rounded:
  sm: 0px
  md: 2px
  lg: 4px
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
    timingFunction: ease-out
  surface-enter:
    duration: 300ms
    timingFunction: cubic-bezier(0.2, 0.7, 0.2, 1)
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 14px
    height: 44px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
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
  title-block:
    backgroundColor: "{colors.band}"
    textColor: "{colors.on-band}"
    typography: "{typography.label-md}"
    rounded: "{rounded.sm}"
    padding: 12px
  table-header:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.label-md}"
    padding: 8px
  divider:
    backgroundColor: "{colors.outline}"
    textColor: "{colors.on-surface}"
  caption:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.body-sm}"
  icon:
    textColor: "{colors.neutral}"
  error-text:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
    typography: "{typography.body-md}"
---

## Overview

**Purpose.** For the people a drawing office works for and with: a client reading a design proposal, a planning officer reading a drawing set, a builder reading a specification on site. The first second should feel like unrolling a sheet on the table: exact, measured, and drawn by someone who checked every dimension.

**Temperament.** Density 2, tempo 1, motion 1. Room for a drawing and its notes side by side, an even step from heading to text, and one sheet laid down as a section arrives.

**Stance.** Immersed: covers, title slides and title blocks are cyanotype blue with drafting-white linework, and by night the whole page is the blueprint. By day the pages are pale whiteprint paper with blue lines, as a drawing is printed for site.

**Calling card.** The cyanotype sheet, carried by `--gradient-brand`, `--pattern` and `--gradient-surface`: every cover is Prussian blue with a strip of plan drawn in drafting white in its corner, three rooms with their walls drawn double, their doors and windows; the desk behind every sheet is a cyanotype, faded by day and full by night, as a drawing comes back from the print room.

Blueprint is a drawing office's sheet. Headings are set in Bikeshed Blueprint Display, a renamed subset of Tomorrow, a squared, even technical face like the lettering a draughtsman pulls along a straight-edge. Text is set in Bikeshed Blueprint Text, a renamed subset of Albert Sans, a clear grotesque with a true italic, for notes and specifications that are read to the letter.

The furniture is the drafting table's: a cyanotype ground for covers with a fragment of plan drawn in its corner, a title block in the band's blue, and red pencil for a revision. Headings carry nothing under them: a drawing's title is lettered and left alone. The sample logo is a rolled drawing seen end on, one open spiral of sheet with its end unrolled flat as a short tongue carrying two plan lines; it is drawn in blueprint blue, and it has no letters, so it never contradicts the name a document carries.

## Colors

The design is two printing processes. A cyanotype blueprint is white lines on Prussian blue, and it is the cover; a whiteprint is blue lines on pale paper, and it is the page.

- **Primary, blueprint blue `#1c4f93`:** links, the main action, the linework of a diagram, one figure.
- **On-primary, white:** text on the blue.
- **Band, cyanotype blue `#1b5394`, and on-band drafting white `#ffffff`:** covers, title slides, title blocks, at 7.7:1.
- **Secondary, navy ink `#23324a`:** a second button, the darkest bar in a chart, a drawing's heavy line.
- **Tertiary, red pencil `#c2462a`:** a revision cloud's colour, for what changed since the last issue and a chart's third series; beside the word Revised, never alone.
- **Neutral `#6b7a8c`:** centre lines, chart axes and icons.
- **Surface `#e4edf7` and on-surface `#1a2029`:** whiteprint paper with its faint blue cast, and an ink that is nearly black.
- **Surface-variant `#d6e2f0` and on-surface-variant `#44546a`:** a schedule's header, a notes panel; drawing numbers, scales, dates and captions.
- **Outline `#aebfd4`:** table rules and the edge of a panel.
- **Error `#a61e3a`:** an error on screen or a clash in a schedule, a crimson apart from the red pencil, always with the word.

The dark scheme is the blueprint itself: the page becomes deep Prussian blue `#0c1e38`, the ink a drafting white `#e8f0fa` kept short of pure white, and links lift to a pale cyan `#a8d2f6`. The band stays cyanotype `#1b5394` with white type, a sheet a step lighter than the table it lies on, never a pale slab. Print uses the light scheme: a whiteprint, not a page of blue toner.

For charts, use blueprint blue, navy ink and red pencil, then the neutral, each at least 3:1 on the paper. By day navy is darkest, blue between and red pencil lightest; by night steel `#6f8fb5` lowest, red pencil `#f08a6c` between and pale cyan highest, so bars side by side stay apart in greyscale and without colour vision. A quantity is a ramp of blue from the outline colour to the primary.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 13.8:1 | 14.5:1 |
| on-surface-variant on surface | 6.5:1 | 9.7:1 |
| primary on surface (links) | 6.8:1 | 10.5:1 |
| on-primary on primary | 8.1:1 | 10.5:1 |
| on-band on band | 7.7:1 | 7.7:1 |
| on-secondary on secondary | 12.9:1 | 4.9:1 |
| error on surface | 6.1:1 | 8.4:1 |

## Typography

Scale ratio 1.2, from a body size of 16 px: 13, 16, 19, 23, 28, 33, 40 and 48 px. A drawing set ranks its titles evenly, sheet title over view title over note, and the largest display is 48 px because a squared face this wide fills a cover fast.

- **Display, 48 and 33 px in the display face at 500, and 40 px in the text face at 600:** a project's name on a cover, a sheet's title, a section's number in the squared face; a slide's figures and big statements in the text face at 600, because squared figures in a row read as a game's score, not a schedule's. Leading 1.08 to 1.12, tracked in by 0.015 to 0.02 em.
- **Headline, 28, 23 and 19 px at 500:** a section, a view, a room. One weight for every heading, as a draughtsman letters with one pen.
- **Title, 19 px in the display face at 500, then 16 and 13 px in the text face at 700:** a schedule's name, a panel's heading, a note's number.
- **Body, 19, 16 and 14 px at 400:** 16 px at 1.6 is the reading size, untracked, so a line of an address or a deposit stays whole in a narrow column; 19 px for a summary; 14 px for notes and keys.
- **Label, 14, 13 and 12 px at 600, tracked 0.04 to 0.08 em:** table headers, title-block fields such as Drawn, Checked and Scale, and buttons.

Both faces draw lining figures of their own widths, so a lone figure on a cover keeps its shape; neither draws figures of one width, so a schedule of dimensions aligns on its decimal point by right-aligning each column. In print, body is 10.5 pt and the smallest label 8 pt.

## Layout

A 12-column grid, 1104 px wide with 24 px gutters, read as a drawing sheet: the drawing or the text takes eight columns, notes and the title block the four at the right. Prose keeps to about 68 characters. A sheet for paper is US Letter with 0.75 in margins, set in one pair of size properties beside its `@page` rule; a drawing that needs more goes onto a landscape sheet.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 48 px. A heading has its text md below it; sections are xl apart. On a phone at 320 px the notes column follows the drawing, and the display sizes step down one level.

## Elevation & Depth

No shadows. A panel is drawn, not lifted: its edge is a one-pixel ring in blueprint blue at a quarter strength by day and pale cyan at a quarter by night, carried by `--shadow-2`, and that line is its only edge. By night a panel is also lifted by lightness to the surface-variant. Print keeps the line.

## Shapes

Square, as a drawing is: 0 px for title blocks and badges, 2 px for buttons and inputs, 4 px for cards and slides, fully round only for an avatar. Rules are 1 px in the outline colour.

There is no ornament. The **pattern** is a strip of plan in drafting white: three rooms in a row, their walls drawn double, two door swings, two windows and a centre line, between x 1012 and 1196 of a 1200 by 900 tile and every line above y 100, so on a cover anchored top right it lies in the corner beside the logo, above the hero's card and the words.

## Motion & Micro-interaction

One sheet laid down. A section or slide arrives with `--motion-enter`: from 8 px below and transparent to its place in 300 ms, easing out. Nothing else moves, and nothing loops (`--motion-ambient` is `none`). State changes take 120 ms. A reader who asks for reduced motion sees no entrance, and print shows the page at rest.

## Voice & Content Strategy

Blueprint writes like a good drawing office: every dimension written, every change marked, and nothing left for the builder to guess. `VOICE.md` holds the detail:

- **Tone:** exact and plain; a drawing note is an instruction.
- **Dimensions:** in millimetres, written on the drawing, never scaled from it: 2,400 mm.
- **References:** drawing number and revision: A-102 rev C.
- **Changes:** every revision with a letter, a date and what changed.
- **Names:** rooms and elements as the schedule names them, the same everywhere.

## Components

- **Buttons:** blue `button-primary` and navy `button-secondary`, label-lg, 2 px corners, 44 px high.
- **Link:** blueprint blue, underlined, in the body size.
- **Card:** the paper with a one-pixel blue ring as its edge, 4 px corners; by night lifted to the surface-variant.
- **Title block:** the band with label-md in white, square corners, for a document's project, drawing number, scale and revision.
- **Table:** a schedule; headers in label-md on surface-variant, 1 px rows, dimensions right-aligned.
- **Divider:** a 1 px rule in the outline colour.
- **Caption:** body-sm in on-surface-variant, for a view's name and scale.
- **Icon:** neutral, line-drawn at 1.5 px, at text size.
- **Error text:** the error colour, with what is wrong and what to do.

## Do's and Don'ts

- Do write every dimension in millimetres, and never ask a reader to scale one.
- Do give every drawing a number and a revision letter.
- Do mark a revision in red pencil beside the word Revised.
- Do keep the cyanotype blue for covers, title slides and title blocks by day.
- Do keep the plan pattern beside a cover's words, never under a paragraph.
- Don't print the dark scheme: a printed drawing is a whiteprint.
- Don't use the red pencil for anything but revisions and a chart's third series.
- Don't add a drop shadow, a gradient between hues or a glow to a panel.
- Don't set headings in capitals throughout; the face is squared enough.
- Don't invent a dimension, an approval or a planning reference.

## Decisions

- Immersed, with two grounds: the Purpose is a drawing office's documents, and its real materials are the cyanotype (white on Prussian blue) for the cover and the whiteprint (blue on pale paper) for the page; the light scheme is the whiteprint so print holds (D-18), and by night the page becomes the blueprint itself.
- Whiteprint `#e4edf7` and ink `#1a2029`: paper with the faint blue cast a whiteprint has, and an ink tinted toward the blue and short of black (D-13).
- Blueprint blue `#1c4f93` as the one accent, on links, the main action and linework; the band `#1b5394` is the cyanotype, a shade apart, so a cover is the blueprint and a link is a line on it.
- Tomorrow over Albert Sans: the display face is squared and even, like lettering pulled along a straight-edge, and sets every heading at 500 so it reads as pen lettering rather than a game's title; the text face is a clear grotesque with the true italic and bold the text face must ship (D-20, D-29).
- The scale ratio is 1.2 and the largest display 48 px (tempo 1): a drawing set ranks its titles evenly, and a squared face this wide fills a line quickly.
- Waives D-28 for tables only: neither face draws figures of one width, so a schedule's columns of dimensions align on their right edge and decimal point rather than digit by digit; lone figures stay lining and proportional as the rule asks.
- The calling card is the cyanotype sheet: the band in `--gradient-brand` and a strip of plan in `--pattern` on every cover, title slide and social card, and the desk behind every sheet in `--gradient-surface`, so an invoice lies on a blueprint. It is what a drawing office's work looks like when it leaves the print room, and it reaches every cover and every invoice without a line under a heading.
- `--gradient-surface` is a faded cyanotype by day, `#c3d7ee` into `#b5cdea`, and the full cyanotype by night, `#1a5191` into `#17467f`: a Markdown table's header and a deck's speaker notes are set straight on the desk in the page's ink, so by day the desk stays light enough for them at 4.7:1 or better, and by night the light ink reads on the full blue. Print drops it.
- `display-md` is set in the text face at 600: the deck sets its figures and its big statements in that role, and a row of squared figures reads as a game's score; the squared face keeps the cover's name, a sheet's title and a section's number, where it reads as lettering.
- `--ornament` is `none`: a measuring rule under a title belongs to another design in the catalogue, and a drawing's titles are lettered and left alone.
- `--pattern` is a strip of plan, three rooms in a row with their walls at 62 % strength, two door swings, two windows and a centre line, in drafting white between x 1012 and 1196 of a 1200 by 900 tile, every line above y 100, open lines only, so it lies in a cover's corner, above the hero's figure card and clear of a narrow landing tile's or a post's words (D-51). It is not a grid: a plan is what a blueprint shows.
- `--gradient-brand` is the cyanotype in its own range, a little uneven as a sun-printed sheet is (D-15); `--gradient-accent` is the same, so a social card is a blueprint in both schemes, never the light secondary (D-17).
- `--shadow-1` to `--shadow-3` are one-pixel rings, blue by day and pale cyan by night, never a drop: a drawing draws its boxes, and the ring is a card's one edge (D-35, D-41).
- `--logo`, `--logo-dark` and `--logo-on-primary` give a rolled drawing seen end on, one open spiral of sheet with its end unrolled flat as a tongue carrying two plan lines, the way a drawing set travels from the office to the site (Purpose), in blueprint blue on the paper, pale cyan by night and drafting white on the cyanotype. The flat tongue and its lines are what make it a drawing rather than a log or a scroll; no other built-in's mark is a roll or a sheet of drawings (D-45).
- `--motion-enter` is one 300 ms sheet laid down (motion 1), and `--motion-ambient` is `none`.
- Rejected: a technical grid on white paper with a monospace for labels. Precise, but it is an engineering notebook, and Technical already is one.
- Rejected: a dark CAD screen, black ground with neon linework in several colours. It is software's idea of a drawing, it is loud, and it fails on paper.
