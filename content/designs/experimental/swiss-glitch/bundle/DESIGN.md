---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Swiss Glitch
description: A strict grid in black, white and one electric blue, with a single slice of every cover slipped sideways on purpose. For the brand handbook, the grid and type specification and the hand-over invoice a design studio leaves with its client.
colors:
  primary: "#1a5cff"
  on-primary: "#ffffff"
  secondary: "#16171c"
  on-secondary: "#ffffff"
  tertiary: "#878b95"
  neutral: "#6b707c"
  surface: "#f5f7fa"
  on-surface: "#16171c"
  surface-variant: "#eef0f4"
  on-surface-variant: "#4c515c"
  outline: "#cdd1d9"
  error: "#c8241c"
  band: "#1a5cff"
  on-band: "#ffffff"
  dark:
    primary: "#5e8eff"
    on-primary: "#121318"
    secondary: "#e2e5eb"
    on-secondary: "#121318"
    tertiary: "#646975"
    neutral: "#8a8f9a"
    surface: "#121318"
    on-surface: "#e8e9ee"
    surface-variant: "#1c1e24"
    on-surface-variant: "#a9aeb9"
    outline: "#30333b"
    error: "#ff8a80"
    band: "#0b3bb5"
    on-band: "#ffffff"
typography:
  display-lg:
    fontFamily: Bikeshed Swiss Glitch, Arial, sans-serif
    fontSize: 61px
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: -0.035em
  display-md:
    fontFamily: Bikeshed Swiss Glitch, Arial, sans-serif
    fontSize: 49px
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: -0.03em
  display-sm:
    fontFamily: Bikeshed Swiss Glitch, Arial, sans-serif
    fontSize: 39px
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.025em
  headline-lg:
    fontFamily: Bikeshed Swiss Glitch, Arial, sans-serif
    fontSize: 31px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Bikeshed Swiss Glitch, Arial, sans-serif
    fontSize: 25px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.012em
  headline-sm:
    fontFamily: Bikeshed Swiss Glitch, Arial, sans-serif
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: -0.006em
  title-lg:
    fontFamily: Bikeshed Swiss Glitch, Arial, sans-serif
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Swiss Glitch, Arial, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Swiss Glitch, Arial, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Swiss Glitch, Arial, sans-serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Swiss Glitch, Arial, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Swiss Glitch, Arial, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Swiss Glitch, Arial, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.04em
  label-md:
    fontFamily: Bikeshed Swiss Glitch, Arial, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.05em
  label-sm:
    fontFamily: Bikeshed Swiss Glitch, Arial, sans-serif
    fontSize: 12px
    fontWeight: 700
    lineHeight: 1.3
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
  lg: 32px
  xl: 48px
motion:
  state-change:
    duration: 120ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 240ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 160ms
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
    backgroundColor: "{colors.surface}"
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
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.sm}"
    padding: 4px
  icon:
    textColor: "{colors.neutral}"
  error-text:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
    typography: "{typography.body-md}"
---

## Overview

**Purpose.** For the client team that inherits a brand when a design studio's work ends: the brand handbook they will open for years, the grid and type specification their own designers build on, the project timeline that records what was decided and when, and the hand-over invoice. Its readers should come away trusting the grid: every line in its place, and one slice of each cover moved on purpose, by people who knew exactly where to break their own rules.

**Temperament.** Density 2, tempo 3, motion 1. A handbook carries a lot, but on a grid with room around it; tempo is high, a heavy headline over quiet text with a large jump between them; one short sideways entrance and nothing else moves.

**Stance.** Bold: on covers, title slides and mastheads the electric blue carries whole sections, with a black field in the top right corner; inside a document colour returns to links, one action and the figure that matters.

**Calling card.** One slice of the cover slipped sideways. Every cover is electric blue `#1a5cff` with a black field in its top right corner, from 80 per cent across and 208 px down, beside the logo and above every word; between 64 and 112 px from the top the field's edge sits at 88 per cent instead, as if that strip had slid along the grid. It is carried by `--gradient-brand` on every cover, title slide, closing slide and masthead, and as the narrow bar down the side of a section slide; by `--gradient-surface` as the same slip in a blue bleed down the left edge of the desk under every sheet and slide; and by `--logo`, a solid disc with one band sheared the same way.

Swiss Glitch is a strict typographic grid with one deliberate error. Everything sits on twelve columns and an 8 px baseline, in one grotesque, in black and one electric blue on a white that is barely cool; then one horizontal strip of each cover is out of line, cleanly, by a column's width. The error is the signature, and there is only ever one.

One face does all the work. Bikeshed Swiss Glitch, a renamed subset of Schibsted Grotesk, sets headlines at 800 and 700, tracked in hard at size the way a poster's grotesque is, and everything read at 400 with a true italic. Its figures are proportional by default, so a lone total has no gap after its 1, and tabular on request, so a column of amounts lines up.

The sample logo is a solid disc with one band sheared sideways: the band, a third of the disc's height and just above its middle, slips to the right by a sixth of its width, the cuts closed so the disc stays whole: the cover's error, high on the form as it is high on the cover, applied to the simplest form a grid holds. It carries no letters, so it never contradicts the name a document gives its company; a client replaces it with their own mark.

## Colors

Black, white and one electric blue. The blue is the only colour; everything else is ink, paper and the greys between.

- **Primary, electric blue `#1a5cff`:** links, the main action, a chart's first series and the figure that matters. By night `#5e8eff`, a little less saturated so it reads as light, not glare.
- **On-primary, white:** text on primary. By night the night ink `#121318`.
- **Band, the same electric blue `#1a5cff`, and on-band white:** the ground of every cover, title slide and masthead, with the black field `#111216` in its top right corner; white type holds 5.2:1 on the blue, where every word on a cover falls. By night the band is a deep blue `#0b3bb5` with a field of `#08090b`, so a cover is not the brightest thing in a dark room.
- **Secondary, ink black `#16171c`:** a second action, a badge, a chart's second series. By night a near-white `#e2e5eb`, so it stays the strongest contrast on the page.
- **Tertiary, grey `#878b95`:** a chart's third series, never text a reader needs. By night `#646975`.
- **Neutral `#6b707c`:** list markers, chart axes and icons.
- **Surface `#f5f7fa` and on-surface `#16171c`:** by day a white tinted barely towards the blue, and an ink that is nearly black. By night `#121318` and `#e8e9ee`, kept short of white.
- **Surface-variant `#eef0f4` and on-surface-variant `#4c515c`:** the desk, code and quiet panels; captions, sources and secondary text. By night `#1c1e24` and `#a9aeb9`.
- **Outline `#cdd1d9`:** hairlines and the edge of a card. By night `#30333b`.
- **Error `#c8241c`:** errors and overdue items, always with the word. By night `#ff8a80`.

For charts use the blue, the black and the grey, then the neutral, then hatched or dashed marks for a fifth series. The three sit at three lightnesses, black darkest, blue between and grey lightest by day, and by night the grey lowest, the blue between and the near-white highest, so bars side by side stay apart without colour vision and on a greyscale printout. A quantity is a ramp of blue from the outline colour to the primary.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 16.7:1 | 15.3:1 |
| on-surface-variant on surface | 7.4:1 | 8.3:1 |
| primary on surface (links) | 4.9:1 | 6.0:1 |
| primary on surface-variant | 4.6:1 | 5.4:1 |
| on-primary on primary | 5.2:1 | 6.0:1 |
| on-band on band | 5.2:1 | 9.1:1 |
| on-secondary on secondary | 17.9:1 | 14.7:1 |
| error on surface | 5.2:1 | 8.1:1 |

## Typography

Scale ratio 1.25, from a body size of 16 px: 13, 16, 20, 25, 31, 39, 49 and 61 px. A major third gives a handbook's cover a heavy line and its pages a calm body, with steps far enough apart that a heading never looks like a bold paragraph; tempo 3 lives in the jump from the display sizes to the body.

- **Display, 61, 49 and 39 px:** a cover's title, a statement, a figure. At 800 and 700, leading 1.05 to 1.1, tracked in by 0.025 to 0.035 em, because a grotesque this heavy set loose looks like a default.
- **Headline, 31, 25 and 20 px at 700:** a section's or slide's heading, sentence case, tracked in slightly.
- **Title, 20, 16 and 13 px at 700:** a rule's name in the handbook, a table's caption, a card's heading.
- **Body, 19, 16 and 14 px at 400:** 16 px at 1.6 is the reading size, untracked; 19 px for a slide's body and a lede; 14 px for notes and dense tables.
- **Label, 14, 13 and 12 px at 700, tracked 0.04 to 0.08 em:** buttons, table headers, field names and the occasional kicker that numbers a section.

Three weights in all: 400, 700 and 800, and the italic at 400 and 700. Figures are proportional by default, so a total on a cover has no gap after its 1; tables ask for tabular figures, so the hand-over invoice's amounts line up digit by digit. In print, body is 10.5 pt and the smallest label 8 pt.

## Layout

Twelve columns, 1120 px wide with 24 px gutters, on an 8 px baseline, with every spacing step a multiple of 4 px; prose keeps to eight columns, about 68 characters a line. A handbook page sets a rule's name in the first three columns and its text in the next seven, leaving two empty, which is where the grid shows. A deck is 16:9 with one idea a slide. A sheet for paper is US Letter with 0.75 in margins, set in one pair of size properties beside its `@page` rule.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 48 px. Sections open with lg after the heading; rows of cards sit lg apart; a figure sits over its caption with xs between. On a phone at 320 px the twelve columns collapse to one, margins fall to md, and the display sizes step down one level.

## Elevation & Depth

None. A printed sheet has no shadow, and neither does anything here: a card or a sheet is a field of pure white, `--surface-raised`, on the faintly blue page or the grey desk, with a hairline edge in the outline colour where it needs one. By night a card or a sheet is lifted by lightness, the surface-variant over a darker desk, never by a drop shadow.

The page behind a deck's slides or an invoice's sheet is the **desk**, the surface-variant by day and a black below the page by night, with a bleed of the band's blue 40 px wide down its left edge, slipped 40 px to the right between 96 and 176 px from the top. It is the cover's slice at the scale of a margin, so a sheet with no cover still carries it. Print drops the desk; the cover's field and slice print as drawn.

## Shapes

Square. Every corner is 0, as a trimmed sheet's is; only an avatar's initials are round. Rules are 1 px hairlines in the outline colour, with the table's head and total at twice that in the ink.

There is no **pattern** and no **ornament**: the grid is in the spacing, the slice is in the cover, and nothing is drawn under a title or a word.

## Motion & Micro-interaction

One entrance. A section, card or slide comes in with `--motion-enter`, from 12 px to the left and transparent to its place in 240 ms, decelerating: the way the slice moved. Nothing loops or drifts (`--motion-ambient` is `none`).

Interface feedback uses the motion tokens: state changes in 120 ms, a surface entering in 240 ms, one leaving in 160 ms. Print shows the page at rest, and a reader who asks for reduced motion sees no entrance.

## Voice & Content Strategy

Swiss Glitch writes like a studio's specification: exact, short and with the reason beside each rule. `VOICE.md` holds the detail:

- **Tone:** dry and certain. A rule is stated once, with its number and its reason.
- **Rules:** "Set captions in 14 px on the baseline below the image", never "captions should ideally be small".
- **Headings:** sentence case, a noun phrase or a plain statement, under eight words on a slide.
- **Numbers:** with units, always: 24 px gutters, 12 columns, 8 px baseline.
- **The slice:** named once in a handbook, as the one place the grid is broken, and never apologised for.

## Components

- **Buttons:** blue `button-primary` and black `button-secondary`, label-lg, square, 44 px high. One primary action a section.
- **Link:** blue in the body size, underlined. Lighter blue by night.
- **Card:** a white field with a hairline edge in the outline colour, square, 32 px padding; by night the surface-variant on a darker page.
- **Callout:** surface-variant, square, for a rule's exception or a note about a file.
- **Table:** `table-header` in label-md on the page with a 2 px ink rule under it, 1 px rows, amounts right-aligned in tabular figures, the total over a 2 px ink rule.
- **Divider:** the outline hairline between parts, nothing else.
- **Caption:** body-sm in on-surface-variant, for a figure's source or an image's note.
- **Badge:** label-sm in white on black, square, for a file's version or a status such as Final.
- **Icon:** neutral, line-drawn, square-ended, at text size.
- **Error text:** the error colour, with what failed and what to do.

## Do's and Don'ts

- Do keep one slice per cover, always horizontal, always the black field's edge moving to the right by one column's width.
- Do set everything on the twelve columns and the 8 px baseline, and leave columns empty rather than stretching text across them.
- Do write every rule in a handbook with its number and its reason.
- Do keep the blue for links, one action, the figure and the cover.
- Don't add a second slice, a slice on a word, a shaken letter or a split of two inks: one error is a decision, two are noise.
- Don't round a corner, cast a shadow or add a gradient anywhere but the cover and the desk.
- Don't let the field or the slice reach under a word: the field stops 208 px down, beside the logo, so every title, lede and byline sits on the blue.
- Don't use the grey for text a reader needs.

## Decisions

- Ground: a white barely tinted towards the blue, `#f5f7fa`, with a near-black ink, because a handbook and a specification are read at length and printed, and pure black on pure white glares (D-13); the tint is too slight to read as a colour, so the blue stays the only one.
- One face, Schibsted Grotesk at 400, 700 and 800 with a true italic: the Purpose is a system the client keeps, and one grotesque doing every job is what a strict grid looks like; it is neither a face every interface already uses (D-21) nor one every launch page wore (D-22), it has tabular figures for the invoice and proportional ones for a lone total (D-28), and its italic means emphasis is never faked (D-20, D-29).
- The face's own hyphen is nearly as long as an en dash, so an id such as INV-2026-013 read as words joined by dashes. The subset shortens its stroke to 0.24 em on a 0.35 em advance, at every weight, and takes the comma, full stop, colon and semicolon out of the tabular figures, so ids, amounts and dates read as one string each (D-28).
- Electric blue `#1a5cff` as the one accent, kept to links, one action, the figure and the cover; it is a true blue, clear of a violet, so a white page with one blue still reads as this design and not as the app it is published in (D-08).
- The calling card is one slice of the cover slipped sideways, in `--gradient-brand`. It is a single flat colour each side of a straight edge, so there is no gradient between hues (D-15), and every word sits on the flat blue at 5.2:1.
- The cover's field is a black block in the top right corner, from 80 per cent across and closed 208 px down, narrow enough that the short amount card on a phone keeps its label on the blue, and the slice moves its edge to the right by one column, beside the logo, measured from the top so it stays there on a slide, a page, a post and a phone, where no word, figure or card falls on it (D-51). Four layers: the blue that closes the field, the black restored below the slice, the slice painted blue, and the field: a handbook's reader sees an exact grid first and the error second, which is the order the Purpose asks for.
- By night the band is a deep blue `#0b3bb5` with a field below the page's own black, because an electric blue at night would be the brightest thing in the room (D-17); the slice is in the same place, so the cover keeps its identity.
- `--gradient-accent` is the same field and slice with the field a little narrower, for a social post, closed at 128 px, above where a post's headline starts, so a post's words keep to the blue.
- `--gradient-surface` carries the slice to every sheet and slide: a 40 px bleed of the band's blue down the desk's left edge, slipped 40 px sideways between 96 and 176 px from the top. An invoice has no cover, and its desk is where the card has to show; beside a deck's slides only the bleed's first 32 px show, and the title and closing slides carry the slice there.
- No shadows at any depth (D-41): a printed handbook has none, and a card's one edge is its hairline (D-35). By day `--surface-raised` is pure white, so a sheet stands off the grey desk by its fill alone; by night a sheet or a card is lifted by lightness, the surface-variant over a darker desk (D-17).
- Square corners everywhere, with round only for an avatar's initials (D-38): a trimmed sheet is square, and a strict grid with soft corners reads as an app.
- `--pattern` and `--ornament` are `none`: the grid is in the spacing and the slice is in the cover, and anything drawn under a title would be a second device competing with the one error (D-05, D-51).
- Black, blue and grey for a chart's first three series, at three lightnesses in each scheme, because a specification's charts are printed in grey and read without colour vision (D-19).
- `--logo`, `--logo-dark` and `--logo-on-primary` give a solid disc with one band sheared sideways by a sixth of its width: blue on the page, a lighter blue by night, white on the cover. The slice is the cover's, so the mark and the card are one idea (D-45).
- `--motion-enter` is one 240 ms entrance from the left, the direction the slice moved, within motion 1; `--motion-ambient` is `none`, because a document has no way to pause anything that keeps moving (D-43).
- Rejected: an off-white page with a large red dot on every cover and a condensed grotesque in capitals. Striking, but a red dot is a poster's device, not a handbook's, and capitals tire across sixty pages of rules.
- Rejected: an immersed black ground with a scan-line glitch across every heading and a mono for body text. It shows the glitch everywhere, which turns one deliberate error into a style, and a handbook printed in it would be a slab of toner.
