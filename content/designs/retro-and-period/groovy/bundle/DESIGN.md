---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Groovy
description: A roller rink's papers from the seventies, burnt orange, harvest gold and chocolate on cream, with fat rounded script headings and three wavy stripes in the corner. For session times, skate-school letters, party bookings and their invoices.
colors:
  primary: "#984500"
  on-primary: "#fff6e8"
  secondary: "#b97b05"
  on-secondary: "#1e1309"
  tertiary: "#3d200b"
  neutral: "#8f7c69"
  surface: "#f7ece1"
  on-surface: "#2a221c"
  surface-variant: "#efdfc6"
  on-surface-variant: "#66543f"
  outline: "#e2d2b8"
  error: "#a8261d"
  band: "#a35400"
  on-band: "#fff4e0"
  dark:
    primary: "#f2905a"
    on-primary: "#2e1505"
    secondary: "#ecc664"
    on-secondary: "#2e1505"
    tertiary: "#a0663c"
    neutral: "#a08e7a"
    surface: "#2e1505"
    on-surface: "#f5e8d5"
    surface-variant: "#3b2210"
    on-surface-variant: "#cdb89e"
    outline: "#573a22"
    error: "#ffa28f"
    band: "#683f00"
    on-band: "#fff0d8"
typography:
  display-lg:
    fontFamily: Bikeshed Groovy Display, Georgia, serif
    fontSize: 61px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.01em
  display-md:
    fontFamily: Bikeshed Groovy Display, Georgia, serif
    fontSize: 51px
    fontWeight: 400
    lineHeight: 1.12
    letterSpacing: -0.01em
  display-sm:
    fontFamily: Bikeshed Groovy Display, Georgia, serif
    fontSize: 42px
    fontWeight: 400
    lineHeight: 1.15
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Groovy Display, Georgia, serif
    fontSize: 29px
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: -0.015em
  headline-md:
    fontFamily: Bikeshed Groovy Display, Georgia, serif
    fontSize: 24px
    fontWeight: 400
    lineHeight: 1.25
    letterSpacing: 0em
  headline-sm:
    fontFamily: Bikeshed Groovy Text, Trebuchet MS, sans-serif
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Groovy Text, Trebuchet MS, sans-serif
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Groovy Text, Trebuchet MS, sans-serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Groovy Text, Trebuchet MS, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.02em
  body-lg:
    fontFamily: Bikeshed Groovy Text, Trebuchet MS, sans-serif
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Groovy Text, Trebuchet MS, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Groovy Text, Trebuchet MS, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Groovy Text, Trebuchet MS, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.04em
  label-md:
    fontFamily: Bikeshed Groovy Text, Trebuchet MS, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.05em
  label-sm:
    fontFamily: Bikeshed Groovy Text, Trebuchet MS, sans-serif
    fontSize: 12px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.06em
  code-md:
    fontFamily: ui-monospace, monospace
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
rounded:
  sm: 6px
  md: 12px
  lg: 20px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 40px
motion:
  fast:
    duration: 200ms
    timingFunction: cubic-bezier(0.2, 0.9, 0.3, 1)
  normal:
    duration: 380ms
    timingFunction: cubic-bezier(0.2, 0.9, 0.3, 1)
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.full}"
    padding: 12px
    height: 44px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.full}"
    padding: 12px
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
  status-open:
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

**Purpose.** For the skaters and parents a roller rink writes to: session times, the skate-school term letter, a birthday-party booking and its invoice, read on a fridge door or a phone in the car park. They should feel Friday night at the rink, warm and loud in orange and brown, and find every time, age and price at a glance.

**Temperament.** Density 2, tempo 2, motion 1. A page holds a week of sessions or a party's whole booking, a rhythm of fat script headings over plain, roomy text, and one short roll into place.

**Stance.** Bold: burnt orange carries every cover, title slide and post whole, and the paper inside is cream with orange in the headings, the figures and the links.

**Calling card.** The three-colour wave: three thick parallel stripes that swoop through the top right corner of every cover, title slide and post, gold, cream and chocolate on the orange band, carried by `--pattern`; the rink's three colours, gold, orange and chocolate, straight, crossing the top right corner of the desk behind every sheet, invoice and slide, carried by `--gradient-surface`; and swept along the side of the skate that is the mark, carried by `--logo`.

Groovy is the rink as it looked when the floor was new: a burnt orange wall with three stripes painted across it, a cream schedule board with the sessions chalked in, a fat rounded script over the door. It takes its look from the things the rink already has: the stripe that runs round its walls, the session board, the party room's booking form and the skate counter's receipt book.

Two faces share the page. Bikeshed Groovy Display, a renamed subset of Shrikhand, a heavy, rounded, forward-leaning display script with soft joins, sets covers, titles and headings; its figures come from Kanit's black italic, so a lone figure is as heavy as the script and never reads as a letter. Bikeshed Groovy Text, a renamed subset of Kanit, a sturdy, slightly squared sans with true italics, sets everything that is read: session times, the term letter, prices, the small print about helmets.

Use it for the session timetable, a skate-school or league letter, a party booking and its invoice, a poster for a theme night, a deck for the rink's own season plan. For a membership card or a quiet report it is too loud; Classic or Plain suits better.

What is real and what is a stand-in: nothing here is the person's own material. The sample logo, a quad roller skate with the wave's stripes along its boot, is a placeholder for the rink's own mark; Groove Street Roller Rink, its sessions and its prices are made up.

## Colors

Three colours carry it, the three of the stripe on the rink wall: burnt orange, harvest gold and chocolate, on cream.

- **Primary, burnt orange `#984500`:** links, the amount due and every lone figure, the first series in a chart, the primary button. A shade deeper than the band, so it reads as text on the cream at 5.7:1 and on the deeper cream at 5.0:1, and still as orange, not brown.
- **On-primary, cream `#fff6e8`:** text on orange.
- **Secondary, harvest gold `#b97b05`:** the second series in a chart and the secondary button, with dark brown words on it. Bright gold is a stripe colour, not a text colour, so it stays in the wave and on the desk.
- **Tertiary, chocolate `#3d200b`:** the third series in a chart, and an open session's status.
- **Neutral `#8f7c69`:** list markers and small dividers between times.
- **Surface `#f7ece1` and on-surface `#2a221c`:** a warm peach cream and a brown-black ink, both tinted toward the orange.
- **Surface-variant `#efdfc6` and on-surface-variant `#66543f`:** a deeper cream for a callout and the desk; muted brown for dates, ages and captions.
- **Outline `#e2d2b8`:** fine rules between rows.
- **Error `#a8261d`:** an error on screen, always with a word beside it.
- **Band, burnt orange `#a35400`, and on-band, cream `#fff4e0`:** the ground of every cover, title slide, close slide and post, drawn from `#a85700` at its top left into `#974c00`, every stop at 4.7:1 or more under cream words, with the wave in its corner.

In the dark scheme the paper becomes chocolate `#2e1505`, the colour of a rink's carpeted walls, the ink a warm cream `#f5e8d5`, and the orange lightens to `#f2905a` so links and figures still read. A sheet or a card is lifted a step to `#3b2210` and edged with one fine line instead of a shadow. The band deepens to `#683f00`, a burnt orange in low light, so a cover is never the brightest thing in a dark room, and its wave turns to gold, cream and light orange, all three lighter than the band, so every stripe still shows on it. Printing always uses the light scheme.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 13.4:1 | 14.2:1 |
| on-surface-variant on surface | 6.2:1 | 8.9:1 |
| primary on surface (links) | 5.7:1 | 7.3:1 |
| primary on surface-variant | 5.0:1 | 6.3:1 |
| on-primary on primary | 6.2:1 | 7.3:1 |
| on-secondary on secondary | 5.1:1 | 10.5:1 |
| error on surface | 6.1:1 | 8.8:1 |
| on-band on band | 5.0:1 | 8.1:1 |

**Charts** take, in order: burnt orange `#984500`, harvest gold `#b97b05` and chocolate `#3d200b`, then the muted brown `#66543f`, each at 3.0:1 or more on the cream. Orange, gold and chocolate step by lightness as well as hue (OKLCH 0.49, 0.63 and 0.28), so they stay apart as bars side by side and in a black-and-white print; label each series directly. By night: light orange `#f2905a`, pale gold `#ecc664` and tan `#a0663c`, stepping 0.75, 0.84 and 0.56. Quantities use a ramp of the orange from `#efdfc6` to `#984500`.

## Typography

Scale ratio 1.2, from 17 px body text: 14, 17, 20, 24, 29, 42, 51 and 61 px. In print the sizes are set in points: 17 px body is 11.25 pt, 14 px is 9.25 pt.

- **Display, 61, 51 and 42 px, script:** the cover's title (61 px), a lone figure such as the amount due or a session count (51 px), a pull quote (42 px). Tracked in by −0.01 em, set at 1.1 to 1.15. The script's own figures are its letters' twins, a 0 drawn as its O and a 1 as its I, so the display family takes its figures, dollar and per cent sign from Bikeshed Groovy Figures, Kanit's black italic: as heavy as the script and leaning with it, lining and proportional, a 0 a narrow oval and a 1 a flagged stroke. A lone figure wins by that weight and the orange.
- **Headline, 29 and 24 px script, 20 px sans at 700:** a document's title and its section headings in the script, the third level in the sans so a page never holds more than two sizes of script. The 29 px headline is tracked in by −0.015 em, which the script's heavy joins allow without touching, so a slide title takes two lines where a looser setting would need three.
- **Title, 20, 17 and 14 px, sans at 700:** a session's name, a party package, a line in a schedule.
- **Body, 20, 17 and 14 px at 400:** 17 px at 1.55 for letters and notes, under 75 characters a line; 14 px for the small print under a booking; 20 px for the opening of a letter.
- **Label, 14, 13 and 12 px at 700, tracked 0.04 to 0.06 em:** the head of a table column, a date in a margin, an age group.

The script has one weight, and it never sets running text or a whole sentence of small type. Kanit's true italic marks a song title, a theme night's name or a word in another language. Kanit's figures are proportional, so columns of prices line up on their right edge and their decimal point, every amount to two decimals.

## Layout

A page is a single column of 60 to 70 characters with a side column a third as wide for times and prices, a lg gutter between them, the same on every sheet. A session timetable is one table, a day to a row. A printed page is a Letter sheet whose padding is its margin, 0.6 in or more on every side; a page of more than one sheet numbers each, "1 / 2". Switching to A4 is one pair of properties in the document, as its `AGENTS.md` says.

Spacing: xs 4 px between a time and its session, sm 8 px between lines of a booking, md 16 px between paragraphs and rows, lg 24 px before a heading, xl 40 px between a letter's head and its body. A cover puts its title in the lower left and leaves the top right to the wave. On a phone, the side column folds under the main one, and at 320 px a table of sessions keeps its time and its name and wraps the rest.

## Elevation & Depth

By day a sheet lies on the cream desk under one light from above: a soft brown shade at three depths (`--shadow-1` to `--shadow-3`), never coloured, and the shade is a card's only edge. By night nothing casts a shade: a sheet or a card is lifted a step in lightness, to `#3b2210` on the chocolate page, and edged by one fine line in the outline colour. Print drops every shade, and the sheet is the page.

## Shapes

Corners are round, as a seventies sign's are: sm 6 px for code and small chips, md 12 px for callouts and buttons' neighbours, lg 20 px for covers, cards and slides, and full round ends only on buttons and badges. Rules are 1.5 px (`--rule-weight`), solid, in the outline colour between rows and doubled under a table's head and above its total.

The one drawing is the **wave**: three stripes, each about 17 px thick with 3 px of the ground between them, gold over cream over chocolate on the orange band, where an orange stripe would vanish, rising out of the left, dipping once and sweeping up to the right, about 380 px long, their ends cut on one slant. It sits in the top right corner of a cover above every word. On the desk the same three are straight, 34 px each, crossing the corner at 45 degrees. There is no ornament under a heading.

## Motion & Micro-interaction

A sheet, a card or a slide rolls in from 18 px to the left and stops, in 380 ms with an ease that slows into place (`--motion-enter`), once. Nothing loops, nothing moves while a page is read, and under reduced motion or in print nothing moves at all.

## Voice & Content Strategy

Groovy writes as the rink's front desk talks to a family it knows: warm, quick and exact about the things that matter, times, ages, prices and what to bring. `VOICE.md` holds the detail:

- **Tone:** friendly and plain, a little playful in names, never in facts.
- **Times:** 7 to 10 pm, with the day named; a session's age group beside its name.
- **Money:** $592.00, two decimals, in every table and total.
- **Capitalization:** sentence case for headings, and a theme night's own name as the rink writes it.
- **Spelling:** the reader's own; US dates, March 4, 2026.
- **Safety:** helmet, wrist guard and age rules are said once, plainly, near the top, never in small print alone.

## Components

- **Buttons:** burnt orange `button-primary` with cream words, harvest gold `button-secondary` with dark brown words, label-lg, full round ends, 44 px tall.
- **Link:** burnt orange in the body size, underlined. In print, the address written out.
- **Card:** cream with lg corners and one edge, the soft shade by day and the fine line on the lifted sheet by night, for a party package or a session.
- **Callout:** the deeper cream with md corners, for the line about helmets or the cancellation rule.
- **Table:** `table-header` in label-md on the deeper cream, 1.5 px rules, two decimals in every money column. A timetable, or the party prices.
- **Divider:** the outline at 1.5 px between rows and sections.
- **Caption:** body-sm in the muted brown, for ages, dates and notes.
- **Badge:** label-sm in orange on the deeper cream, full round ends, for Sold out or Ages 6 to 9.
- **Status open:** label-md in chocolate, for a session with places left, always with its word.
- **Icon:** the neutral brown, small, beside a time or an address at most.
- **Error text:** error, on screen only, with a word.
- **Code:** monospace on the deeper cream, sm corners.

## Do's and Don'ts

- Do keep the wave in the top right corner of a cover, above every word.
- Do set every heading and lone figure in the display family, whose figures are the black italic, and everything read in the sans.
- Do give every session its day, its time and its age group in one line.
- Do write every amount with two decimals, so a column of prices lines up on its point.
- Do say helmet and age rules in body text, near the top of the page.
- Don't set a sentence of small text, a table or a caption in the script.
- Don't put the wave, or anything striped, under a paragraph or a figure.
- Don't add a fourth stripe colour, a rainbow or a sunburst; the wave is three colours.
- Don't use colour alone for a sold-out session; write Sold out.
- Don't use orange for body text, or gold for any text on cream.

## Decisions

- The ground is a peach cream `#f7ece1`, tinted toward the orange, with a brown-black ink, because the Purpose's readers meet these papers on a fridge door and a phone, and a warm cream is the rink's schedule board, not a screen's white (D-13).
- The band is burnt orange `#a35400`, because the rink's wall stripe and its sign are that colour and a family should know the rink's papers from across the kitchen; it sits clear of every other cover in the catalogue (D-08). `--gradient-brand` draws it from `#a85700` into `#974c00`, one hue's own range, so the cover is lit like a painted wall rather than a flat swatch (D-15), and its lightest stop still holds the cream words at 4.8:1 (D-67).
- The primary is burnt orange `#984500`, a shade deeper than the band, because links, figures and the amount due must read as text on the cream, at 5.7:1, where the band's own orange would fall short on the deeper cream; it is lighter and clearer than a brown so it reads as the rink's orange, and with the peach-cream ground it keeps clear of the catalogue's other warm oranges, browns and golds by day and by night (D-08).
- Harvest gold `#b97b05` is the secondary and chocolate `#3d200b` the tertiary, so the three colours of the wave are also the three series of a chart, and they step by lightness as well as hue, so bars side by side and a black-and-white print still tell them apart (D-19).
- The display face is Shrikhand, renamed Bikeshed Groovy Display, because a heavy, rounded, leaning script is the lettering on a seventies rink's sign and party flyer, and its weight carries a cover title or a slide title from across a room.
- The display family takes its figures, dollar and per cent sign from Kanit Black Italic, renamed Bikeshed Groovy Figures and served by `unicode-range` (`U+0024-0025, U+0030-0039`), because Shrikhand draws its 0 as its O and its 1 as its I, and a session number, a party total or a section's 01 must never read as letters; the black italic matches the script's weight and lean, so a heading's 7 to 10 sits in it without a seam. The file holds twelve characters, about 4 KB (D-28).
- Kanit draws its hyphen nearly as long as its en dash, so in its own face an id such as INV-2026-013 or a phone number such as (555) 010-0142 reads as a row of dashes. The text subsets and the figures leave the hyphen, the soft hyphen and U+2010 out: in the text roles the fallback face draws a plain short hyphen, and in the display roles Shrikhand's own, about four fifths of its n, reads as a hyphen in an invoice title or a heading, a little apart from the black italic figures beside it.
- The script sets headline-lg and headline-md too, so every slide title and every section of a letter has the rink's voice, and the third heading level drops to the sans so a page holds at most two sizes of script.
- The text face is Kanit, renamed Bikeshed Groovy Text, because its slightly squared, sturdy letters read cleanly at small sizes on a phone and keep company with the script without imitating it; it ships regular and bold, each with its true italic, so nothing is synthesised (D-20, D-29).
- Every strong line in the sans, a title, a label or a bold word, is the one true bold at 700, because the rink's papers need one strong weight, not two, and Kanit's bold is sturdy enough at 12 px; with the black italic figures that is three weights of Kanit, the most D-20 allows.
- Waives D-28: Kanit has no tabular figures, so price columns line up on their right edge and their decimal point, every amount to two decimals, rather than digit by digit; its open, square figures are what keep a time or a price legible on a phone in a car park, which the Purpose ranks above a ledger's alignment.
- The calling card is the three-colour wave, because three stripes running round a rink's walls are the thing every skater remembers, and a stripe is the one device a cover, a desk and a skate can all carry. `--pattern` (`graphics/wave.svg`) draws it in a 1600 by 1000 tile, between x 1190 and 1572 and above y 100, so on the design page's first screen it rides beside the logo above the figure card, on a title slide, a post and a phone it shows whole in the top right corner, and it never runs under a word (D-51). On the band the wave is gold, cream and chocolate, opaque and far apart in lightness, because the deck lays the pattern on its title slide at half strength and a mid-tone stripe would vanish into the orange there; the cream stands in for the orange, which the band itself already is. By night `graphics/wave-dark.svg` draws gold, cream and light orange, all lighter than the deep band, so all three still show.
- `--gradient-surface` carries the same three stripes straight across the desk's top right corner at 45 degrees, gold, orange and chocolate, 34 px each, because the invoice and a deck's pages sit on the desk, and a card that lived only on covers would never reach a bill (D-05). By night the same bands are muted to `#8a6418`, `#8a3f12` and `#4e2c14` on the chocolate page.
- `--gradient-accent`, a post's ground, is the band turned the other way, because a post shared alone should still read as the rink's own wall.
- `--ornament` is `none`, because the catalogue already has many marks under titles and the wave belongs in a corner, not under a heading.
- The sample logo is a quad roller skate in profile: a high chocolate boot with the wave's gold and orange stripes swept along its side, a plate, a toe stop and two orange wheels, because a skate is the rink's own tool and the stripes tie it to every cover; at 16 px it reads as a boot on wheels, and nothing in the catalogue shares the motif (D-45). The three logo properties draw it on cream for the page, in cream and chocolate on the orange band, and in cream and light orange on the dark ground.
- `--shadow-1` to `--shadow-3` are a soft brown shade from one light above, by day only, and the shade is a card's only edge; by night they are one fine outline, with the sheet lifted to `#3b2210`, because a shadow on a dark page is a smear and a lifted sheet reads as paper (D-17, D-41).
- Corners are round, 6, 12 and 20 px, with full round ends only on buttons and badges, because the rink's signs and its party room's furniture are rounded, and three radii keep that consistent (D-38).
- `--rule-weight` is 1.5 px, solid, a little heavier than a hairline so a timetable's rows survive a photocopier at the front desk.
- `--motion-enter` rolls a sheet or a slide in from the left in 380 ms, once, because the Temperament's motion is 1 and a skater arriving at the rail is the only movement the design needs; `--motion-ambient` is none (D-42, D-43).
- The scale ratio is 1.2 from 17 px, because tempo 2 wants a large script title and a clear step to each heading below it, and the Purpose's parents read on a phone, where Kanit's modest x-height wants 17 px rather than 16; at 17 px an invoice sets its parties two to a row, so an address or a payment line never breaks to a lone word.
- The dark scheme is chocolate `#2e1505` with cream ink and a deep burnt orange band `#683f00`, because the Purpose's parents read at night too, and the rink's carpeted walls were that brown.
- Rejected: an all-brown cover with a rainbow of five stripes and a disco ball for the mark, because five colours and a ball turn a family's letter into a party flyer, and a mirror ball is an icon, not the rink's own material.
- Rejected: a cream poster with a sunburst behind a condensed slab headline, because a sunburst is another design's card and a slab face would make the rink read as a sports ground.
