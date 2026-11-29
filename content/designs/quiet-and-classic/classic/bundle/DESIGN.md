---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Classic
description: A sturdy serif for the name and headings over a clear grotesque, navy and ink on near-white paper, fine rules, set for paper. For CVs, cover letters and anything that will be printed or read as a PDF.
colors:
  primary: "#1a3363"
  on-primary: "#ffffff"
  secondary: "#5c769b"
  on-secondary: "#ffffff"
  tertiary: "#2b6460"
  neutral: "#8a929c"
  surface: "#f7f9fc"
  on-surface: "#1a1e24"
  surface-variant: "#eceff5"
  on-surface-variant: "#5f6873"
  outline: "#d3dae3"
  error: "#a3261c"
  band: "#152235"
  on-band: "#ffffff"
  dark:
    primary: "#a1b9de"
    on-primary: "#14171c"
    secondary: "#758eb1"
    on-secondary: "#14171c"
    tertiary: "#b3e3dc"
    neutral: "#7d8692"
    surface: "#14171c"
    on-surface: "#e8ebef"
    surface-variant: "#242a32"
    on-surface-variant: "#aab3bf"
    outline: "#333a44"
    error: "#f4a497"
    band: "#1b2a43"
    on-band: "#e8ebef"
typography:
  display-lg:
    fontFamily: Bikeshed Classic Serif, serif
    fontSize: 40px
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.02em
  display-md:
    fontFamily: Bikeshed Classic Serif, serif
    fontSize: 33px
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: -0.018em
  display-sm:
    fontFamily: Bikeshed Classic Serif, serif
    fontSize: 27.5px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: -0.015em
  headline-lg:
    fontFamily: Bikeshed Classic Serif, serif
    fontSize: 27.5px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.012em
  headline-md:
    fontFamily: Bikeshed Classic Serif, serif
    fontSize: 23px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: -0.008em
  headline-sm:
    fontFamily: Bikeshed Classic Serif, serif
    fontSize: 19px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Classic Serif, serif
    fontSize: 19px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Classic Serif, serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Classic Text, sans-serif
    fontSize: 13.5px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Classic Text, sans-serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Classic Text, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Classic Text, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Classic Text, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.06em
  label-md:
    fontFamily: Bikeshed Classic Text, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.08em
  label-sm:
    fontFamily: Bikeshed Classic Text, sans-serif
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
    duration: 0ms
    timingFunction: linear
  normal:
    duration: 0ms
    timingFunction: linear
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

**Purpose.** For whoever reads a CV, a cover letter or a reference, on paper or as a PDF, and decides something about its writer. In the first second they should feel a careful person sent it: a name set with weight, a fine navy rule beneath it, nothing that shouts.

**Temperament.** Density 2, tempo 1, motion 0. A page that holds a career on two sheets, a slow and even rhythm with one large name, and nothing that moves.

**Stance.** Quiet: navy only in the name, the section labels and one fine rule; everything else is ink on paper.

**Calling card.** A navy hairline under the name: twice `--rule-weight`, 1.5 px of navy below the name on a CV or a letterhead, the only colour a printed page carries beside the name itself. On a page that opens on its paper the hairline runs under the name with `--ornament` above it, a short navy rule with a dot at its centre.

Classic is a well-made CV on good paper. It takes its look from the things it is printed beside: an engraved letterhead, a bound report, a certificate in a frame. A sturdy, open serif sets the name and the headings; a clear, slightly grotesque sans sets everything that is read; the paper is a near-white with the faintest cool tint, and the one colour is a deep navy, used as a printer would use a second ink.

Two faces share the page. Bikeshed Classic Serif, a renamed subset of Charis SIL (itself drawn from Bitstream Charter), sets the name, headings and roles at 700 and an employer or a recipient at 400. Bikeshed Classic Text, a renamed subset of Hanken Grotesk, sets body text, contact lines and the small tracked labels, with a true italic and figures that line up by default.

It is set for print first, as fixed Letter sheets with their margins built in, and the screen shows the same sheets. Use it for a CV, a cover letter, a reference, a formal letter, a certificate or a one-page summary that goes into a pack of papers. For dense technical material or for decks, Technical and Bikeshed suit better.

What is real and what is a stand-in: nothing here is a person's own material. The sample logo, a blank embossed seal with a scalloped edge and no letters, is a placeholder that most CVs leave out and a firm's letter replaces with its own mark; Imogen Hale and her figures are made up.

## Colors

Colour is used as a printer would use a second ink: rarely, and so that the page still works in black and white.

- **Primary, navy `#1a3363`:** the name, section labels, links on screen, the rule under the name. Nothing else.
- **On-primary, white:** text on navy, which here means a button on screen.
- **Secondary, steel `#5c769b`:** the navy thinned, as a printer tints a second ink: a secondary button, and the lighter series beside navy in a chart.
- **Tertiary, deep teal `#2b6460`:** a small mark of distinction, such as a current role. One per page at most.
- **Neutral `#8a929c`:** list markers and the dots between dates and places.
- **Surface `#f7f9fc` and on-surface `#1a1e24`:** paper with the faintest cool tint, and a cool near-black ink.
- **Surface-variant `#eceff5` and on-surface-variant `#5f6873`:** a pale panel for an aside on screen; dates, places, captions and the page footer.
- **Outline `#d3dae3`:** the fine rules between sections and rows.
- **Error `#a3261c`:** an error on screen. A printed CV has none.
- **Band `#152235` and on-band, white:** the ground behind a cover or a letterhead's band, a deep navy-ink (`#152235` into `#101b2b`), darker than the accent so that navy in type still stands out against it.

In the dark scheme the paper becomes `#14171c`, the ink `#e8ebef`, the navy lightens to `#a1b9de` so links stay legible, and a sheet or a card is lifted a step to `#1b1f26` instead of throwing a shadow, with panels and table heads a step further at `#242a32`. The band stays deep by night, a navy-ink a step above the page (`#1f2f4b` into `#18263d`) with light type, so a cover is never the brightest thing in a dim room. Printing always uses the light scheme.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 15.9:1 | 15.0:1 |
| on-surface-variant on surface | 5.4:1 | 8.5:1 |
| primary on surface (links) | 11.7:1 | 9.0:1 |
| on-primary on primary | 12.4:1 | 9.0:1 |
| on-secondary on secondary | 4.7:1 | 5.4:1 |
| error on surface | 7.0:1 | 9.1:1 |
| on-band on band | 16.0:1 | 12.0:1 |

**Charts** are rare in a CV and common in a summary pack. They take, in order: navy `#1a3363`, steel `#5c769b`, deep teal `#2b6460`, then the grey `#5f6873` and bronze `#7e5c2a`, each at 3.7:1 or more on the paper. Navy, teal and steel step from dark to light (OKLCH lightness 0.33, 0.46 and 0.56) as well as in hue, so they stay apart as bars side by side and in a black-and-white print; label each series directly. By night they step the other way round the light navy: steel `#758eb1`, light navy `#a1b9de`, pale teal `#b3e3dc`. Quantities use a ramp of the navy from `#eceff5` to `#1a3363`.

## Typography

Scale ratio 1.2, from 16 px body text: 13.5, 16, 19, 23, 27.5, 33 and 40 px. In print the sizes are set in points: 16 px body is 10.5 pt, 14 px is 9.25 pt, and a 33 px name is 21.75 pt.

- **Display, 40, 33 and 27.5 px, serif at 700:** a name on a CV (33 px) or a letterhead, a certificate's title (40 px). Once per document. Tracked in by −0.015 to −0.02 em and set at 1.1 to 1.15.
- **Headline, 27.5, 23 and 19 px, serif at 700:** a document's title and its section headings.
- **Title, 19 px serif at 700, 16 px serif at 400, 13.5 px sans at 600:** a role, then the employer or school beneath it in the regular serif, then a sub-group inside a role in the sans.
- **Body, 19, 16 and 14 px at 400:** 16 px at 1.55 is the reading size of a printed CV, kept under 75 characters a line; 14 px for dense entries, dates and the page footer; 19 px for the opening paragraph of a letter.
- **Label, 14, 13 and 12 px at 600 to 700, tracked 0.06 to 0.08 em:** section labels such as Experience in navy capitals over a fine rule; dates in a margin; contact lines.

Use the text face's true italic for titles of works, publications and foreign words. Hanken Grotesk's figures are tabular by default, so dates, amounts and totals line up without help; Charis SIL's figures are proportional, so keep them to a year or a number in a heading, never a column.

## Layout

Each page is a fixed US Letter sheet; its padding is the margin, 0.6 in or more on every side, so the page looks the same whatever the print dialog's margin setting. The grid is one text column with an optional side column a third as wide for dates, set with a lg gutter, the same on every sheet. A CV runs to two sheets at most and breaks between entries, never inside one; each sheet carries a footer with the name and the page, "1 / 2". A letter keeps the sender, the date, the recipient and the salutation in their customary places. Switching to A4 is one pair of properties in the document, as its `AGENTS.md` says.

Spacing: xs 4 px between a role and its dates, sm 8 px between lines of an entry, md 16 px between entries and paragraphs, lg 24 px before a section label, xl 40 px between the letterhead and the body of a letter. On screen, below the sheet's width, the sheets become full-width pages; at 320 px a side column folds under the main one.

## Elevation & Depth

On paper, none: shadows and tints cost ink and look like a template in a reader's hand. On screen by day, a sheet sits on a pale backdrop with a gentle paper shadow (`--shadow-2`: a 1 px contact shade and a soft fall, ink-tinted, from one light above), so it reads as a page, and the shadow is a card's only edge. `--shadow-1` is the faintest contact shade; `--shadow-3` lifts the one thing that floats. By night all three are none: a shadow on a dark page is a black smear, so a sheet or a card is lifted by lightness instead, `#1b1f26` on a desk the colour of the page. Print drops them all, and the sheet is the page.

## Shapes

Corners are nearly square, because printed matter is: sm 2 px, md 3 px, lg 4 px, and full only for a small round marker. Rules are fine: 0.75 px (`--rule-weight`) in the outline colour between sections, and twice that, 1.5 px, in navy under the name.

The **ornament** is a short navy rule with a dot at its centre, as an engraver sets one under a name, for the break between a letter's body and its enclosures, or under a certificate's title; by night it is the light navy. Use it at most once a document.

## Motion & Micro-interaction

None. Both durations are 0 ms and nothing fades or moves: a sheet is there when the page opens, as paper is. Print is still, and so is every screen.

## Voice & Content Strategy

Classic writes as a careful professional writes to someone they respect. `VOICE.md` holds the detail:

- **Tone:** formal, courteous and concise. Confident claims, each one checkable.
- **Entries, not duties:** a verb and what was made or changed, with a number where the person gave one.
- **Capitalization:** sentence case for headings; capitals only in tracked labels.
- **Dates:** March 2024 – present, with an en dash; full dates in letters, in the reader's own order (April 14, 2026 for a US reader).
- **Spelling:** the reader's own: British for a UK employer, American for a US one, never mixed.
- **Letters:** open with the reason for writing, close with what happens next, sign with the full name.

## Components

- **Buttons:** on screen only, navy `button-primary` and slate `button-secondary`, label-lg, md corners. A printed page has none.
- **Link:** navy in the body size, underlined. In print, write the address out in full, since a reader cannot click paper.
- **Card:** paper with lg corners and one edge: the faint paper shadow by day, a fine outline on the lifted sheet by night, for a referee or a project on screen.
- **Callout:** pale with md corners, for an aside such as "Available from June 2026". Prints as plain text inside a fine rule.
- **Table:** `table-header` in label-md on the pale variant, fine `divider` rules, tabular figures. Use one for a publication list or a schedule, never to lay out a CV.
- **Divider:** the outline at 0.75 px between sections; the 1.5 px navy rule only under the name.
- **Caption:** body-sm in on-surface-variant, for dates, places and notes.
- **Badge:** label-sm in navy on the pale variant with full corners, for a status such as Current.
- **Status done:** label-md in teal, for a completed qualification.
- **Icon:** neutral, small, beside a contact line at most.
- **Error text:** error, on screen only.
- **Code:** monospace on the pale variant, sm corners.

## Do's and Don'ts

- Do check every page on US Letter and on A4 before sending it.
- Do keep a CV to two sheets at most, and break pages between entries.
- Do let the name, the rule beneath it and the section labels be the only things in colour on a printed page.
- Do use the serif for the name, headings and roles, and the sans for everything read.
- Do write a web address out in full on anything that may be printed.
- Don't set body text below 14 px (9.25 pt).
- Don't add a photo, a skills bar, a rating out of five or an icon per section.
- Don't use colour as the only way to tell two things apart; a printout may be black and white.
- Don't fake small capitals by shrinking capital letters; use a tracked label.
- Don't use a second accent colour, a shadow or a tinted background in print.

## Decisions

- The text face is Hanken Grotesk, renamed Bikeshed Classic Text, in place of Nunito Sans, because a CV's reader should meet a clear, slightly old-fashioned grotesque with real italics and tabular figures, not the round face many interfaces already use (D-21).
- The display face stays Charis SIL, renamed Bikeshed Classic Serif, at 700 for the name and headings and 400 for the line beneath a role, because the Purpose is a page that looks like careful printing, and Charis was drawn for exactly that; the pair is new in the catalogue (D-08).
- The paper is a near-white with the faintest cool tint (`#f7f9fc`) and the ink a cool near-black, so the page does not glare on screen and still prints as plain white paper (D-13).
- The accent is a deep navy (`#1a3363`), darker and a little more saturated than before, because a second ink should read as nearly black from across a desk and as navy up close; it also keeps Classic apart from Plain's slate and Accessible's blue.
- The calling card is the navy hairline under the name, carried by `--rule-weight` at 0.75 px and doubled under the name by the templates, because a ruled letterhead is the oldest sign of care on paper and it survives a black-and-white printer.
- `--gradient-brand` is a deep navy-ink band (`#152235` into `#101b2b`), one hue's own range, because a cover or a letterhead band needs a ground for white type and the Stance keeps the navy accent itself to type and rules.
- `--gradient-accent`, a social card's ground, is the navy itself into the navy-ink, and a step lighter by night, because a card shared on its own may carry the one colour more fully than a page, and its light type must read on it in both schemes.
- `--shadow-1` to `--shadow-3` are ink-tinted paper shadows from one light above, on screen by day only, because a sheet on a desk is the picture the Purpose wants; print drops them.
- `--ornament` is a short navy rule with a centred dot (`graphics/dot-rule.svg`, and a light navy twin by night), for the one break a letter or certificate needs, drawn mid-height so on a page's rule it sits on the rule. The open lozenge it replaced was another design's motif (D-08).
- The sample logo is a blank embossed seal with a scalloped edge, because a certificate's seal is the subject's own material; the ring round a lozenge it replaced was another design's mark (D-45). The three logo properties name it in navy for the page, in white for the deep band in either scheme and in light navy for the dark page.
- The secondary is steel `#5c769b`, a tint of the navy, rather than a slate nearly as dark as the navy itself, so navy, teal and steel can be told apart as bars side by side and in grey (D-19).
- By night `--shadow-1` to `--shadow-3` are none, `--surface-raised` is the lifted `#1b1f26` and `--gradient-surface` the page colour, because a soft shadow on a dark ground reads as a heavy black smear and a raised sheet should be lighter than its desk (D-17).
- By night `--gradient-brand` stays a deep navy-ink a step lighter than the page, and the band's mark stays white, because a cover that turns pale at night is the brightest thing in a dim room (D-17).
- No motion at all, `--motion-enter: none` and both durations 0 ms, because the Temperament's motion is 0 and a sheet of paper does not arrive.
- The scale ratio is 1.2 from 16 px, because tempo 1 wants one large name and small, even steps after it; body moved from 15 px to 16 px so a printed CV reads at 10.5 pt.
- Rejected: an all-serif book page with old-style figures and a centred title, because dates and contact lines in a serif at small sizes print less clearly than in a grotesque, and a centred CV reads as a wedding invitation.
- Rejected: a modern two-column CV on a coloured sidebar, because a block of colour costs toner, breaks the black-and-white test and is the shape of a hundred templates.
