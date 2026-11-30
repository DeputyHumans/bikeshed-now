---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Stave
description: An amateur choir's papers, set like an engraved score. Cream paper over a desk ruled in staves of five hairlines, a gilt stave and bass clef in the corner of every first page and cover, plum covers like the choir's robes, and a calm old-style serif. For rehearsal schedules, part lists, score-hire agreements, the order of works for a concert and members' subscription invoices.
colors:
  primary: "#572000"
  on-primary: "#ffffff"
  secondary: "#8b4d77"
  on-secondary: "#ffffff"
  tertiary: "#93743a"
  neutral: "#837a76"
  surface: "#f1eee9"
  on-surface: "#211c1b"
  surface-variant: "#e7e2da"
  on-surface-variant: "#57504c"
  outline: "#d0c9bf"
  error: "#b3261e"
  band: "#743d60"
  on-band: "#ffffff"
  dark:
    primary: "#f6dab4"
    on-primary: "#180912"
    secondary: "#c58ab0"
    on-secondary: "#180912"
    tertiary: "#a88447"
    neutral: "#8d7f86"
    surface: "#180912"
    on-surface: "#efe6ea"
    surface-variant: "#24141d"
    on-surface-variant: "#c8b5bf"
    outline: "#3d2a35"
    error: "#ff9d90"
    band: "#4a2141"
    on-band: "#f7eaf2"
typography:
  display-lg:
    fontFamily: Bikeshed Stave Display, Georgia, serif
    fontSize: 54px
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: -0.015em
  display-md:
    fontFamily: Bikeshed Stave Text, Georgia, serif
    fontSize: 45px
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.03em
  display-sm:
    fontFamily: Bikeshed Stave Display, Georgia, serif
    fontSize: 37px
    fontWeight: 400
    lineHeight: 1.12
    letterSpacing: -0.012em
  headline-lg:
    fontFamily: Bikeshed Stave Display, Georgia, serif
    fontSize: 31px
    fontWeight: 400
    lineHeight: 1.18
    letterSpacing: -0.015em
  headline-md:
    fontFamily: Bikeshed Stave Display, Georgia, serif
    fontSize: 26px
    fontWeight: 400
    lineHeight: 1.22
    letterSpacing: -0.005em
  headline-sm:
    fontFamily: Bikeshed Stave Display, Georgia, serif
    fontSize: 22px
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Stave Text, Georgia, serif
    fontSize: 22px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Stave Text, Georgia, serif
    fontSize: 18px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Stave Text, Georgia, serif
    fontSize: 15px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Stave Text, Georgia, serif
    fontSize: 22px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Stave Text, Georgia, serif
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Stave Text, Georgia, serif
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Stave Text, Georgia, serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.03em
  label-md:
    fontFamily: Bikeshed Stave Text, Georgia, serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.04em
  label-sm:
    fontFamily: Bikeshed Stave Text, Georgia, serif
    fontSize: 12px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.05em
rounded:
  sm: 2px
  md: 3px
  lg: 6px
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
    duration: 420ms
    timingFunction: cubic-bezier(0.25, 0.6, 0.3, 1)
  surface-exit:
    duration: 200ms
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
    textColor: "{colors.primary}"
    typography: "{typography.label-md}"
  highlight:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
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

**Purpose.** For the singers and players of an amateur choir or orchestra, and the music librarian who keeps its scores: the rehearsal schedule pinned to the fridge, the part list and the score-hire agreement, the order of works for a concert, and the members' subscription invoice. Handed out at the first rehearsal, it should open like a fresh copy of a vocal score: cream paper, engraved staves, and the plum of the choir's robes on its cover.

**Temperament.** Density 2, tempo 1, motion 1. A page holds a term's rehearsals or a full part list without crowding; headings step up gently; a section fades in once, slowly.

**Stance.** Quiet: a page opens on its music paper with colour only in the umber ink of links, a figure and the rule under a title, and the gilt stave in the corner; the plum is kept for covers, title slides and social cards.

**Calling card.** Manuscript paper: the desk under every sheet and slide is ruled in staves, groups of five hairlines with a wide gap between them, carried by `--gradient-surface`; and one engraved stave with a bass clef and a short phrase sits high in the top-right corner of the first page and of every cover, in gilt, carried by `--pattern`.

Stave is drawn from a choir's music cupboard: the cream paper of an engraved vocal score, its staves ruled in groups of five; the plum of the robes the choir sings in; the gilt stamped on the cover of a bound score; and the pencil marks a singer rubs out before the copy goes back to the library. The staves on the desk are ruled the way manuscript paper is, five lines and then a gap, so they read as music paper rather than as a ledger's ruling or a screen's scanlines.

Two faces share the work. Bikeshed Stave Display, a renamed subset of Sorts Mill Goudy, sets titles and headings: an old-style roman with a warm, slightly irregular hand, the face a music publisher once set a title page in. It has one weight, so a figure that must win on a slide is set in the text face's bold. Bikeshed Stave Text, a renamed subset of Cardo, sets everything read: a scholarly old-style with a true italic for the titles of works and a solid bold, its figures lining so a date or a bar number sits at capital height.

The sample logo is the winged end-repeat sign of an engraved score, two dots, a thin bar and a thick bar with a short curved wing hooking out from each end: the sign that sends a choir back to sing a passage again, which is what a rehearsal is. It carries no letters, so it never contradicts the society a document names; a society replaces it with its own mark.

## Colors

The palette is paper, ink, robe and gilt.

- **Surface `#f1eee9` and on-surface `#211c1b`:** the cool, faintly warm white of engraved music paper and a warm black ink. By night a deep plum-black `#180912` and a pale `#efe6ea`, short of white.
- **Primary, umber `#572000`:** links, the rule under a title, a figure that stands alone, the first series of a chart: the deep brown the gilt is laid on, the leather of a bound score's spine; 11.3:1 on the paper. By night the gilt cream `#f6dab4`, the colour a score's stamping catches by candlelight.
- **On-primary:** white by day; the night ink `#180912` by night.
- **Band, choir-robe plum `#743d60`, and on-band white:** covers, title slides and social cards, deepening a little toward the hem; white holds 8.1:1. By night a deeper plum `#4a2141` with `#f7eaf2` on it at 11.4:1.
- **Secondary, robe plum `#8b4d77`:** a chart's second series, a second action and a short highlight such as Concert week. By night `#c58ab0`.
- **Tertiary, gilt `#93743a`:** a chart's third series and the gilt of the stave in the corner. By night `#a88447`.
- **Neutral `#837a76`:** list markers, chart axes and icons.
- **Surface-variant `#e7e2da` and on-surface-variant `#57504c`:** the ruled desk, table heads and quiet panels; captions, voice parts and bar numbers. By night `#24141d` and `#c8b5bf`.
- **Outline `#d0c9bf`:** hairlines between parts. By night `#3d2a35`.
- **Error `#b3261e`:** errors, always with the word. By night `#ff9d90`.

For charts, use umber, robe plum and gilt, then the neutral, then hatching. They sit at three lightnesses by day, umber darkest, plum between and gilt lightest, and by night gilt, plum and cream step up the same way, so bars side by side stay apart on a greyscale printout. A quantity is a ramp of umber from the desk's white to the primary. Each holds 3:1 or more on its paper.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 14.6:1 | 15.8:1 |
| on-surface-variant on surface | 6.8:1 | 10.0:1 |
| primary on surface (links) | 11.3:1 | 14.4:1 |
| on-primary on primary | 13.0:1 | 14.4:1 |
| on-band on band | 8.1:1 | 11.4:1 |
| error on surface | 5.7:1 | 9.6:1 |

## Typography

Scale ratio 1.2, from a body size of 18 px: 15, 18, 22, 26, 31, 37, 45 and 54 px. A minor third gives a title page room and keeps a schedule calm, as a tempo of 1 asks.

- **Display, 54, 45 and 37 px:** a cover's title in Goudy at 400, tracked in by 0.015 em, leading 1.08; a figure that stands alone, a subscription or a total, at 45 px in Cardo bold, so it wins by weight beside a heading; a section's title at 37 px.
- **Headline, 31, 26 and 22 px:** in Goudy at 400, for a slide's or a section's heading, sentence case.
- **Title, 22, 18 and 15 px:** in Cardo bold, for a work's or a voice part's name and a table's caption.
- **Body, 22, 18 and 15 px at 400:** 18 px at 1.6 is the reading size; 22 px for a lede and a slide's text; 15 px for footnotes and dense lists of parts.
- **Label, 14, 13 and 12 px in Cardo bold, tracked 0.03 to 0.05 em:** table heads, a schedule's day and time, and the voice parts S, A, T, B.

Both faces draw old-style figures by default in their upstream forms; Goudy's subset makes lining figures the default and Cardo's draw lining figures of one width, so a column of dates or bar numbers lines up and a date in a sentence sits at capital height, with old-style and proportional figures kept for whoever asks. In print body is 12 pt and the smallest label 8 pt.

## Layout

A single column of about 66 characters, 720 px, for letters and notes; a schedule or a part list takes the full 12-column grid, 1080 px wide with 24 px gutters, with the date or the voice part in a narrow first column. A schedule, a hire agreement or an invoice is a US Letter sheet with 0.85 in margins, its size in one pair of properties beside its `@page` rule. A deck is 16:9, one idea a slide.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 56 px. A schedule takes sm above and below each rehearsal's row; a section opens with its heading and then lg. On a phone at 320 px the first column stacks over its row and the display sizes step down one level.

## Elevation & Depth

Paper on a music stand, lit from above. By day a sheet casts a short contact shade and a soft fall in warm black at low opacity; by night nothing casts a shadow, a sheet is lifted a step in lightness from the plum-black desk and a hairline marks its edge. Print drops every shadow.

The **surface gradient** is manuscript paper: the desk ruled down its whole length in staves of five hairlines 8 px apart, with a 71 px gap between staves, in umber at low strength by day and pale at lower strength by night. It lies only on the desk, beside and behind a sheet, never under the words a reader came for.

## Shapes

Engraved corners: sm 2 px, md 3 px, lg 6 px, full only for an avatar. Rules are hairlines of the outline colour.

The **pattern** is one engraved stave across the top-right corner of the paper hero and of every cover: five gilt lines about 4.5 px heavy on a 20 px pitch, each with a darker keyline, a bass clef at their head and a short phrase of notes divided by a bar line, drawn heavy enough to hold at the deck's half strength and to carry the night cover on its own, in a gilt that reads on the paper and on the plum band, as the stamping on a score's cover does. It lies from x 1150 and above y 110 of its 1600 px tile and fades in from the left, so it never runs under a title or a figure card. There is no **ornament**: on the paper hero the page draws its own rule under the title, in the umber ink.

## Motion & Micro-interaction

One slow arrival: a section, card or slide fades in over 420 ms and nothing else moves, as a choir comes in after a rest. `--motion-ambient` is `none`. Interface feedback uses the motion tokens: 140 ms for a state change, 420 ms for a surface entering, 200 ms for one leaving. Reduced motion and print show every page at rest.

## Voice & Content Strategy

Stave writes like a good choir secretary: warm, organised and exact about times, places and money. `VOICE.md` holds the detail:

- **Tone:** friendly and orderly. Members are volunteers; tell them what to bring and when.
- **Times:** a day, a date, a start and an end: Tuesday, January 13, 7:30 pm to 9:30 pm.
- **Works:** titled in italic, with the movement and the bar number when it matters.
- **Parts:** soprano, alto, tenor and bass in full the first time, S, A, T, B after.
- **Money:** a subscription with its term and what it covers.

## Components

- **Buttons:** umber `button-primary` and robe plum `button-secondary`, white type, label-lg in Cardo bold, md corners, 44 px high. One primary action a page.
- **Link:** umber, underlined; gilt cream by night.
- **Card:** the raised paper with `--shadow-2` by day and a hairline by night, lg corners.
- **Callout:** surface-variant with md corners, for a note such as "Bring a pencil to every rehearsal".
- **Table:** `table-header` in label-md on surface-variant, hairline rows, dates and bar numbers in a narrow first column, sums right-aligned in tabular figures.
- **Divider:** the outline hairline between parts of a page.
- **Caption:** body-sm in on-surface-variant, for an edition or a note on a part.
- **Badge:** label-sm in umber on surface-variant, sm corners, for a voice part or Score on hire.
- **Status done:** label-md in umber beside Returned or Paid.
- **Highlight:** label-md in robe plum, for Concert week.
- **Icon:** neutral, line-drawn at text size.
- **Error text:** the error colour, saying what is missing and what to do.

## Do's and Don'ts

- Do give every rehearsal its day, date, start, end and place.
- Do set the titles of works in italic, and voice parts in full before their letters.
- Do keep the staves to the desk and the gilt stave to a corner; never under a schedule or a paragraph.
- Do set a lone figure in Cardo bold so it outweighs the heading beside it.
- Don't draw a treble clef or notes anywhere but the corner stave; a page is not a sheet of music.
- Don't rule the desk in even lines; staves come in fives with a gap.
- Don't use gilt for text on the paper; it is for the stave and a chart's third series.
- Don't write "world-class", "unforgettable" or "a night to remember".

## Decisions

- The calling card is manuscript paper in `--gradient-surface`: staves of five hairlines with a wide gap between them, ruled down the desk under every sheet and slide, so a schedule, an invoice and a deck all sit on music paper (Purpose). Five lines and a gap read as music, where even ruling reads as a ledger and continuous lines as a screen.
- The staves lie only on the desk, beside and behind a sheet, and never under words a reader came for (D-51).
- `--pattern` is one engraved stave with a bass clef and a short phrase in a cover's and the first page's top-right corner, in heavy gilt lines with a keyline: a quiet design opens on its paper, and the stave is what tells that first screen from every other paper design (Stance). It stays above the figure card and fades in from the left (D-51).
- The clef is a bass clef rather than a treble, because a choir's lower voices are half of it, and the treble clef is the shape every music app already uses.
- The band is choir-robe plum `#743d60`, between Poster Child's violet and the reds, deepening a little toward the hem; by night a deeper plum `#4a2141`, so a cover never glows on a dark page (D-17).
- The ground is the faintly warm white of engraved music paper `#f1eee9`, and the accent an umber `#572000`, the brown that gilt is laid on, for links, the rule under a title and a figure, 11.3:1 on the paper (D-14). By night the accent is the gilt cream `#f6dab4`, as gilt stamping catches a lamp. The accent is kept out of the pinks and plums, which belong to Pink Tape on a quiet cream; the plum stays on Stave's covers, and the umber is the one brown accent among the editorial designs.
- Umber, robe plum and gilt sit at three lightnesses by day, and gilt, plum and cream by night, so a chart's first three series stay apart on a greyscale printout (D-19).
- Sorts Mill Goudy over Cardo: an old-style roman for a title page and a scholarly old-style for reading, from the tradition music publishers set in, with Cardo's true italic for the titles of works (D-20, D-29).
- Goudy has one weight, so `display-md`, which carries figures and closing statements on a slide, is Cardo bold: a figure must win by weight beside a heading, and Goudy's regular cannot.
- Sorts Mill Goudy draws old-style figures by default, so its subset makes lining figures the default; Cardo's figures are lining and of one width already, so a schedule's dates and bar numbers line up (D-28).
- Cardo's hyphen is 0.45 em, as long as an en dash, so the Cardo subsets leave the hyphen out and the fallback face draws it: a bar range or an invoice number reads as one item.
- Cardo bold's average letter is wide beside its zero, and a slide measures its statements and titles in zeros, so `display-md` is tracked in by 0.03 em and `headline-lg` by 0.015 em to keep a closing statement from leaving one word alone; where a slide's words still break short, it is that measure, not the face's spacing.
- Body at 18 px and 1.6: Cardo is a book face with long ascenders, and a rehearsal schedule is read on paper at arm's length (D-23).
- Small, square corners, 2 to 6 px: an engraved score is cut square (D-38).
- `--shadow-1` to `--shadow-3` fall from one light in warm black by day and are hairlines or nothing by night (D-17, D-41). `--surface-raised` is a sheet a shade lighter than the paper.
- `--ornament` is `none`: the corner stave and the ruled desk carry the card, and the page draws its own rule under the title.
- `--motion-enter` is a single 420 ms fade and `--motion-ambient` is `none` (D-42, D-43).
- `--logo`, `--logo-on-primary` and `--logo-dark` give the winged end-repeat sign in umber on the paper, in pale gilt on the plum band and in gilt cream by night (D-45). It is the score's own sign for rehearsal; the wings are what tell it from a pause control, and unlike a clef or a note it is no music app's icon.
- Waives D-28 for lone figures only: Cardo's figures are of one width and its bold has no proportional set, so a lone 1 in a subscription total keeps a little space either side; the text face's regular switches to proportional figures where a template asks for them.
- Rejected: a concert-hall poster look, black ground, a tall condensed sans and gold. Grand, but it belongs to professional orchestras and their seasons, not to volunteers checking which Tuesday the extra rehearsal is.
- Rejected: a children's music-class look, bright primaries, rounded type and notes as bullets. Cheerful, but patronising to adult singers, and notes as bullets would be decoration doing a list's job.
