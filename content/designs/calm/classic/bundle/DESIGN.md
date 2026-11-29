---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Classic
description: A sturdy serif for headings over a clean geometric sans, navy and ink on white, fine rules, set for paper. For CVs, cover letters and anything that will be printed or read as a PDF.
colors:
  primary: "#23466b"
  on-primary: "#ffffff"
  secondary: "#3a4250"
  on-secondary: "#ffffff"
  tertiary: "#2b6460"
  neutral: "#8a929c"
  surface: "#ffffff"
  on-surface: "#1a1e24"
  surface-variant: "#f3f5f8"
  on-surface-variant: "#5f6873"
  outline: "#d3dae3"
  error: "#a3261c"
  dark:
    primary: "#9dbbe0"
    on-primary: "#14171c"
    secondary: "#c9d1dc"
    on-secondary: "#14171c"
    tertiary: "#8fcdc5"
    neutral: "#7d8692"
    surface: "#14171c"
    on-surface: "#e8ebef"
    surface-variant: "#1d2128"
    on-surface-variant: "#aab3bf"
    outline: "#333a44"
    error: "#f4a497"
typography:
  display-lg:
    fontFamily: Bikeshed Classic Serif, serif
    fontSize: 40px
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.01em
  display-md:
    fontFamily: Bikeshed Classic Serif, serif
    fontSize: 34px
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: -0.008em
  display-sm:
    fontFamily: Bikeshed Classic Serif, serif
    fontSize: 30px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: -0.005em
  headline-lg:
    fontFamily: Bikeshed Classic Serif, serif
    fontSize: 26px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.005em
  headline-md:
    fontFamily: Bikeshed Classic Serif, serif
    fontSize: 21px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: 0em
  headline-sm:
    fontFamily: Bikeshed Classic Serif, serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Classic Serif, serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Classic Serif, serif
    fontSize: 15px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Classic Sans, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.005em
  body-lg:
    fontFamily: Bikeshed Classic Sans, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Classic Sans, sans-serif
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Classic Sans, sans-serif
    fontSize: 13.5px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Classic Sans, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.06em
  label-md:
    fontFamily: Bikeshed Classic Sans, sans-serif
    fontSize: 12px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.08em
  label-sm:
    fontFamily: Bikeshed Classic Sans, sans-serif
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.04em
  code-md:
    fontFamily: ui-monospace, monospace
    fontSize: 13.5px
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
    textColor: "{colors.primary}"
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

Classic is a well-made CV on good paper: a sturdy, open serif for the name and the headings, a clean geometric sans for everything read, ink and one navy on white, and fine rules that organise the page without boxing it in. It is set for print first, as fixed Letter sheets with their margins built in, and the screen shows the same sheets.

Use it for documents a reader judges partly by how they look and often prints: a CV, a cover letter, a reference, a formal letter, a certificate or a one-page summary that goes into a pack of papers. Do not use it for dense technical material or for decks; Technical and Bikeshed suit those.

Two faces share the page. Bikeshed Classic Serif, a renamed subset of Charis SIL (itself drawn from Bitstream Charter), sets the name, headings and roles at 700, with its regular weight for a quieter title. Bikeshed Classic Sans, a renamed subset of Nunito Sans, a geometric sans in the spirit of the classic Swiss and Parisian faces, sets body text, contact lines and the small tracked labels, with a true italic.

The sample logo is a navy seal: a fine double ring around a small lozenge. It has no letters, so it never contradicts the name on a letterhead; most CVs leave it out, and a firm's letter replaces it with its own mark.

## Colors

Colour is used as a printer would use a second ink: rarely, and so that the page still works in black and white.

- **Primary, navy `#23466b`:** the name on a CV or letterhead, section labels, links on screen. Nothing else.
- **On-primary, white:** text on navy, which in this design means a button on screen or a cover band.
- **Secondary, slate `#3a4250`:** a secondary button, or a second dark tone that is not the accent.
- **Tertiary, deep teal `#2b6460`:** a small mark of distinction, such as a "current" role or a dated award. One per page at most.
- **Neutral `#8a929c`:** list markers and the dots between dates and places.
- **Surface, white, and on-surface `#1a1e24`:** paper and a cool near-black ink.
- **Surface-variant `#f3f5f8` and on-surface-variant `#5f6873`:** a pale panel for an aside on screen; dates, places, captions and the page footer.
- **Outline `#d3dae3`:** the fine rules between sections, under headings and between rows.
- **Error `#a3261c`:** an error on screen. A printed CV or letter has none.

In the dark scheme the paper becomes `#14171c` and the ink `#e8ebef`, and the navy lightens to `#9dbbe0` so links stay legible. Printing always uses the light scheme.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 16.7:1 | 15.0:1 |
| on-surface-variant on surface | 5.7:1 | 8.5:1 |
| primary on surface (links) | 9.7:1 | 9.1:1 |
| on-primary on primary | 9.7:1 | 9.1:1 |
| on-secondary on secondary | 10.1:1 | 11.7:1 |
| error on surface | 7.4:1 | 9.1:1 |

## Typography

In print, sizes are set in points from the design's own: 15 px body is 9.75 pt, 13.5 px is 8.75 pt, and a 40 px name is 26.25 pt.

- **Display, 40, 34 and 30 px at 700:** a name on a CV or a letterhead, a certificate's title. Once per document.
- **Headline, 26, 21 and 17 px at 700:** a document's title and its section headings.
- **Title, 17 and 15 px in the serif at 700, 14 px in the sans:** a role and employer, a degree and school, a referee's name; the sans title for a sub-group inside a role.
- **Body, 17, 15 and 13.5 px at 400:** 15 px at 1.55 is the reading size, the size of a printed CV; 13.5 px for dense entries, dates and the page footer; 17 px for the opening paragraph of a letter.
- **Label, 13 and 12 px at 700, tracked 0.06 to 0.08 em:** section labels such as Experience, in navy, over a fine rule; dates in a margin; contact lines.

Use the sans italic for titles of works, publications and foreign words. Both faces have tabular figures by default, so dates and amounts line up without help.

## Layout

Each page is a fixed US Letter sheet; its padding is the margin, about 0.6 in, so the page looks the same whatever the print dialog's margin setting. A CV runs to two sheets at most and breaks between entries, never inside one; each sheet carries a small footer with the name and the page, "1 / 2". A letter keeps the sender, the date, the recipient and the salutation in their customary places. Switching to A4 is a single line in the document, as its `AGENTS.md` says.

Spacing: xs 4 px between a role and its dates, sm 8 px between lines of an entry, md 16 px between entries and paragraphs, lg 24 px before a section label, xl 40 px between the letterhead and the body of a letter. On screen, below the sheet's width, the sheets become plain full-width cards; at 320 px a side column folds under the main one.

## Elevation & Depth

On paper, none: shadows and tints cost ink and look like a template in a reader's hand. On screen, a sheet sits on a pale backdrop with a gentle paper shadow (`--shadow-2`: a 1 px contact shade and a soft 24 px fall), so it reads as a page. `--shadow-1` is the faintest contact shade, for a card. Print drops both, and the sheet is the page.

## Shapes

Corners are nearly square, because printed matter is: sm 2 px, md 3 px, lg 4 px, and full only for a small round marker. Rules are fine: 0.75 px in the outline colour, with a 1.5 px navy rule under the name.

The **ornament** is a fine rule with a small open lozenge at its centre, in navy, for the break between a letter's body and its enclosures, or under a certificate's title. Use it at most once a document.

## Motion & Micro-interaction

Almost none. On screen, a sheet fades in over 360 ms when the page opens, and links and buttons change colour in 100 ms. Print is still, and a reader who asks for reduced motion sees nothing move.

## Voice & Content Strategy

Classic writes as a careful professional writes to someone they respect. `VOICE.md` holds the detail:

- **Tone:** formal, courteous and concise. Confident claims, each one checkable.
- **Achievements, not duties:** a verb and a result, with a number where there is one: "Cut month-end close from 9 days to 4."
- **Capitalization:** sentence case for headings; capitals only in tracked labels.
- **Dates:** March 2024 – present, with an en dash; full dates in letters (14 April 2026 or April 14, 2026, matching the reader's country).
- **Spelling:** the reader's own: British for a UK employer, American for a US one, never mixed.
- **Letters:** open with the reason for writing, close with what happens next, sign with the full name.

## Components

- **Buttons:** on screen only, navy `button-primary` and slate `button-secondary`, label-lg, md corners. A printed page has none.
- **Link:** navy in the body size, underlined. In print, write the address out in full, since a reader cannot click paper.
- **Card:** white with a fine outline and lg corners, for a referee or a project on screen.
- **Callout:** pale with md corners, for an aside such as "Available from June 2026". Prints as plain text inside a fine rule.
- **Table:** `table-header` in label-md on the pale variant, fine `divider` rules, tabular figures. Use one for a publication list or a schedule, never to lay out a CV.
- **Divider:** the outline, 0.75 px, between sections; the 1.5 px navy rule only under the name.
- **Caption:** body-sm in on-surface-variant, for dates, places and notes.
- **Badge:** label-sm in navy on the pale variant with full corners, for a status such as "Current".
- **Status done:** label-md in teal, for a distinction or a completed qualification.
- **Icon:** neutral, small, beside a contact line at most.
- **Error text:** error, on screen only.
- **Code:** monospace on the pale variant, sm corners.

## Do's and Don'ts

- Do check every page on US Letter and on A4 before sending it.
- Do keep a CV to two sheets at most, and break pages between entries.
- Do let the name and the section labels be the only things in colour on a printed page.
- Do use the serif for the name, headings and roles, and the sans for everything read.
- Do write a web address out in full on anything that may be printed.
- Don't set body text below 13.5 px (8.75 pt).
- Don't add a photo, a skills bar, a rating out of five or an icon per section.
- Don't use colour as the only way to tell two things apart; a printout may be black and white.
- Don't fake small capitals by shrinking capital letters; use a tracked label.
- Don't use a second accent colour, a shadow or a tinted background in print.
