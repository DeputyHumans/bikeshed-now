---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Classic
description: A text serif in black ink on white, set for paper. For CVs, cover letters and anything that will be printed or read as a PDF.
colors:
  primary: "#7a2418"
  on-primary: "#ffffff"
  secondary: "#3d3a35"
  on-secondary: "#ffffff"
  tertiary: "#7a5c1e"
  neutral: "#857f75"
  surface: "#ffffff"
  on-surface: "#1c1a17"
  surface-variant: "#f6f3ec"
  on-surface-variant: "#58534b"
  outline: "#d8d2c6"
  error: "#a3261c"
  dark:
    primary: "#eba596"
    on-primary: "#1c1a17"
    secondary: "#d9d3c7"
    on-secondary: "#1c1a17"
    tertiary: "#d8b773"
    neutral: "#8f897e"
    surface: "#1c1a17"
    on-surface: "#ede8df"
    surface-variant: "#27241f"
    on-surface-variant: "#b8b1a4"
    outline: "#413c34"
    error: "#f4a497"
typography:
  display-lg:
    fontFamily: Bikeshed Classic Serif, serif
    fontSize: 42px
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: -0.01em
  display-md:
    fontFamily: Bikeshed Classic Serif, serif
    fontSize: 36px
    fontWeight: 600
    lineHeight: 1.12
    letterSpacing: -0.008em
  display-sm:
    fontFamily: Bikeshed Classic Serif, serif
    fontSize: 31px
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: -0.005em
  headline-lg:
    fontFamily: Bikeshed Classic Serif, serif
    fontSize: 28px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: -0.005em
  headline-md:
    fontFamily: Bikeshed Classic Serif, serif
    fontSize: 22px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: 0em
  headline-sm:
    fontFamily: Bikeshed Classic Serif, serif
    fontSize: 18px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Classic Serif, serif
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Classic Serif, serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Classic Serif, serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Classic Serif, serif
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Classic Serif, serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Classic Serif, serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Classic Serif, serif
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.01em
  label-md:
    fontFamily: Bikeshed Classic Serif, serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.05em
  label-sm:
    fontFamily: Bikeshed Classic Serif, serif
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.06em
  code-md:
    fontFamily: ui-monospace, monospace
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
rounded:
  sm: 2px
  md: 3px
  lg: 4px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 40px
motion:
  fast:
    duration: 100ms
    timingFunction: ease-out
  normal:
    duration: 180ms
    timingFunction: ease-in-out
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
    padding: 24px
  callout:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 16px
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

Classic is a well-made letter on good paper: black ink, one text serif at book sizes, generous margins and a single dark red accent used the way a signature is. It is set for print first, A4 and US Letter alike, and the screen shows the same page.

Use it for documents a reader judges partly by how they look and often prints: a CV, a cover letter, a reference, a formal letter, a certificate or a one-page summary that goes into a pack of papers. Do not use it for dense technical material or for decks; Technical and Bikeshed suit those.

The design has one face, Bikeshed Classic Serif, a renamed subset of Source Serif 4, with a real italic. Everything that would decorate, such as boxes, tints, icons and shadows, is left out, because on paper they cost ink and in a reader's hand they look like a template.

## Colors

Colour is used as a printer would use a second ink: rarely, and so that the page still works in black and white.

- **Primary, oxblood `#7a2418`:** links on screen, the name on a CV or letterhead, and the rule under it. Nothing else.
- **On-primary, white:** text on primary, which in this design means only a button on screen.
- **Secondary, warm charcoal `#3d3a35`:** a heading band or a secondary button, when a page needs a second dark tone that is not the accent.
- **Tertiary, bronze `#7a5c1e`:** a small mark of distinction, such as a dated award or a "current" role. One per page at most.
- **Neutral `#857f75`:** list markers, icons and the dots between dates and places.
- **Surface, white, and on-surface `#1c1a17`:** paper and a warm near-black ink. Print backgrounds are usually off, so the surface stays white.
- **Surface-variant `#f6f3ec` and on-surface-variant `#58534b`:** a cream panel for an aside on screen; secondary text such as dates, places and captions.
- **Outline `#d8d2c6`:** hairline rules between sections and under headings.
- **Error `#a3261c`:** an error on screen. A printed CV or letter has none.

In the dark scheme the paper becomes `#1c1a17` and the ink `#ede8df`, and the oxblood lightens to `#eba596` so links stay legible. Printing always uses the light scheme.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 17.4:1 | 14.2:1 |
| on-surface-variant on surface | 7.6:1 | 8.2:1 |
| primary on surface (links) | 10.0:1 | 8.6:1 |
| on-primary on primary | 10.0:1 | 8.6:1 |
| on-secondary on secondary | 11.3:1 | 11.7:1 |
| error on surface | 7.4:1 | 8.8:1 |

## Typography

One family carries the whole page: Bikeshed Classic Serif, weights 400 to 700 with a true italic, optical size fixed for text. Code, rare in this design, uses the reader's monospace.

In print, 16 px is 12 pt, 14 px is 10.5 pt and 28 px is 21 pt.

- **Display, 42, 36 and 31 px at 600:** a name on a CV or a letterhead, a certificate's title. Once per document.
- **Headline, 28, 22 and 18 px:** a document's title and its section headings. The smallest is bold, so a section heading holds its own beside 16 px text.
- **Title, 18, 16 and 14 px:** a role and employer, a degree and school, a referee's name.
- **Body, 18, 16 and 14 px at 400:** 16 px at 1.5 line height is the reading size; 14 px for dense CV entries and footnotes; 18 px for the opening paragraph of a letter.
- **Label, 15, 13 and 12 px at 600:** section labels set in capitals with the tracking given here, dates in a margin, contact lines.

Use the italic for titles of works, publications and foreign words, and for nothing that a reader must find quickly. The figures are tabular by default, so dates and amounts line up without help. There are no small capitals in the shipped subset: a label in capitals at label-md, tracked out, stands in for them.

## Layout

Margins are wide and the measure is short. On paper use 16 mm margins on A4 and on US Letter, and keep text to about 62 characters a line; on screen, the same measure, centred.

Spacing: xs 4 px between a role and its dates, sm 8 px between lines of an entry, md 16 px between entries and paragraphs, lg 24 px before a section heading, xl 40 px between the letterhead and the body of a letter. A CV fits one page where it can and breaks only between entries, never inside one. A letter keeps the sender, the date, the recipient and the salutation in their customary places, each separated by md.

On a phone at 320 px the page becomes one column, a side column folds under the main one, and margins fall to md.

## Elevation & Depth

None. Paper is flat, and so is this design: no shadows, no raised cards, no tinted bands in print. Structure comes from type, space and the hairline outline rule.

## Shapes

Corners are nearly square, because printed matter is: sm 2 px, md 3 px, lg 4 px, and full only for a small round marker. Buttons, which exist only on screen, use md.

## Motion & Micro-interaction

Almost none. Links and buttons change colour in 100 ms on screen; nothing else moves. Durations become zero when a reader asks for reduced motion.

## Voice & Content Strategy

Classic writes as a careful professional writes to someone they respect. `VOICE.md` holds the detail:

- **Tone:** formal, courteous and concise. Confident claims, each one checkable.
- **Achievements, not duties:** a verb and a result, with a number where there is one: "Cut month-end close from 9 days to 4."
- **Capitalization:** sentence case for headings; capitals only in tracked labels.
- **Dates:** March 2024 – present, with an en dash; full dates in letters (14 April 2026 or April 14, 2026, matching the reader's country).
- **Spelling:** the reader's own: British for a UK employer, American for a US one, never mixed.
- **Letters:** open with the reason for writing, close with what happens next, sign with the full name.

## Components

- **Buttons:** on screen only, oxblood `button-primary` and charcoal `button-secondary`, label-lg, md corners. A printed page has none.
- **Link:** oxblood in the body size, underlined. In print, write the address out in full, since a reader cannot click paper.
- **Card:** white with an outline and lg corners, for a referee or a project on screen.
- **Callout:** cream with md corners, for an aside such as "Available from June 2026". Prints as plain text inside a hairline rule.
- **Table:** `table-header` in label-md on cream, hairline `divider` rules, tabular figures. Use one for a publication list or a schedule, never to lay out a CV.
- **Divider:** the outline, 1 px, under the name and between sections.
- **Caption:** body-sm in on-surface-variant, for dates, places and notes.
- **Badge:** label-sm on cream with full corners, for a status such as "Current".
- **Status done:** label-md in bronze, for a distinction or a completed qualification.
- **Icon:** neutral, small, beside a contact line at most.
- **Error text:** error, on screen only.
- **Code:** monospace on cream, sm corners.

## Do's and Don'ts

- Do check every page on A4 and on US Letter before sending it.
- Do keep a CV to one page where the career allows, and break pages between entries.
- Do let the name be the only thing in colour on a printed page.
- Do use the italic for titles of works, and tabular figures for dates and amounts.
- Do write a web address out in full on anything that may be printed.
- Don't set body text below 14 px (10.5 pt).
- Don't add a photo, a skills bar, a rating out of five or an icon per section.
- Don't use colour as the only way to tell two things apart; a printout may be black and white.
- Don't fake small capitals by shrinking capital letters.
- Don't use a second accent colour, a shadow or a tinted background in print.
