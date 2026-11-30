---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Bureaucracy Deluxe
description: Forms in triplicate, taken very seriously. Covers are carbon-copy blue-violet with a rubber stamp pressed in red across the top corner, names are stencilled, and every numbered field is set in a sturdy serif on pale form paper, for request forms, approvals, expense claims, change requests and sign-off sheets.
colors:
  primary: "#af2057"
  on-primary: "#ffffff"
  secondary: "#2f2b78"
  on-secondary: "#ffffff"
  tertiary: "#a8861a"
  neutral: "#7b7891"
  surface: "#f6f5fa"
  on-surface: "#201f29"
  surface-variant: "#eeedf5"
  on-surface-variant: "#55536a"
  outline: "#d3d0e2"
  error: "#a8430a"
  band: "#544fa9"
  on-band: "#ffffff"
  dark:
    primary: "#f0789a"
    on-primary: "#1a1533"
    secondary: "#8680d2"
    on-secondary: "#1a1533"
    tertiary: "#ecd06a"
    neutral: "#8a86a3"
    surface: "#1a1533"
    on-surface: "#e9e7f2"
    surface-variant: "#261f42"
    on-surface-variant: "#b3afc9"
    outline: "#39355a"
    error: "#ff9d73"
    band: "#38337f"
    on-band: "#ffffff"
typography:
  display-lg:
    fontFamily: Bikeshed Bureaucracy Deluxe Display, Georgia, serif
    fontSize: 52px
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: -0.01em
  display-md:
    fontFamily: Bikeshed Bureaucracy Deluxe Text, Georgia, serif
    fontSize: 46px
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.02em
  display-sm:
    fontFamily: Bikeshed Bureaucracy Deluxe Text, Georgia, serif
    fontSize: 41px
    fontWeight: 600
    lineHeight: 1.12
    letterSpacing: -0.018em
  headline-lg:
    fontFamily: Bikeshed Bureaucracy Deluxe Text, Georgia, serif
    fontSize: 36px
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: -0.012em
  headline-md:
    fontFamily: Bikeshed Bureaucracy Deluxe Text, Georgia, serif
    fontSize: 32px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Bikeshed Bureaucracy Deluxe Text, Georgia, serif
    fontSize: 29px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: -0.006em
  title-lg:
    fontFamily: Bikeshed Bureaucracy Deluxe Text, Georgia, serif
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: -0.004em
  title-md:
    fontFamily: Bikeshed Bureaucracy Deluxe Text, Georgia, serif
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Bureaucracy Deluxe Text, Georgia, serif
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0em
  body-lg:
    fontFamily: Bikeshed Bureaucracy Deluxe Text, Georgia, serif
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Bureaucracy Deluxe Text, Georgia, serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Bureaucracy Deluxe Text, Georgia, serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Bureaucracy Deluxe Text, Georgia, serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.03em
  label-md:
    fontFamily: Bikeshed Bureaucracy Deluxe Text, Georgia, serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.04em
  label-sm:
    fontFamily: Bikeshed Bureaucracy Deluxe Text, Georgia, serif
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
  md: 12px
  lg: 24px
  xl: 36px
motion:
  state-change:
    duration: 120ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 260ms
    timingFunction: cubic-bezier(0.2, 0.8, 0.2, 1)
  surface-exit:
    duration: 180ms
    timingFunction: cubic-bezier(0.4, 0, 1, 1)
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.sm}"
    padding: 12px
    height: 44px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.sm}"
    padding: 12px
    height: 44px
  link:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.body-md}"
  field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body-md}"
    rounded: "{rounded.sm}"
    padding: 8px
  field-label:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.label-sm}"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.lg}"
    padding: 24px
  callout:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 12px
  table-header:
    backgroundColor: "{colors.surface-variant}"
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
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.secondary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.sm}"
    padding: 4px
  status-approved:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
    typography: "{typography.label-md}"
  status-pending:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface-variant}"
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

**Purpose.** For whoever fills in a form and whoever signs it, in an office that wants a record of who agreed to what: the request form, the approval that answers it, the expense claim, the change request and the sign-off sheet that closes the file. On sight, a reader should feel handed something that takes itself completely seriously: every section numbered, every signature accounted for, and a stamp waiting at the end.

**Temperament.** Density 3, tempo 1, motion 1. A form holds a great deal and holds it in order, so the page is full and the steps of size are small; the eye moves at the pace of somebody filling it in, one numbered section after another. Motion is a single sheet set down on the pile.

**Stance.** Marked: carbon-copy blue-violet fills covers, title slides and mastheads, and the carbon is the desk under every sheet and slide; inside a document colour keeps to stamp red for links, one action and the figure that matters, and everything else is ink on form paper.

**Calling card.** The rubber stamp: one rectangular impression in stamp red, a heavy frame with a pressure gap in its foot round the inked mass of a word in three blocks and two ruled fields, pressed eight degrees off square, across the top-right corner of every cover, title slide and post, carried by `--pattern`. A smaller stamp, its boxes for a date and initials still blank, is pressed once on the carbon desk beside every sheet, carried by `--gradient-surface`. It is the stamp every form in this design is waiting for.

Bureaucracy Deluxe is paperwork as its most devoted clerk would design it. The joke is that nothing in it is a joke: the fields are ruled, the figures add up, the sections are numbered and the language is exact. What is funny is the devotion, and the names.

Two faces share the work. Bikeshed Bureaucracy Deluxe Display, a renamed subset of Stardos Stencil in its bold, sets the one stencilled line on a cover, the department's name on its filing cabinet. Bikeshed Bureaucracy Deluxe Text, a renamed subset of IBM Plex Serif, sets everything else: headings, fields, tables and figures, in a sturdy serif with a true italic, whose figures all share one width, as the digits on a form sit one to a box.

The sample logo is the drawer the forms are filed in: a filing-cabinet drawer front seen head-on, in carbon ink, its pressed face edged a little in from the rim, with a small steel card holder round a blank card near the top and a wide, shallow steel cup pull across its middle, so it reads as a drawer and never as a screen on a stand. The stamp decides a form and the drawer keeps it, so the mark and the card are two objects from the same office, never the same one twice on a cover. It carries no letters, so it never contradicts the name a document gives its office; a team replaces it with its own mark.

## Colors

Three inks a form actually meets: the stamp red that decides it, the carbon that makes its copies, and the canary of its second copy. The paper they sit on is faintly tinted toward the carbon, as form paper is after a few passes through the carbon set.

- **Primary, stamp red `#af2057`:** links, the main action and the figure that matters, a cool crimson, the red of a stamp pad. By night the lifted `#f0789a`.
- **On-primary, white:** text on a red button. By night the night ink `#1a1533`, on the lifted red.
- **Band, carbon `#544fa9`, and on-band white:** the ground of every cover, title slide and masthead, with the satin of a fresh carbon sheet across its top. By night a deeper carbon `#38337f`, still with white type.
- **Secondary, carbon ink `#2f2b78`:** a second action, an approved status, a form's number on its badge and a chart's second series. By night `#8680d2`.
- **Tertiary, canary `#a8861a`:** the second copy's colour, for a chart's third series and a mark beside a pending field; never for words, which it is too light to carry. Rare. By night `#ecd06a`.
- **Neutral `#7b7891`:** list markers, chart axes and icons.
- **Surface `#f6f5fa` and on-surface `#201f29`:** form paper with the faintest carbon tint, and a near-black ink tinted the same way. By night the carbon in the dark `#1a1533` and a pale ink `#e9e7f2`, kept short of white.
- **Surface-variant `#eeedf5` and on-surface-variant `#55536a`:** a field's box, table headers and code; a field's label, captions and reference numbers. By night `#261f42` and `#b3afc9`.
- **Outline `#d3d0e2`:** the ruled lines between fields and rows. By night `#39355a`.
- **Error `#a8430a`:** a field filled in wrongly, always with the word that says how. It is a burnt orange, so it is never mistaken for the stamp. By night `#ff9d73`.

On the carbon, the stamp's red is lifted to `#fe9180` by day and `#ee8679` by night, the colour stamp ink takes on a dark sheet, so the impression holds on a cover at the half strength a title slide draws it at.

For charts, use stamp red, carbon ink, canary and the neutral, then a dashed line for a fifth series, each at least 3:1 on the paper. The three inks sit at three lightnesses, carbon darkest, red between and canary lightest, by day and by night, so bars side by side stay apart without colour vision and on a greyscale copy. A quantity is a ramp of red from the outline colour to the primary.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 15.0:1 | 14.3:1 |
| on-surface-variant on surface | 6.8:1 | 8.3:1 |
| primary on surface (links) | 6.1:1 | 6.6:1 |
| primary on surface-variant | 5.7:1 | 5.8:1 |
| on-primary on primary | 6.6:1 | 6.6:1 |
| on-band on band | 6.8:1 | 10.8:1 |
| on-secondary on secondary | 12.1:1 | 5.0:1 |
| error on surface | 5.6:1 | 8.6:1 |

The satin across the cover only lightens its top by a few per cent, and white type keeps at least 6:1 on its lightest point.

## Typography

Scale ratio 1.125, from a body size of 16 px: 16, 18, 20, 29, 32, 36, 41, 46 and 52 px. A major second keeps the steps small, as a form's are: a section heading is a little larger than its fields, never a poster above them, so a page of forty fields still reads as one document.

- **Display, 52 px:** the stencilled line: a department's name on a cover, a deck's title, a section's number. Stardos Stencil bold, leading 1.08, tracked in by 0.01 em. Nothing else is stencilled: not a heading, not a sentence, not a figure in a table.
- **Display, 46 px at 700 and 41 px at 600:** a figure on a slide and a closing statement in the bold, a quote and the figure on a card in the semibold. IBM Plex Serif, tracked in by 0.018 to 0.02 em, in stamp red where it is the figure that matters, so a figure wins by weight and colour together.
- **Headline, 36, 32 and 29 px at 600:** a form's title, a section's heading, a slide's title, in sentence case.
- **Title, 20, 18 and 16 px at 600:** a numbered section ("Section 3: Approvals"), a party's or a field group's name, a table's caption, and the line that says what is due. The steps sit close above the body, so a name or a total in a narrow column of a form keeps to one line.
- **Body, 18, 16 and 14 px at 400:** 16 px at 1.55 is the reading size, untracked; 18 px for a slide's body and the lede; 14 px for notes, footnotes and dense tables.
- **Label, 14, 13 and 12 px at 600, tracked 0.03 to 0.06 em:** a field's label, a button, a table's header, a reference number such as "Form 27-B".

The text face's figures share one width, so a column of amounts lines up and a reference number keeps its shape. In print, body is 10.5 pt and the smallest label 8 pt. Code uses the reader's own monospace, since a form office rarely writes any.

## Layout

A 12-column grid, 1080 px wide with 20 px gutters; prose keeps to about 70 characters (eight columns), and a form lays its fields on a four-column field grid inside it, a field taking one, two or four of those columns. A sheet for paper is US Letter with 0.7 in margins, set in one pair of size properties beside its `@page` rule. A deck is 16:9.

Spacing is tight and regular, from a 4 px step: xs 4 px, sm 8 px, md 12 px, lg 24 px, xl 36 px. A field's label sits xs above its box; fields in a row are md apart; a numbered section opens lg below the last and closes with a rule. On a phone at 320 px, the field grid falls to one column and the margins to md.

## Elevation & Depth

By day the sheet lies on its carbon: the top copy is white bond, a step whiter than the form paper, with one soft shadow from a light above, in carbon ink and never coloured. The page behind every sheet and slide is the carbon itself, `--gradient-surface`, a flat deep blue-violet with the stamp pressed once in its top-right corner, beside the sheet's own corner, so an invoice is laid on its carbon with the stamp waiting beside it. By night nothing casts a shadow: a sheet is lifted a step in lightness from the deeper carbon under it. Print drops the desk and every shadow.

## Shapes

Nearly square: sm 2 px for buttons, fields and badges, md 3 px for callouts, lg 4 px for cards and slides; full only for an avatar. A form is drawn with a ruler, and a corner rounded any further would look like a sticker.

Rules are 1 px of the outline colour, between fields and rows, and 2 px of ink under a table's head and above a total, as the templates draw them. There is no ornament: under a title the page draws nothing, and the stamp is the only drawing in the design.

The **pattern** is the stamp: one rectangular impression, 356 px wide, pressed eight degrees off square. An 11 px frame with one pressure gap in its foot, the inked mass of a stamped word in three blocks of uneven length, and two ruled fields for a date and initials. Its edges are softened by the rubber and a few flecks show where the pad ran dry, but the ink covers most of it and is drawn light and opaque, so it holds on the carbon at half strength. It sits whole in the top-right corner of a 1600 by 1200 tile, from 4 to 126 px down, which clears the figure card that begins 130 px down a cover, so it lands across the corner of a cover, a title slide, a post and a phone's first screen and never under a word. The plate carries no letters: it is ink, not words.

On the desk a smaller stamp, 214 by 64 px and ten degrees off square, is drawn from four gradient layers: a solid frame of one even width, 10 px all round, with its two boxes for a date and initials and the ruled line under them left blank in the carbon, as a received stamp is before anyone writes in it.

## Motion & Micro-interaction

One movement: a sheet set down on the pile. A section, card or slide comes in with `--motion-enter`, from 6 px above and transparent to its place in 260 ms, easing out. Nothing loops and nothing moves after that (`--motion-ambient` is `none`); a stamp is pressed once.

Interface feedback uses the motion tokens: state changes in 120 ms, a surface entering in 260 ms, one leaving in 180 ms. Print shows the page at rest, and a reader who asks for reduced motion sees no entrance.

## Voice & Content Strategy

Bureaucracy Deluxe writes like a clerk who loves the work: exact, numbered and polite, and never in a hurry. `VOICE.md` holds the detail:

- **Tone:** formal and complete. Humour lives in the names of forms and offices, never in a figure, a date or an instruction.
- **Instructions:** numbered, one action each, naming the field: "Sign box 4 and date box 5."
- **Headings:** sentence case, with the section number first where there is one.
- **References:** every form has a number, written the same way each time: Form 27-B.
- **Dates and money:** March 14, 2026; $2,940.00.

## Components

- **Buttons:** red `button-primary` and carbon `button-secondary`, label-lg, sm corners, 44 px high, each naming what it files: "Submit form 27-B for approval".
- **Link:** stamp red in the body size, underlined. Lifted red by night.
- **Field:** a box on the paper with a 1 px outline, its `field-label` above in label-sm, numbered where the form is: "4. Signature".
- **Card:** the raised surface with `--shadow-2` by day and lifted by lightness by night, lg corners.
- **Callout:** surface-variant with md corners, for a note to whoever fills the form in.
- **Table:** `table-header` in label-md on surface-variant, 1 px rows, a 2 px ink rule under the head, amounts right-aligned in the text face's one-width figures.
- **Divider:** the outline rule between a form's sections.
- **Caption:** body-sm in on-surface-variant, for a footnote or a revision line ("Rev. 4, March 2026").
- **Badge:** label-sm in carbon on surface-variant, sm corners, for a form's number.
- **Status approved and pending:** label-md, approved in carbon ink on the paper and pending in the muted ink on a field's box, always with the word: Approved, Pending, Returned.
- **Icon:** neutral, line-drawn, at text size.
- **Error text:** the error colour, naming the field and what it needs.
- **Code:** the reader's monospace on surface-variant, sm corners inline.

## Do's and Don'ts

- Do keep the stamp to covers, title slides, posts, a phone's first screen and the desk's top-right corner, and never under a word.
- Do number a form's sections and fields, and name the field in every instruction.
- Do keep the stencil to one line a page: the name on a cover, a deck's title or a section's number.
- Do keep the carbon blue-violet to covers and the desk; inside a sheet the paper is pale and the colour is in the stamp red.
- Do put every figure in the text face, so amounts line up in their boxes.
- Don't stencil a heading, a sentence or a figure in a table.
- Don't stamp anything round: the stamp is rectangular, pressed off square.
- Don't make a joke of a figure, a date or an instruction; the joke is in the names.
- Don't use stamp red for an error; errors are burnt orange, with the word.
- Don't add a second stamp, a seal or a ribbon.

## Decisions

- The ground is pale form paper tinted toward the carbon, and the covers are the carbon itself: the readers are filling in and signing forms (Purpose), and a carbon set is what turns one form into the record an office keeps.
- The calling card is one rectangular rubber stamp in stamp red, in `--pattern`, pressed eight degrees off square across a cover's top-right corner. A stamp is how a form is decided, so it is the thing a reader remembers (Purpose), and drawn rectangular and askew it is a stamp, not a seal.
- The stamp's plate is the mass of a stamped word in blocks of uneven length, with no letters in it: words stay text (D-77), and blocks of ink read as a stamped word at any size.
- The pattern's ink is lifted to `#fe9180` and kept opaque, with few flecks: a deck draws the pattern at half strength over the carbon, and a mid red over a mid violet would fade to a smudge there.
- `--gradient-surface` is the carbon sheet with the stamp pressed once in its top-right corner, within the first screen of an invoice: an invoice or a claim form is laid on its carbon (Purpose), so the card reaches every sheet even where no cover is drawn. A gradient cannot be sized or placed, so the impression is drawn from four full-size layers, two corner clips and two families of bands, anchored to the page's right edge and top so it stays beside the sheet at any width; a narrow window tucks it under the sheet's edge. Four layers can draw a frame of even width or an inset word, not both, so the desk's stamp is the solid kind, a frame of 10 px all round with its boxes and ruled line left blank, rather than the cover's outline round a word.
- Waives D-15: `--gradient-surface` sets a red stamp beside the violet carbon, two saturated inks far apart in hue. Every stop between them is hard, so nothing blends: it is ink on a sheet, not a gradient between hues.
- `--gradient-brand` and `--gradient-accent` are one hue's range, the carbon from `#5853ad` to `#4c479f` under a sheen of white at 8 per cent, with no second hue (D-15). White type keeps at least 6:1 on its lightest point.
- The cover keeps the carbon by night, deepened to `#38337f` with white type, and the stamp is drawn a shade softer on it: a carbon cover at night is still a carbon cover, and the stamp is what says so (D-17).
- Stardos Stencil only on display-lg: a stencilled name is a filing cabinet's label, so it sets a cover's one line, a deck's title and a section's number, as a drawer is labelled and numbered. A slide's heading, a statement or a figure in a table in it would turn the joke into a costume (Temperament).
- IBM Plex Serif for everything else, in three weights with a true italic and bold italic, so emphasis in a note is never faked (D-20, D-29). Its slab-like serifs and open shapes stay legible at the 12 px of a field label.
- Waives D-28: IBM Plex Serif has only tabular figures, so a lone display figure keeps one width for each digit and a 1 is given the same room as an 8. On a form that is the convention: an amount is written one digit to a box, and the 1's long foot serif fills its box, so no gap shows.
- Stamp red `#af2057` is the one accent: links, one action, the figure that matters and the stamp. A stamp's red is what decides a form, so the colour that points is the colour of the decision (Purpose). It is a cool crimson, apart from the warmer reds elsewhere in the catalogue, and the only red among the playful designs, whose accents are blue-violet, violet, plum and green.
- Carbon ink `#2f2b78`, stamp red `#af2057` and canary `#a8861a` sit at three lightnesses, and by night `#8680d2`, `#f0789a` and `#ecd06a` keep that order: an office's chart is printed in grey as often as not, so its first three colours differ in lightness, not only in hue (D-19).
- Display-sm is the semibold: a slide's quote is set in it and reads as a voice rather than a verdict, and the figure on a card still wins by size and stamp red. Plex Serif's lower case is wide for its zero (0.90 of it in the semibold, 0.91 in the bold), so a long quote can end on one word; a narrower serif would mean a third family.
- Title-lg is 20 px, two steps above the body: the line that says what is due sits in a narrow column of the totals, and at a larger size it would break over two lines.
- Error is burnt orange `#a8430a`, not red, so a returned field is never confused with an approval's stamp (D-71).
- `--shadow-1` to `--shadow-3` are one light from above in carbon ink by day, and none by night, where a sheet is lifted by lightness instead (D-17, D-41).
- `--surface-raised` is white bond by day, a step whiter than the form paper, so a sheet lying on the paper reads as the top copy; by night it is the lifted surface-variant.
- `--ornament` is `none` and `--glow` is `none`: the stamp is the only drawing, and a second device would compete with it (D-05).
- `--rule-weight` stays 1 px solid: a form is ruled, but its rules are the plain ones every form has, and the card is the stamp, not the rule.
- `--logo`, `--logo-dark` and `--logo-on-primary` are a filing-cabinet drawer front, head-on: a carbon panel with its pressed face edged in from the rim, a small steel card holder round a blank card and a wide, shallow steel cup pull across its middle, in lifted carbon on the dark ground, and in white with the holder and pull cut out on the carbon cover in either scheme (D-45). The stamp is the card, so the mark is the drawer the stamped form goes into: a cover shows two objects from one office, never one motif twice. It has no lid line and no slot, so it is a drawer and not a storage box.
- `--motion-enter` is one 260 ms set-down from 6 px above (motion 1), and `--motion-ambient` is `none`: a stamp is pressed once (D-42, D-43).
- Rejected: a typewriter form, all in a monospace on buff card. Faithful, but every line would read as code, and a page of forty fields in a monospace runs too wide to fit a slide.
- Rejected: a government-grey notice, black ink on white with a heavy rule and a crest. Serious, but it is a public notice rather than a form, and it has no carbon and no stamp to remember it by.
