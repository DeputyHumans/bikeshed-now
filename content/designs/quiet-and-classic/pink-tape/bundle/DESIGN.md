---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Pink Tape
description: A small law practice's papers. Cream laid paper, a calm Baskerville and Garamond, numbered paragraphs, and the faded pink tape a brief is tied with, knotted across the corner of every first page and cover and crossing the desk under every sheet. For letters of advice, engagement letters, briefs to counsel and fee notes.
colors:
  primary: "#744470"
  on-primary: "#ffffff"
  secondary: "#262e3d"
  on-secondary: "#ffffff"
  tertiary: "#95825f"
  neutral: "#85796f"
  surface: "#f4ecdf"
  on-surface: "#26201f"
  surface-variant: "#ebe2d2"
  on-surface-variant: "#5c524c"
  outline: "#d9ccba"
  error: "#b3261e"
  band: "#a45a70"
  on-band: "#ffffff"
  dark:
    primary: "#f3bee6"
    on-primary: "#170a07"
    secondary: "#7f8fb0"
    on-secondary: "#170a07"
    tertiary: "#c7ad7e"
    neutral: "#8f7f77"
    surface: "#170a07"
    on-surface: "#efe6e1"
    surface-variant: "#241510"
    on-surface-variant: "#c7b5ad"
    outline: "#3f2e27"
    error: "#ff9d90"
    band: "#683546"
    on-band: "#f7e8ec"
typography:
  display-lg:
    fontFamily: Bikeshed Pink Tape Display, Georgia, serif
    fontSize: 47px
    fontWeight: 400
    lineHeight: 1.12
    letterSpacing: -0.015em
  display-md:
    fontFamily: Bikeshed Pink Tape Display, Georgia, serif
    fontSize: 39px
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: -0.015em
  display-sm:
    fontFamily: Bikeshed Pink Tape Display, Georgia, serif
    fontSize: 33px
    fontWeight: 400
    lineHeight: 1.15
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Pink Tape Display, Georgia, serif
    fontSize: 27px
    fontWeight: 400
    lineHeight: 1.22
    letterSpacing: -0.005em
  headline-md:
    fontFamily: Bikeshed Pink Tape Display, Georgia, serif
    fontSize: 23px
    fontWeight: 400
    lineHeight: 1.28
    letterSpacing: 0em
  headline-sm:
    fontFamily: Bikeshed Pink Tape Display, Georgia, serif
    fontSize: 19px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Pink Tape Text, Georgia, serif
    fontSize: 23px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Pink Tape Text, Georgia, serif
    fontSize: 19px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Pink Tape Text, Georgia, serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.005em
  body-lg:
    fontFamily: Bikeshed Pink Tape Text, Georgia, serif
    fontSize: 22px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Pink Tape Text, Georgia, serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0.005em
  body-sm:
    fontFamily: Bikeshed Pink Tape Text, Georgia, serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0.01em
  label-lg:
    fontFamily: Bikeshed Pink Tape Display, Georgia, serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.35
    letterSpacing: 0.02em
  label-md:
    fontFamily: Bikeshed Pink Tape Display, Georgia, serif
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.35
    letterSpacing: 0.03em
  label-sm:
    fontFamily: Bikeshed Pink Tape Display, Georgia, serif
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: 0.04em
rounded:
  sm: 1px
  md: 2px
  lg: 4px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 32px
  xl: 56px
motion:
  state-change:
    duration: 140ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 240ms
    timingFunction: cubic-bezier(0.2, 0.7, 0.2, 1)
  surface-exit:
    duration: 180ms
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
    padding: 4px
  status-done:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
    typography: "{typography.label-md}"
  highlight:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.label-md}"
  chart-third:
    backgroundColor: "{colors.tertiary}"
  icon:
    textColor: "{colors.neutral}"
  error-text:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
    typography: "{typography.body-md}"
---

## Overview

**Purpose.** For the clients of a small law practice and the counsel it instructs: the letter of advice a client reads twice, the engagement letter that sets out the fees, the brief to counsel with its numbered paragraphs, and the fee note. What a client should sense is a brief lifted from a clerk's shelf: cream laid paper, a calm serif, and the faded pink tape it is tied with.

**Temperament.** Density 2, tempo 1, motion 0. A page holds a full letter of advice at an easy measure; headings step up gently; nothing moves.

**Stance.** Quiet: a page opens on its laid paper, with colour only in the mauve ink of links, a figure and the rule under a title, and the pink tape in the corner; the dusty rose band is kept for covers, title slides and social cards.

**Calling card.** Faded pink tape: two flat strands crossing the top-right corner of the first page and of every cover, one turned over in a half-twist, tied off flat where they cross with two square-cut ends hanging from the knot, carried by `--pattern`; and two strands crossing the top-right corner of the laid-paper desk under every sheet, carried by `--gradient-surface`.

Pink Tape is drawn from the papers of a small practice: the cream laid paper a letter of advice goes out on, its chain lines faint against the light; the backsheet of a brief folded long and narrow; and the cotton tape, faded to a dusty pink, that a brief to counsel is tied with before it crosses the yard to chambers. The tape is flat and narrow, a working thing, never a bow or a sash.

Two faces share the work. Bikeshed Pink Tape Display, a renamed subset of Libre Baskerville, sets headings, figures and the small labels of a form: a transitional serif with a large eye, so a label stays readable at 12 px and a heading is calm rather than grand. Bikeshed Pink Tape Text, a renamed subset of EB Garamond, sets everything read: an old-face roman of the kind legal printing used for centuries, with a true italic for a case name and lining figures by default, so a date or a sum in a paragraph sits at the height of the capitals.

The sample logo is the brief itself, untied: its sheets folded lengthwise into a long, narrow packet lying at a tilt, the fold down one edge, the open edges along the other, and its endorsement in three short strokes across the top third. It carries no letters, so it never contradicts the practice a document names; a practice replaces it with its own mark.

## Colors

The palette is paper, ink and tape.

- **Surface `#f4ecdf` and on-surface `#26201f`:** cream laid paper and a warm black ink. By night a deep oak brown `#170a07` and a pale `#efe6e1`, short of white, like papers read by a lamp in chambers.
- **Primary, faded tape mauve `#744470`:** links, the rule under a title, a figure that stands alone, the first series of a chart. It is the tape's pink as ink takes it, dusky and quiet, 6.4:1 on the paper. By night a pale tape pink `#f3bee6`.
- **On-primary:** white by day; the night ink `#170a07` by night.
- **Band, dusty rose `#a45a70`, and on-band white:** covers, title slides and social cards, laid with faint chain lines; white holds 4.9:1. By night the same rose dimmed, `#683546`, with `#f7e8ec` on it at 8.1:1, so the night cover keeps the day's pairing of pink tape on rose.
- **Secondary, counsel's ink `#262e3d`:** a chart's second series and a second action, a slate black with blue in it. By night `#7f8fb0`.
- **Tertiary, backsheet tan `#95825f`:** a chart's third series only. By night `#c7ad7e`.
- **Neutral `#85796f`:** list markers, chart axes and icons.
- **Surface-variant `#ebe2d2` and on-surface-variant `#5c524c`:** the desk, table heads and quiet panels; captions, references and the endorsement on a backsheet. By night `#241510` and `#c7b5ad`.
- **Outline `#d9ccba`:** hairlines between parts. By night `#3f2e27`.
- **Error `#b3261e`:** errors, always with the word. By night `#ff9d90`.

For charts, use mauve, counsel's ink and backsheet tan, then the neutral, then hatching. They sit at three lightnesses, ink darkest, mauve between and tan lightest by day, and slate, tan and pink stepping up the same way by night, so bars side by side stay apart on a greyscale printout. A quantity is a ramp of mauve from the desk's cream to the primary. Each holds 3:1 or more on its paper.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 13.7:1 | 15.8:1 |
| on-surface-variant on surface | 6.5:1 | 9.8:1 |
| primary on surface (links) | 6.4:1 | 12.3:1 |
| on-primary on primary | 7.5:1 | 12.3:1 |
| on-band on band | 4.9:1 | 8.1:1 |
| error on surface | 5.6:1 | 9.7:1 |

## Typography

Scale ratio 1.2, from a body size of 19 px: 16, 19, 23, 27, 33, 39 and 47 px. A minor third keeps the headings calm, as a tempo of 1 asks, and the body is set large because EB Garamond is small on its body.

- **Display, 47, 39 and 33 px:** a cover's title in Baskerville at 400, tracked in by 0.015 em, leading 1.12; a figure that stands alone, a fee or a total, at 39 px and 700 so it wins by weight; a section's title at 33 px.
- **Headline, 27, 23 and 19 px:** a slide's or a section's heading in Baskerville, sentence case, the last at 700 for a run-in heading.
- **Title, 23, 19 and 16 px:** in Garamond at 600 and 700, for a party's name, a clause's heading and a table's caption.
- **Body, 22, 19 and 16 px at 400:** 19 px at 1.55 is the reading size, tracked open by 0.005 em as a small face needs; 22 px for a lede and a slide's text; 16 px for footnotes and references.
- **Label, 14, 13 and 12 px:** in Baskerville at 400, tracked 0.02 to 0.04 em: field names on an engagement letter, table heads and a backsheet's endorsement. Baskerville's large eye keeps them readable where Garamond would shrink.

EB Garamond's figures are lining and of one width by default, so a column of fees lines up and a date in running text sits at capital height; its proportional and old-style figures are kept for whoever asks. Baskerville's figures are lining and proportional, so a lone fee leaves no gap after a 1. In print body is 12.5 pt and the smallest label 8 pt.

## Layout

A single reading column of about 64 characters, 680 px, with a hanging margin to its left for paragraph numbers; wider pages add a narrow right column for references. A letter, a brief or a fee note is a US Letter sheet with 1 in margins, its size in one pair of properties beside its `@page` rule, every sheet numbered `2 / 5` in its footer. A deck is 16:9, one idea a slide.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 56 px. Numbered paragraphs are separated by md and their numbers hang in the margin; a heading takes lg above it; a signature block takes xl. On a phone at 320 px the hanging numbers move inside the column and the display sizes step down one level.

## Elevation & Depth

Paper on a desk, lit from one window. By day a sheet casts a contact shade and a short fall in warm black at low opacity; by night nothing casts a shadow, and a sheet is lifted a step in lightness from the oak desk with a hairline at its edge. Print drops every shadow.

The **surface gradient** is the desk the papers lie on: laid paper with its chain lines every 72 px, faint, and two strands of pink tape crossing its top-right corner as a brief is tied, each opaque with a deep rose keyline. So an invoice or a fee note sits on the practice's own desk even where no cover is drawn, within its first screen.

## Shapes

Paper corners: sm 1 px, md 2 px, lg 4 px, full only for an avatar. A sheet of laid paper is cut square; a soft round corner would read as an app.

The **pattern** is the tape: two flat strands, 34 and 36 px wide, entering through the top edge and crossing the top-right corner, one almost level and one steep. The level strand turns over in a half-twist that shows the tape's back, and where they meet they are tied off flat, the way a clerk ties a brief: a small knot and two ends about 90 px long hanging from it, each cut square, ending above y 130. Each strand has a fine woven line near each edge and no sheen, so it reads as flat cotton tape. Every part is opaque with a 4.5 px deep rose keyline, so the tape holds on the cream paper, on the dusty rose band and at the deck's half strength. It lies from x 1150 and above y 180 of its 1600 px tile, clear of a title; by night it is a brighter pink and carries the night cover on its own.

There is no **ornament**: on the paper hero the page draws its own rule under the title, in the mauve ink.

## Motion & Micro-interaction

None. Papers do not move, and a reader of a letter of advice is reading, not watching: `--motion-enter` and `--motion-ambient` are `none`. Interface feedback uses the motion tokens only: 140 ms for a state change, 240 ms for a surface entering, 180 ms for one leaving.

## Voice & Content Strategy

Pink Tape writes like a careful solicitor writing to a client who is not a lawyer: plain, exact and calm. `VOICE.md` holds the detail:

- **Tone:** measured and direct. The answer first, then the reasons.
- **Structure:** numbered paragraphs, one point each, so a reply can say "as to paragraph 4".
- **Terms:** a legal term once, with its meaning in plain words beside it.
- **Fees:** an hourly rate, an estimate of hours and a figure, never "competitive".
- **Dates:** March 31, 2028 in prose; never 31/3.

## Components

- **Buttons:** mauve `button-primary` with white type and counsel's ink `button-secondary`; label-lg in Baskerville, md corners, 44 px high. One primary action a page.
- **Link:** mauve, underlined; pale tape pink by night.
- **Card:** the raised sheet with `--shadow-2` by day and a hairline by night, lg corners.
- **Callout:** surface-variant with md corners, for a note such as "Time limits apply: see paragraph 7".
- **Numbered paragraphs:** an ordered list in the text face, its numbers in Baskerville hanging in the margin, md between paragraphs.
- **Table:** `table-header` in label-md on surface-variant, hairline rows, fees right-aligned in Garamond's tabular figures.
- **Divider:** the outline hairline between parts of a letter.
- **Caption:** body-sm in on-surface-variant, for a reference or a footnote.
- **Badge:** label-sm in mauve on surface-variant, sm corners, for a matter number or Privileged.
- **Status done:** label-md in counsel's ink, beside Signed or Paid.
- **Highlight:** label-md in mauve, for Time limit.
- **Icon:** neutral, line-drawn at text size.
- **Error text:** the error colour, saying what is missing and what to do.

## Do's and Don'ts

- Do number the paragraphs of a letter of advice or a brief, one point to a paragraph.
- Do keep the tape in the corner of a first page or a cover, and on the desk; never across a page of text.
- Do set every fee as an hourly rate, hours and a figure, and every total in Baskerville's figures.
- Do mark a privileged document with a badge, in words.
- Don't draw the tape as a bow, a loop or a sash, or add a seal or a stamp.
- Don't set running text in Baskerville; it is for headings, figures and labels.
- Don't write "leverage", "robust advice", "game-changing" or "we're passionate about the law".
- Don't use the backsheet tan for text; it is a chart's third colour only.

## Decisions

- The ground is cream laid paper `#f4ecdf`, the paper a letter of advice goes out on, so a printed letter looks like the practice's own; colour lives only in type, the rule under a title and the tape (Stance, D-18).
- The calling card is pink tape in `--pattern`: two flat strands knotted across a first page's and a cover's top-right corner, with a half-twist and square-cut tails, opaque and keylined so it reads on the cream paper, on the dusty rose band and at the deck's half strength. A quiet design opens on its paper, so the tape is what tells the first screen apart from every other paper design (Stance).
- `--gradient-surface` lays the desk as laid paper with two strands of the tape crossing its top-right corner, as a brief is tied, so a fee note, which reads only the desk, the rule and the shadows, still carries the tape in its first screen (Purpose). Two crossing strands read as tape tied round papers, where one strand alone read as a web page's corner banner.
- The tape is flat and tied off flat in a working knot with two square-cut ends, the way a clerk ties a brief, never a bow, a sash, a seal or a stamp: a bow says a present, and the others belong to other designs.
- The band is the tape's dusty rose `#a45a70`, deep enough that white holds 4.9:1, and never a red: a cover in it is a brief's colour. By night it is the same rose dimmed, `#683546`, so the cover keeps the day's pairing of pink tape on rose without glowing on a dark page, and stays clear of the other blush and wine night covers (D-17).
- The accent is the tape's colour as ink takes it, a dusky mauve `#744470`, for links, the rule under a title and a figure (D-14). By night it lifts to a pale tape pink `#f3bee6` on an oak-brown page, like papers read by a lamp.
- Mauve, counsel's ink and backsheet tan sit at three lightnesses in both schemes, so a chart's first three series stay apart on a greyscale printout (D-19).
- Libre Baskerville over EB Garamond: a transitional serif with a large eye for headings, figures and the small labels of a form, and an old-face Garamond for long reading, both from the tradition legal printing comes from; Garamond's true italic sets case names, so emphasis is never faked (D-20, D-29).
- Libre Baskerville's hyphen is 0.46 em, as long as a dash, so its subset leaves the hyphen out and the fallback face draws it: an invoice number in a heading reads INV-2026-013, not as three words.
- EB Garamond's figures are lining and tabular by default and its proportional and old-style forms are kept, so a fee table lines up and a date in a paragraph sits at capital height (D-28).
- Body at 19 px because EB Garamond is small on its body; at 1.55 leading and a 64-character measure a two-page letter reads without effort (D-23).
- Paper corners of 1 to 4 px: laid paper is cut square (D-38).
- Waives D-83: the ground is the cream laid paper of a brief, the first thing the Purpose says a client should sense; the tape's mauve is the ink, not the paper.
- `--shadow-1` to `--shadow-3` fall from one window in warm black at low opacity by day, and are hairlines or nothing by night (D-17, D-41). `--surface-raised` is a sheet a shade lighter than the paper.
- `--ornament` is `none`: the page draws its own rule under the title, and the tape in the corner is the card.
- `--motion-enter` and `--motion-ambient` are `none`: papers do not move (Temperament, D-43).
- `--logo`, `--logo-on-primary` and `--logo-dark` give the folded brief, untied, in ink and cream on the paper and on the dusty rose band, and in pale ink by night (D-45). The tape is the card on every cover, so the mark is the other object of the trade, the brief, and the two never read as one long shape.
- Rejected: a corporate law firm's look, a deep navy ground, a modern sans and gold rules. Confident, but it is every large firm's site, and it would tell a family with a lease problem they cannot afford the practice.
- Rejected: a court-form look, white paper, a monospace and boxed fields. Precise, but cold, and it makes a letter of advice read like a summons.
