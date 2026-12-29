---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Lodestone
description: A physics tutor's yellow card with iron filings drawn into the field of a magnet, for worksheets, progress notes and the bill for a run of lessons. The poster's cover is thousands of filings around a real bar magnet, and they turn to follow it when it is pushed; a progress note says how far a student has come with filings that fall into line. For anybody who teaches one person at a time.
colors:
  primary: "#a01c0c"
  on-primary: "#ffffff"
  secondary: "#1f5668"
  on-secondary: "#ffffff"
  tertiary: "#5c4a00"
  neutral: "#5f6350"
  surface: "#f3f7d6"
  on-surface: "#1b1d16"
  surface-variant: "#e2e9b4"
  on-surface-variant: "#474b36"
  outline: "#777b60"
  error: "#9b0f3a"
  band: "#dfe88f"
  on-band: "#1b1d16"
  dark:
    primary: "#ffa794"
    on-primary: "#3a0a04"
    secondary: "#8fcbdc"
    on-secondary: "#06242d"
    tertiary: "#e0d06f"
    neutral: "#9ca086"
    surface: "#1b2212"
    on-surface: "#eef0de"
    surface-variant: "#343c22"
    on-surface-variant: "#c6caaf"
    outline: "#868b6c"
    error: "#ffa3b8"
    band: "#656f22"
    on-band: "#ffffff"
typography:
  display-lg:
    fontFamily: Bikeshed Lodestone Display, Verdana, sans-serif
    fontSize: 52px
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: -0.03em
  display-md:
    fontFamily: Bikeshed Lodestone Display, Verdana, sans-serif
    fontSize: 42px
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: -0.02em
  display-sm:
    fontFamily: Bikeshed Lodestone Display, Verdana, sans-serif
    fontSize: 33px
    fontWeight: 800
    lineHeight: 1.12
    letterSpacing: -0.015em
  headline-lg:
    fontFamily: Bikeshed Lodestone Display, Verdana, sans-serif
    fontSize: 33px
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: -0.015em
  headline-md:
    fontFamily: Bikeshed Lodestone Display, Verdana, sans-serif
    fontSize: 27px
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: -0.015em
  headline-sm:
    fontFamily: Bikeshed Lodestone Display, Verdana, sans-serif
    fontSize: 21px
    fontWeight: 800
    lineHeight: 1.25
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Lodestone Text, Georgia, serif
    fontSize: 21px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Lodestone Text, Georgia, serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Lodestone Text, Georgia, serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.45
    letterSpacing: 0em
  body-lg:
    fontFamily: Bikeshed Lodestone Text, Georgia, serif
    fontSize: 21px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Lodestone Text, Georgia, serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Lodestone Text, Georgia, serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Lodestone Text, Georgia, serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  label-md:
    fontFamily: Bikeshed Lodestone Text, Georgia, serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  label-sm:
    fontFamily: Bikeshed Lodestone Text, Georgia, serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
rounded:
  sm: 3px
  md: 10px
  lg: 18px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 32px
  xl: 48px
motion:
  state-change:
    duration: 140ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 300ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 220ms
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
    rounded: "{rounded.md}"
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
    padding: 8px
  divider:
    backgroundColor: "{colors.outline}"
  caption:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.body-sm}"
  badge:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.primary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.sm}"
    padding: 8px
  status-done:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
    typography: "{typography.label-md}"
  highlight:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.tertiary}"
    typography: "{typography.title-md}"
  icon:
    textColor: "{colors.neutral}"
  error-text:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
    typography: "{typography.body-md}"
  code:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.sm}"
    padding: 4px
---

## Overview

**Purpose.** A tutor sells the moment when a student sees it. Lodestone makes the papers around that moment: a worksheet with a figure worth measuring, a note that tells a parent what has changed since January, and a bill that names each lesson. The reader should want to pick up a pencil.

**Temperament.** Density 3, tempo 2, motion 3. One plain bold name, generous lines to write on, a book's face for the reading; the magnet on the poster moves when it is pushed and thousands of filings turn to follow it. Nothing moves by itself.

**Stance.** Bold: covers, title slides, mastheads and social cards are one sheet of yellow card, with filings swept into a corner by a magnet you do not see. Inside, pages are a pale yellow-green with a black ink, red marks the north end and the one action, and grey-blue is for the second thing.

**Calling card.** A loose filing that turns to face the same way as its neighbours. On the poster twenty thousand of them draw the field around a real magnet. Two hundred and fifty lie in a cover's top-right corner in `--pattern`, a row of them comes into line under a title in `--ornament`, and a progress note shows a student's January and March with them.

Shake iron filings on a card and they lie anyhow. Bring a magnet and each one turns, on its own, to follow what was there all along. It is the oldest demonstration in the subject and still the best, because it shows a thing that cannot be seen by what it does to things that can. A lesson works the same way, so the design uses the filings to say how far somebody has come.

Headings are in Bikeshed Lodestone Display, a renamed subset of Gabarito at its heaviest, around and friendly and made for a classroom wall. The text is Bikeshed Lodestone Text, a renamed subset of STIX Two Text, which was drawn for science: its figures, its times sign and its small letters all belong together.

The sample logo is a bar magnet and four lines of its field. It names nobody, so a tutor can wear it until there is a mark of their own.

## Colors

The colours are a school cupboard's: yellow card, black iron, the red paint on a magnet, and slate.

- **Band, yellow card `#dfe88f`, and on-band `#1b1d16`:** every cover, title slide, masthead and social card, with black type; 13.0:1. By night `#656f22`, the same card in the dark with white type, at 5.5:1.
- **Primary, magnet red `#a01c0c`:** links, the one action, and the number of a question; 7.2:1 on the surface. By night `#ffa794`.
- **Secondary, slate `#1f5668`:** a second action, a chart's second series, and Paid. By night `#8fcbdc`.
- **Tertiary, old ochre `#5c4a00`:** a chart's third series, and the thing to do at home. By night `#e0d06f`.
- **Outline `#777b60`:** rules, ruled lines and field edges, 4.0:1. By night `#868b6c`.
- **Neutral `#5f6350`:** list markers, chart axes and icons. By night `#9ca086`.
- **Surface `#f3f7d6` and on-surface `#1b1d16`:** the palest of the card, and iron black. By night `#1b2212` and `#eef0de`.
- **Surface-variant `#e2e9b4` and on-surface-variant `#474b36`:** table heads, quiet panels and secondary text. By night `#343c22` and `#c6caaf`.
- **Error `#9b0f3a`:** errors, always with the word, because it is a near neighbour of the red. By night `#ffa3b8`.

In a figure, red is always the north end. Say so in words as well, and never use red for a south end or for a wrong answer. For charts, use red, slate and ochre, then the neutral, then hatching, and label the parts directly. A quantity is a ramp from the pale panel to slate.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 15.5:1 | 14.1:1 |
| on-surface-variant on surface | 8.2:1 | 9.7:1 |
| primary on surface (links) | 7.2:1 | 8.7:1 |
| on-primary on primary | 7.9:1 | 9.1:1 |
| on-band on band | 13.0:1 | 5.5:1 |
| error on surface | 7.6:1 | 8.7:1 |

## Typography

Scale ratio 1.25, a major third, from a 17 px body: 17, 21, 27, 33, 42 and 52 px, with 14 and 13 px for small print.

- **Display, 52, 42 and 33 px at 800:** a cover's title and a section's title, tracked in by 0.03 to 0.015 em.
- **Headline, 33, 27 and 21 px at 800:** a sheet's title, a question's number, the sum of a bill.
- **Title, 21, 17 and 14 px at 700:** in the text face, for a line that has to be found again.
- **Body, 21, 17 and 14 px at 400:** 17 px at 1.6 is the reading size; 21 px for a lede; 14 px for notes.
- **Label, 17, 14 and 13 px at 700:** buttons, table heads and a badge.

The display face comes at 800 alone and has no italic. The text face runs from 400 to 700, with an italic at 400 for a quantity such as *B* or *I*; a unit stays upright, after a thin space: 0.24 N. In print body is 11 pt and the smallest label 8.5 pt.

## Layout

A 12-column grid, 1120 px wide with 28 px gutters and margins of at least 24 px; one column with 16 px margins on a phone. Prose keeps to about 66 characters a line. A worksheet, a progress note and an invoice are US Letter with 0.75 in margins. Ruled lines are 34 px apart on a screen and 29 px on paper, about 0.3 in, which is a student's own handwriting. A deck is 16:9 with one idea a slide.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 48 px. Leave more room for the answer than for the question. At 320 px the display sizes step down one level.

## Elevation & Depth

Paper lies on the table: a card has `--shadow-1`, a sheet `--shadow-2`, and `--shadow-3` is for a dialog. All are short, green-black and fall straight down. The filings' depth is in their picture and is lit from the upper left. Give a thing a line round it or a shade under it, not both.

The **surface gradient** behind every sheet is one pale yellow-green, a little lighter toward its foot.

## Shapes

Corners are sm 3 px for a sheet, md 10 px for buttons and cards, and lg 18 px for a dialog. A filing is a short stroke with round ends. A field line never crosses another, never stops in empty space, and always runs from north to south.

The **pattern** is filings in the field of a magnet just off the page, in a cover's top-right corner, inside the last 208 px of its 1600 px tile both ways. It is drawn for the card; on a pale page use the ornament. The **ornament** is a row of filings that starts loose and comes into line at the red end of a magnet.

## Motion & Micro-interaction

A section slides 8 px into its place in 300 ms, once; `--motion-ambient` is `none`.

The poster's magnet answers a hand. Push it, or take it by an end and turn it, and every filing swings round to the new field, the near ones first and hardest; leave it and the filings settle inside two seconds. The magnet stays where it was put, as a magnet does. From the keyboard, the arrows push it and Shift with an arrow turns it. When it lies still nothing is running. With reduced motion, without a script or on a slow device the picture stays as it was, and print shows it whole.

Everything else uses the motion tokens: 140 ms for a state change, 300 ms for something arriving, 220 ms for it leaving.

## Voice & Content Strategy

Lodestone writes as a good tutor talks: a short question, then silence while somebody thinks. `VOICE.md` holds the detail:

- **Tone:** curious, plain and on the student's side.
- **Questions:** one thing at a time, and a guess before the sum.
- **Progress:** what she can do, never what she scored: Mara can draw a field now.
- **Units:** always there, always upright: 0.40 T, 3.0 A.
- **Figures:** digits for quantities and money; words for one to ten in a sentence.
- **Dates:** Feb 11; Tuesday, March 16.

## Components

- **Field:** iron filings around a bar magnet, for the top of a page. It is whole as a picture, and the filings follow the magnet when its script runs: `@components/field/field.html`
- **Worksheet:** questions, a figure and ruled lines to write on, with the answers upside down at the foot: `@components/worksheet/worksheet.html`
- **Progress note:** three to eight things a student could or could not do, then and now, as filings that come into line, always with the words: `@components/progress-note/progress-note.html`
- **Lesson invoice:** each lesson by its date and what it was about, then the sum and what is left to pay: `@components/lesson-invoice/lesson-invoice.html`
- **Buttons:** red `button-primary` and slate `button-secondary`, both with white type by day and near-black by night; label-lg, md corners, 48 px high. One primary action a page. On the card a button is black.
- **Link:** red, underlined; pale coral by night.
- **Card:** a raised near-white with `--shadow-1`, md corners and no border.
- **Callout:** surface-variant with md corners, for a note such as "Try it with a real magnet first".
- **Table:** `table-header` in label-md on surface-variant; rows ruled 1 px in the outline colour; sums right-aligned.
- **Divider:** a 2 px rule, or the filings between two parts of a page.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** label-sm in red on surface-variant, for a status such as For Tuesday.
- **Status done:** label-md in slate beside Paid, always with the word.
- **Highlight:** title-md in ochre, for the thing to do at home.
- **Icon:** neutral, line-drawn at text size; never an atom, a light bulb or a mortarboard.
- **Error text:** the error colour, saying what is wrong and what to do.
- **Code:** the reader's monospace on surface-variant.

## Do's and Don'ts

- Do work out a field line before you draw it. A student will copy it.
- Do put the word beside the filings: Not yet, With a hint, On her own.
- Do leave room for a wrong answer and its correction.
- Do try the worksheet yourself with a pencil before you print ten.
- Don't use red for a mistake. Red is north.
- Don't set words on the filings. The left half of the wide picture is kept clear for them.
- Don't turn the picture of the field: its light comes from the upper left.
- Don't write "unlock your potential", "fun with physics" or "struggling".

## Decisions

- The calling card is the filing that turns, because it is how the subject shows what cannot be seen, and because it can say how far a student has come without a score (Purpose, D-05, D-10).
- The band is yellow card, `#dfe88f`. Filings are shaken on white paper in most books; on card they are easier to see, and it is what a school has (D-17).
- Red is the accent, because a bar magnet's north end is painted red, so a link, a number and a north pole are one colour (D-14).
- The ground is `#f3f7d6`, the palest of the card (D-83).
- Waives D-13: the ground carries more colour than most, because it is the same card as the cover; at the usual strength the page turns grey-white and the design loses the one thing a student would know it by.
- By night the band is `#656f22` with white type and pale filings. The poster's own cover stays yellow card, a little darker, because it is a thing on a table and not a page.
- The poster's cover is one magnet off to the right with its field running off three edges, and the name on the empty card beside it. The filings are kept away from the words, as a hand would sweep them (D-51, D-77).
- The magnet is a plain bar, half red and half white. A horseshoe is a cartoon of a magnet, and its field is no use to a beginner.
- The magnet stays where it is put. A magnet does not go home when it is let go, and a student would notice (D-43, Temperament).
- The figure on the worksheet is worked out from the ends of the magnet, step by step, and so is the corner of a cover. A field drawn by eye is usually wrong near the ends, where the question is.
- The answers are at the foot and upside down. On another sheet they get lost, and the right way up they get read.
- A progress note has three states and no numbers. A parent can do something with "With a hint" and nothing with 6 out of 10.
- Gabarito over STIX Two Text: one is for the wall and the other for the page. Neither is a face that interfaces use (D-21).
- The scale ratio is 1.25 on a 17 px body, because a worksheet is read at arm's length with a pencil in the way (D-23, D-24).
- The filings in a corner are `--pattern` and the row that comes into line is `--ornament`: a cover gets the field, a page gets the turning (D-39).
- Shadows are green-black, short and straight down. `--surface-raised` is a step lighter than the ground, so a sheet needs no line (D-35, D-41).
- `--initial-letter` is `normal`: a worksheet has no drop cap. `--motion-enter` is a slide of 8 px, once (D-42).
- Strand Physics, its tutor, the student and the family are invented (D-56).
- Rejected: an atom, a chalkboard and handwriting. It is every tutor's window, and none of it is physics.
- Rejected: a rainbow of highlighters. A student's page is already covered in them.
