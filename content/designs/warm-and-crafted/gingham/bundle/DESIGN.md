---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Gingham
description: A preserves kitchen's paperwork. Covers are apricot with the corner of a woven gingham check folded into their top right, the same check small and faint on the desk under every sheet, round soft headings and a plain written serif. For a small kitchen's batch lists, jar-label proofs, stockists' orders and invoices.
colors:
  primary: "#450560"
  on-primary: "#ffffff"
  secondary: "#9b540c"
  on-secondary: "#ffffff"
  tertiary: "#7a8f55"
  neutral: "#7b6f66"
  surface: "#faf4e6"
  on-surface: "#211914"
  surface-variant: "#f1e8da"
  on-surface-variant: "#584a40"
  outline: "#dccfbc"
  error: "#a8291f"
  band: "#d3983f"
  on-band: "#2a1a0c"
  dark:
    primary: "#c5adf7"
    on-primary: "#1a130c"
    secondary: "#d38c49"
    on-secondary: "#1a130c"
    tertiary: "#cddda1"
    neutral: "#8a7f75"
    surface: "#1a130c"
    on-surface: "#f1e9de"
    surface-variant: "#261d15"
    on-surface-variant: "#c3b6a8"
    outline: "#3b3129"
    error: "#ff9a8a"
    band: "#361131"
    on-band: "#f6e7d2"
typography:
  display-lg:
    fontFamily: Bikeshed Gingham Display, Georgia, serif
    fontSize: 51px
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.02em
  display-md:
    fontFamily: Bikeshed Gingham Display, Georgia, serif
    fontSize: 42px
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.018em
  display-sm:
    fontFamily: Bikeshed Gingham Display, Georgia, serif
    fontSize: 35px
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: -0.015em
  headline-lg:
    fontFamily: Bikeshed Gingham Text, Georgia, serif
    fontSize: 29px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.005em
  headline-md:
    fontFamily: Bikeshed Gingham Text, Georgia, serif
    fontSize: 24px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: 0em
  headline-sm:
    fontFamily: Bikeshed Gingham Text, Georgia, serif
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Gingham Text, Georgia, serif
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Gingham Text, Georgia, serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Gingham Text, Georgia, serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Gingham Text, Georgia, serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Gingham Text, Georgia, serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0.005em
  body-sm:
    fontFamily: Bikeshed Gingham Text, Georgia, serif
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Gingham Text, Georgia, serif
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.01em
  label-md:
    fontFamily: Bikeshed Gingham Text, Georgia, serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.01em
  label-sm:
    fontFamily: Bikeshed Gingham Text, Georgia, serif
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.05em
rounded:
  sm: 4px
  md: 8px
  lg: 14px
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
    duration: 380ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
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
  jar-label:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.headline-md}"
    rounded: "{rounded.sm}"
    padding: 16px
  icon:
    textColor: "{colors.neutral}"
  error-text:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
    typography: "{typography.body-md}"
---

## Overview

**Purpose.** For the delis and farm shops that stock a small preserves kitchen, and the people who buy its jars: the season's batch list with each fruit, its set and its sugar, a jar-label proof, a stockist's order and the invoice that follows it. A jar lifted off a pantry shelf is the feeling: a square of checked cloth tied over the lid, a plain written label, and nothing in a hurry.

**Temperament.** Density 2, tempo 1, motion 1. A batch list holds a season's fruit without crowding, the steps between sizes are gentle, and a sheet settles once as it arrives.

**Stance.** Marked: covers, title slides and mastheads are apricot, with the corner of a woven check folded into their top right; inside a document colour stays in a few blocks: the damson of a link or a figure, the cloth on the desk, a label's rule.

**Calling card.** A woven gingham check, carried by --gradient-surface and --gradient-brand: two crossing sets of translucent apricot stripes, at 0° and 90°, on cream, so that where they cross the tone doubles as it does in woven cloth. It is bold in the top right corner of every cover, title slide and post, cut on the diagonal like a folded corner of cloth, and small and faint on the desk under every sheet and slide, so an invoice lies on the kitchen's tablecloth.

Gingham is a kitchen's paperwork, kept as carefully as its jars. The ground is a warm cream like a paper label, the ink a dark brown, and the one accent is the deep purple of a damson's skin. The cloth is one colour on cream in three tones, the cream, the stripe and the crossing, with no black anywhere in it, so it reads as cotton and never as a racing flag.

Two faces share the work. Bikeshed Gingham Display, a renamed subset of Corben, sets the titles, the figures and a slide's statement: round, soft letters with ball ends, in its bold. Bikeshed Gingham Text, a renamed subset of Faustina, sets everything read, and every heading below the title: a sturdy, plainly written serif with a true italic, a bold and tabular figures for an order's columns.

The sample logo is a jar seen from the side with a square of checked cloth tied over its lid, the hem cut with pinking shears. It carries no letters, so it never contradicts the name a kitchen gives itself; a kitchen replaces it with its own mark.

## Colors

The palette is a pantry shelf: apricot for the cloth and the covers, damson for the ink that matters, an apricot-jam brown for the second voice and a leaf green for the rare third. By night the shelf is lit by a lamp: the cover turns to damson, and the colours lift to their own light forms.

- **Primary, damson `#450560`:** links, the main action and a figure. By night the bloom on a damson's skin, `#c5adf7`.
- **On-primary, white:** text on primary. By night the dark ground `#1a130c`.
- **Band, apricot `#d3983f`, and on-band `#2a1a0c`:** the ground of every cover, title slide and masthead by day, with dark brown words at 6.7:1. By night the band is a deep damson `#361131` with cream words `#f6e7d2` at 13.5:1, and its corner keeps the day's cloth: apricot stripes on a dimmed cream.
- **Secondary, apricot jam `#9b540c`:** a second action, a chart's second series, a fruit's name in a batch list. By night `#d38c49`.
- **Tertiary, leaf `#7a8f55`:** a chart's third series and nothing else, never text. By night `#cddda1`.
- **Neutral `#7b6f66`:** list markers, chart axes and icons.
- **Surface `#faf4e6` and on-surface `#211914`:** a warm label cream and a dark brown ink. By night `#1a130c` and `#f1e9de`, kept short of white.
- **Surface-variant `#f1e8da` and on-surface-variant `#584a40`:** table heads, callouts, notes and captions. By night `#261d15` and `#c3b6a8`.
- **Outline `#dccfbc`:** rules and the edge of a field. By night `#3b3129`.
- **Error `#a8291f`:** errors, always with the word. By night `#ff9a8a`.

For charts, use the damson, the jam and the leaf, then the neutral: by day they sit at lightnesses of 0.30, 0.52 and 0.62, and by night 0.79, 0.70 and 0.87, so three bars side by side stay apart in grey as well as in colour, each at 3:1 or more on the page. A quantity is a ramp of apricot from the outline to the jam.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 15.8:1 | 15.3:1 |
| on-surface-variant on surface | 7.8:1 | 9.3:1 |
| primary on surface (links) | 13.3:1 | 9.4:1 |
| on-primary on primary | 14.6:1 | 9.4:1 |
| on-band on band | 6.7:1 | 13.5:1 |
| on-secondary on secondary | 5.7:1 | 6.7:1 |
| error on surface | 6.4:1 | 9.0:1 |

The check on a cover is apricot on cream, so dark brown words would keep at least 6:1 even on its deepest crossing; in practice it sits in the cover's top right corner, behind a crisp diagonal edge, where no words are set.

## Typography

Scale ratio 1.2, from a body size of 17 px: 14, 17, 20, 24, 29, 35, 42 and 51 px. A minor third keeps the steps gentle, as a kitchen's labels are; the deck sets its own sizes on top of it. The largest size stops at 51 px because Corben's bold is wide: a one-word name still fits a phone's line whole.

- **Display, 51, 42 and 35 px:** a batch list's title, a figure, a cover. Corben at 700, round and heavy enough that a figure is the focal point, tracked in by 0.015 to 0.02 em, leading 1.1.
- **Headline, 29, 24 and 20 px in the text face at 700:** a slide's heading, a section of the batch list, a fruit's name on a proof, an invoice's number. Faustina's zero is an upright oval, so an id such as INV-2026-013 and an amount such as $12,564.80 never read with an O in them, which Corben's round regular zero would.
- **Title, 20, 17 and 14 px at 700:** a variety, a column's head, a stockist's name.
- **Body, 19, 17 and 15 px at 400:** 17 px at 1.6 for reading, because Faustina is compact; 19 px for a slide and the lede; 15 px for notes and dense tables.
- **Label, 15, 14 and 12 px at 600:** buttons, table heads, a batch number. The smallest is tracked 0.05 em because it is sometimes set in capitals.

In print, body is 11 pt and the smallest label 8 pt. Both faces have lining figures by default. Ids, telephone numbers and amounts in a heading or a table are Faustina's, whose zero is an upright oval; a lone figure in Corben's bold stays proportional, and its zero is narrower than its O. Faustina's tabular figures line up an order's quantities and totals. Corben's bold draws its hyphen 0.62 em wide, a dash in an id, so its hyphens are left out of the subset and the fallback face draws them. Corben is set at 92 per cent of its drawn size (`size-adjust` in `fonts.css`), because its round letters fill the em and, at the deck's leading, a two-line statement in it left too little air between its lines.

## Layout

A 12-column grid, 1120 px wide with 24 px gutters; prose keeps to about 64 characters (eight columns). A batch list is a table: fruit, variety, set, sugar and jars, one batch a row. A jar-label proof is set at its real size on a Letter sheet with crop marks drawn as rules. A deck is 16:9 with one idea a slide. A printed sheet is US Letter with 0.75 in margins, set in one pair of size properties beside its `@page` rule.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 48 px. A fruit's name sits xs above its variety; batches are separated by md; sections by xl, so the page breathes as a pantry shelf does. On a phone at 320 px margins fall to md, tables scroll within their own box, and display sizes step down one level.

## Elevation & Depth

By day a sheet is a paper label on a scrubbed table: a low, warm shadow from one light above, tinted by the brown ink. By night it is lifted by lightness and edged by a hairline. Print drops every shadow and the desk; covers print as drawn.

The **desk** behind every sheet and slide is the kitchen's tablecloth, carried by `--gradient-surface`: the same woven check at a third of the cover's size and a quarter of its strength, apricot on the surface-variant, so the margin round an invoice is cloth while the sheet itself stays plain. By night it is the same check in a dimmer apricot on the dark ground.

## Shapes

Soft corners, as a jar's shoulders are: sm 4 px for badges and code, md 8 px for buttons and callouts, lg 14 px for cards and slides. Rules are 1 px of the outline colour.

There is no **pattern** and no **ornament**: the cloth is the card, drawn in the cover's own ground and the desk's, and a cover carries no device under its title.

## Motion & Micro-interaction

A sheet, card or slide settles once with `--motion-enter`: from 8 px below and transparent to its place in 380 ms, as a jar is set down on a shelf. Nothing loops, drifts or moves after that (`--motion-ambient` is `none`).

Interface feedback uses the motion tokens: state changes in 140 ms, a surface entering in 380 ms, one leaving in 200 ms. Print shows the page at rest, and a reader who asks for reduced motion sees no entrance at all.

## Voice & Content Strategy

Gingham writes like a kitchen that labels every jar by hand: plain, particular about fruit and sugar, and warm without fuss. `VOICE.md` holds the detail:

- **Tone:** careful and friendly. The fruit's name, the variety and where it grew come first.
- **Measures:** sugar in grams per kilogram of fruit, a set as soft, medium or firm, a batch as jars of a stated size.
- **Headings:** sentence case, the fruit first: "Damsons, second picking".
- **Money:** dollars and cents per case and per jar, with the case size beside it.
- **Dates:** "picked August 14, potted August 15"; a best-before as a month and year.

## Components

- **Buttons:** damson `button-primary` and jam `button-secondary`, label-lg, md corners, 44 px high. One primary action a sheet: place the order, approve the proof.
- **Link:** damson, underlined, in the body size.
- **Card:** the label cream with `--shadow-2`, lg corners; at most three on a slide.
- **Jar label:** a proof's label: headline-md on the surface, sm corners and a 1 px rule, set at the jar's real size.
- **Callout:** surface-variant with md corners, for a change to the season or an allergen note.
- **Table:** `table-header` in label-md on surface-variant, 1 px rows, quantities and prices right-aligned in tabular figures.
- **Divider:** the outline rule between fruit.
- **Caption:** body-sm in on-surface-variant, for where a fruit grew or a batch's date.
- **Badge:** label-sm in damson on surface-variant, full corners, for New season or Sold out.
- **Icon:** neutral, line-drawn, at text size.
- **Error text:** the error colour with what went wrong and what to do.

## Do's and Don'ts

- Do keep the check to the cover's top right corner and the desk, never under a word.
- Do give every batch its fruit, variety, set, sugar and jar count.
- Do set a lone figure in Corben at 700 and quantities in Faustina's tabular figures.
- Do check a batch list in both schemes and in print: it is pinned in a stockroom as often as it is read on a screen.
- Don't draw the check in black or grey: it is one colour on cream, or it stops being cloth.
- Don't add a second pattern, a ribbon, a bow or a pinked edge to a page; the logo has the cloth, and the desk has the rest.
- Don't use damson for more than links, one action and a figure on a page.
- Don't animate anything that is not arriving, and never loop.
- Don't set running text in Corben.

## Decisions

- Apricot `#d3983f` as the band, with dark brown words, because a preserves kitchen's own colour is its fruit and its cloth (Purpose); a mid apricot needs dark words, which it gets at 6.7:1.
- By night the band turns to a deep damson `#361131` with cream words, so a batch list opened at the end of a day is not a slab of orange, and its corner keeps the day's pairing, apricot stripes at the same strength on a cream dimmed to `#d6c3a3`, so by night it is still the same gingham and never a brown tartan (Purpose, D-17).
- The calling card is the woven check, in `--gradient-brand` and `--gradient-surface`: two crossing sets of translucent apricot stripes on cream, the crossing doubling in tone as cloth does. It is one hue's own range, apricot on cream (D-15), and with no black in it, it reads as a kitchen's cotton rather than a flag or a tablecloth in a diner.
- On a cover the check is the top right corner, cut on the diagonal like a folded corner of cloth at 14 per cent of the cover's diagonal, with the solid band laid over the rest, so the title, the lede and a deck's long title sit on plain apricot, and on a phone the cut clears the end of the title (D-51). A post's corner is cut at 18 per cent, so it ends above the post's headline. On the desk it is small and faint, so it never competes with the sheet it lies under.
- On the invoice the card is the desk: the sheet lies on the check, which is how a stockist's order arrives with a delivery.
- Corben for the display: round, soft letters that look written on a label rather than typeset, in its bold for titles, figures and a slide's statement, so a figure is the focal point of a slide (D-32). It has lower case, so a statement stays in sentence case. Headings below the title are Faustina's bold, because Corben's regular zero is round enough to read as an O in an id or an amount, and only the bold is shipped.
- Faustina for the text: a compact, sturdy serif with a true italic, a bold and tabular figures, so a batch list's columns line up and emphasis is never faked (D-20, D-28). At 17 px it reads as easily as most text faces at 18.
- Damson `#450560` as the one accent: the kitchen's other fruit, dark enough for links at 13.6:1, and far from the apricot so it points at the one thing to read. Jam brown and leaf green are a chart's second and third colours, at three lightnesses (D-14, D-19).
- `--shadow-1` to `--shadow-3` come from one light, warm and low by day; by night a card is lifted by lightness with a hairline edge (D-17, D-41).
- `--surface-raised` is the label cream by day and the raised night surface by night; `--glow` is `none`, as nothing in a pantry glows (D-16).
- `--pattern` and `--ornament` are `none`: the cloth is drawn in the cover's ground and the desk, and a second device would compete with it.
- `--gradient-accent` lays the check in the top right of a social post, fading to apricot where the headline and the logo sit.
- `--logo`, `--logo-dark` and `--logo-on-primary` give the jar with its checked cloth: apricot jam under apricot gingham on paper, light forms on the night page, and a dark jar under cream cloth on the apricot band, with a cream form for the night band. A jar with cloth tied over it is what the kitchen makes, and the pinked hem keeps it from reading as a cylinder or a cup at 16 px (D-45).
- `--motion-enter` is one settle of 380 ms (motion 1); `--motion-ambient` is `none` (D-43).
- Rejected: a white page with a red-and-white check border and a script face. Instantly a picnic, but the check in red reads as a diner's tablecloth, and a script makes a batch list hard to read.
- Rejected: a kraft-paper ground with stamped labels and twine. Warm, but a brown ground prints muddy, and it belongs to a farm shop more than to the kitchen that supplies it.
