---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Orchard
description: A sturdy book serif over a plain sign-painter's sans, russet covers with a fruiting bough of cider apples in the corner, apple red figures on paper the colour of a cut apple, and two windfalls on a desk the colour of cider held to the light. For a cider maker's harvest calendar, tasting sheet, barrel orders and invoices.
colors:
  primary: "#a2484e"
  on-primary: "#fbf3e6"
  secondary: "#27420b"
  on-secondary: "#fbf3e6"
  tertiary: "#ad7c1d"
  on-tertiary: "#201a12"
  neutral: "#887764"
  surface: "#f2f1e2"
  on-surface: "#221a12"
  surface-variant: "#ebe8da"
  on-surface-variant: "#5d4c3b"
  outline: "#d7d1bb"
  error: "#8c1d4a"
  band: "#833f29"
  on-band: "#fbf3e6"
  dark:
    primary: "#fb979a"
    on-primary: "#231409"
    secondary: "#779551"
    on-secondary: "#231409"
    tertiary: "#f0d08f"
    on-tertiary: "#231409"
    neutral: "#928373"
    surface: "#231409"
    on-surface: "#ede7dd"
    surface-variant: "#2f2015"
    on-surface-variant: "#cbbba9"
    outline: "#463425"
    error: "#f2a0c0"
    band: "#6c311e"
    on-band: "#f6ecdd"
typography:
  display-lg:
    fontFamily: Bikeshed Orchard Display, Georgia, serif
    fontSize: 51px
    fontWeight: 600
    lineHeight: 1.08
    letterSpacing: -0.018em
  display-md:
    fontFamily: Bikeshed Orchard Display, Georgia, serif
    fontSize: 42px
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.015em
  display-sm:
    fontFamily: Bikeshed Orchard Display, Georgia, serif
    fontSize: 35px
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: -0.012em
  headline-lg:
    fontFamily: Bikeshed Orchard Display, Georgia, serif
    fontSize: 29.5px
    fontWeight: 600
    lineHeight: 1.18
    letterSpacing: -0.008em
  headline-md:
    fontFamily: Bikeshed Orchard Display, Georgia, serif
    fontSize: 24.5px
    fontWeight: 600
    lineHeight: 1.22
    letterSpacing: -0.004em
  headline-sm:
    fontFamily: Bikeshed Orchard Display, Georgia, serif
    fontSize: 20.5px
    fontWeight: 600
    lineHeight: 1.28
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Orchard Display, Georgia, serif
    fontSize: 20.5px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Orchard Text, Helvetica Neue, Arial, sans-serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Orchard Text, Helvetica Neue, Arial, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Orchard Text, Helvetica Neue, Arial, sans-serif
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Orchard Text, Helvetica Neue, Arial, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Orchard Text, Helvetica Neue, Arial, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Orchard Text, Helvetica Neue, Arial, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.03em
  label-md:
    fontFamily: Bikeshed Orchard Text, Helvetica Neue, Arial, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.04em
  label-sm:
    fontFamily: Bikeshed Orchard Text, Helvetica Neue, Arial, sans-serif
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.05em
  code-md:
    fontFamily: ui-monospace, monospace
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
rounded:
  sm: 3px
  md: 6px
  lg: 10px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 40px
motion:
  fast:
    duration: 180ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
  normal:
    duration: 380ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 12px
    height: 44px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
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
    textColor: "{colors.secondary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: 4px
  highlight:
    backgroundColor: "{colors.tertiary}"
    textColor: "{colors.on-tertiary}"
    typography: "{typography.label-md}"
    rounded: "{rounded.sm}"
    padding: 4px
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

**Purpose.** For the papers a cider maker sends its pickers and publicans: the harvest calendar, the year's tasting sheet, a pub's barrel order and its invoice. At a glance they should feel September in an orchard, the fruit heavy on the bough, and find the date and the amount where they look first.

**Temperament.** Density 2, tempo 1, motion 1. A page holds a season's calendar or a dozen lines of an order without crowding, the rhythm is slow and even with one large title, and a sheet settles into place once when it opens.

**Stance.** Marked: colour sits in a few blocks, the russet cover with its bough and the cider-coloured desk under every sheet; on the paper itself it is only the apple red of the figures, the links and the mark.

**Calling card.** A fruiting bough of cider apples, its leaves and five apples, one of them a russet, reaching in past the top-right corner of every cover, title slide, social card and the page's first screen, carried by `--pattern`; under every sheet, invoice and slide two of its windfalls lie in the desk's top-right corner, on a desk the colour of cider held up to the light, carried by `--gradient-surface`.

Orchard is a cider maker's paperwork at harvest time. It takes its look from the things that pass through a press house in September: the russet skin of a late apple, the leaves on a laden bough, a glass of last year's cider held up to the window to judge its colour, and the plain painted lettering on a barrel's head. The cover is that russet; the paper is the cream of a cut apple's flesh; the one strong colour on the page is the red on a cider apple's cheek, kept for figures, links and the mark.

Two faces share the page. Bikeshed Orchard Display, a renamed subset of Vollkorn at 600 and 700, sets titles, headings and every figure that matters: a sturdy, warm book serif, drawn to be read rather than admired, with its figures made lining so an amount or a date stands on the line. Bikeshed Orchard Text, a renamed subset of Overpass, sets everything read and every label: an open sans that comes from painted road signs, so a picker's start time or a keg count reads at arm's length, with a true italic and figures that line up in a column.

Use it for a harvest calendar and a pickers' letter, a tasting sheet for the year's pressings, a barrel or keg order from a pub and the invoice that follows it, a cellar-door price card, or a short report to the growers whose trees the fruit came from. For dense technical documents Technical suits better; for a market stall's day-to-day lists, Market Stall.

What is real and what is a stand-in: nothing here is a person's own material. The sample mark, an apple halved from stalk to eye showing its core and two pips, the bough on the cover and the windfalls on the desk are placeholders a cider maker replaces with its own mark or keeps as decoration; Ledbury Lane Cider, its pickers' rates, its kegs and its figures are made up.

## Colors

Colour comes from the fruit and the drink: russet for the cover, apple red for whatever the reader must not miss, leaf green and cider amber as supporting inks.

- **Primary, apple red `#a2484e`:** the red on a cider apple's cheek, softened by the bloom on its skin. Figures, links, the amount due, the first series of a chart. Never a whole block on paper.
- **On-primary, cream `#fbf3e6`:** words on an apple red button.
- **Secondary, leaf green `#27420b`:** the shaded side of an apple leaf. A secondary button, a badge for a variety that is ready, the second series of a chart.
- **Tertiary, cider amber `#ad7c1d`:** the colour of a finished cider. One highlight per page at most, such as the pressing date, and the third series of a chart; never text on paper.
- **Neutral `#887764`:** list markers, icons and the dots between a date and a place.
- **Surface `#f2f1e2` and on-surface `#221a12`:** paper the colour of a cut apple's flesh, a cream with a breath of green in it, and a warm near-black ink, the colour of wet bark.
- **Surface-variant `#ebe8da` and on-surface-variant `#5d4c3b`:** a table head, a note in a box; dates, places, captions and footers.
- **Outline `#d7d1bb`:** the fine rules between rows and sections.
- **Error `#8c1d4a`:** a damson crimson, darker and cooler than the apple red so the two are never confused, always with a word beside it.
- **Band, russet `#833f29`, and on-band, cream `#fbf3e6`:** the skin of a russet apple, the ground of every cover, title slide and social card, drawn from a lighter russet `#8e4630` at the top left into `#70351f` at the foot.

In the dark scheme the paper becomes the inside of the press house at night, a deep brown `#231409`, the ink `#ede7dd`, and the apple red lightens to `#fb979a` so links stay legible, kept as soft as it is by day; a sheet or a card is lifted to `#2f2015` instead of throwing a shadow. The band deepens to `#6c311e` with cream words, so a cover is never the brightest thing in a dim room, and the bough is drawn a shade lower to sit on it. The desk becomes cider in a dark cellar, deep amber-brown with a faint light at its top. Printing always uses the light scheme.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 15.1:1 | 14.5:1 |
| on-surface-variant on surface | 7.2:1 | 9.5:1 |
| primary on surface (links) | 5.2:1 | 8.5:1 |
| primary on surface-variant | 4.8:1 | 7.5:1 |
| on-primary on primary | 5.3:1 | 8.5:1 |
| on-secondary on secondary | 10.2:1 | 5.3:1 |
| error on surface | 7.7:1 | 9.0:1 |
| on-band on band | 7.0:1 | 8.6:1 |

**Charts** take, in order: apple red `#a2484e`, leaf green `#27420b` and cider amber `#ad7c1d`, each at 3.2:1 or more on the paper. They step in lightness as well as in hue (OKLCH lightness 0.52, 0.32 and 0.62), so three bars side by side stay apart for a reader who cannot tell red from green and on a black-and-white printout; a fourth series takes the bark brown `#655043`, and from the fourth on every bar is labelled directly. By night they are the light apple red `#fb979a`, the leaf green `#779551` and a pale cider `#f0d08f` (lightness 0.78, 0.63 and 0.87). Quantities use a ramp of the apple red from `#ebe8da` to `#a2484e`.

## Typography

Scale ratio 1.2, from 17 px body text: 14, 17, 20.5, 24.5, 29.5, 35, 42 and 51 px. In print the sizes are set in points: 17 px body is 11.25 pt, 14 px is 9.25 pt, and a 29.5 px heading is 19.5 pt.

- **Display, 51, 42 and 35 px, serif:** a document's title at 600 (51 px), once; at 700 a lone figure, a total or a closing line (42 and 35 px), so the figure on a slide or a card outweighs the words around it. Tracked in by −0.012 to −0.018 em and set at 1.08 to 1.12.
- **Headline, 29.5, 24.5 and 20.5 px, serif at 600:** slide titles, section headings, a variety's name on a tasting sheet.
- **Title, 20.5 px serif at 600, 17 and 14 px sans at 700:** a card's title, then a sub-heading inside a section, then the heading of a table group.
- **Body, 20, 17 and 14 px sans at 400:** 17 px at 1.55 is the reading size, kept under 75 characters a line; 20 px for a letter's opening paragraph; 14 px for notes, dates and the page footer.
- **Label, 14, 13 and 12 px sans at 600 to 700, tracked 0.03 to 0.05 em:** column heads, a field's name on an order, the small line above a figure. Sentence case: the road-sign face is legible without capitals.

Vollkorn's own figures are old-style, which hang below the line; Orchard's copy has its lining figures made the default, so "$1,195.00" or "September 14" stands level, and its proportional spacing keeps a lone 1 from leaving a gap. Overpass's figures are lining; in a table or a column of totals the templates ask for its tabular forms. Overpass files its middle dot and its spacing accents as combining marks, which a browser sets with no width, so "Invoice · Due" would close up, and both faces draw a hyphen wider than 0.4 em, so an id would read with dashes; Orchard's copies leave those few characters out and they come from the next face in each stack, Helvetica Neue or Arial beside the text and Georgia beside the display, whose hyphens are short. Use the text face's true italic for a variety's name in running text and for a note in the margin.

## Layout

Each page is a fixed US Letter sheet whose padding is its margin, 0.6 in or more on every side. The grid is twelve columns with a lg gutter: a letter or a tasting sheet uses one column of text eight columns wide with the remaining four for dates, varieties or notes; a calendar or an order runs the full width as a table. Every sheet of more than one carries a footer with the business name and the page, "2 / 3". Switching to A4 is one pair of properties in the document, as the template's own `AGENTS.md` says.

Spacing: xs 4 px between a figure and its label, sm 8 px between lines of an entry, md 16 px between rows of a calendar and between paragraphs, lg 24 px before a heading, xl 40 px between a letterhead and the body. On a phone the side column folds under the main one, and a calendar's table scrolls sideways inside its own box rather than shrinking its type.

## Elevation & Depth

By day a sheet lies on the cider-coloured desk and casts a soft shadow from one light above, tinted with the bark-brown ink rather than grey: `--shadow-1` for a small card, `--shadow-2` for a sheet or a slide, its only edge, and `--shadow-3` for the one thing that floats. By night nothing casts a shadow: a sheet or a card is lifted to `#2f2015` and edged by one line in the outline colour, because a soft shadow on a dark ground reads as a smear. Print drops every shadow, and the sheet is the page.

## Shapes

Corners are softened, as a cut and sanded label is: sm 3 px for code and a highlight, md 6 px for buttons and callouts, lg 10 px for cards and the cover, and full only for a small badge. Rules are a single 1 px line in the outline colour between rows and sections, and the ink colour under a table's head and above its total.

There is no **ornament**: a section begins with its heading and space, and nothing sits under a title. The one large shape is the **bough**: a branch of cider apples coming in past a cover's top-right corner, its bark drawn in a dark brown, two greens of leaf, four red-flushed apples streaked down from the stalk and one russet, every shape edged with a cream keyline so it holds at the half strength a deck gives it, about 400 px across and never more than 100 px down the tile, so it stays in the corner and above every word. On the desk lie two **windfalls** from it, seen from above as the desk is: a red cider apple with its stalk standing in its dimple and a golden russet, each shaded from the dark dimple through the light on its shoulders to its darker sides. Small, as the mark, the orchard is one apple halved from stalk to eye: the apple red skin, the pale flesh, the stalk in its dimple and a heart-shaped core with two pips. The mark, the bough and the windfalls are three different things from one orchard, so a cover never shows the same picture twice.

## Motion & Micro-interaction

One movement. When a sheet, a slide or a card opens it rises 8 px into place and fades in over 380 ms, easing out, and is still from then on (`--motion-enter`). Buttons change colour in 180 ms. Nothing loops, nothing moves on its own afterwards, a reader who asks for reduced motion sees none of it, and paper is always still.

## Voice & Content Strategy

Orchard writes as a cider maker writes to the people it works with every season: pickers, publicans and the neighbours whose trees it presses. `VOICE.md` holds the detail:

- **Tone:** warm and plain, exact about dates, rates, volumes and money. A little dry humour in a variety's or a field's name, never in a figure.
- **Seasons, not slogans:** a sentence says what happens, when, and what to bring.
- **Capitalisation:** sentence case for headings and labels; a variety's name keeps its own capitals.
- **Dates and money:** September 14, $18.50 an hour, $1,195.00; volumes with their unit, as "4 kegs" or "2 boxes, 5 gallons each".
- **Calls to action:** the thing that happens, as "Send the barrel order" or "Book a picking day".

## Components

- **Buttons:** apple red `button-primary` and leaf green `button-secondary`, label-lg, md corners, 44 px tall so a picker can tap them with a glove off.
- **Link:** apple red in the body size, underlined. In print, write the address out.
- **Card:** paper with lg corners and one edge: the soft shadow by day, the outline on a lifted card by night. For a variety on a tasting sheet or a delivery on an order.
- **Callout:** the pale variant with md corners, for a note such as "Bring gloves; we supply the bags".
- **Table:** `table-header` in label-md on the pale variant, fine `divider` rules, tabular figures, the total above a rule in the ink. Use one for a picking calendar, an order or an invoice's lines.
- **Divider:** the outline at 1 px between rows and sections.
- **Caption:** body-sm in on-surface-variant, for dates, orchards and notes.
- **Badge:** label-sm in leaf green on the pale variant with full corners, for a status such as "Ready to pick", always a word, never a dot alone.
- **Highlight:** label-md on cider amber with sm corners, once per page at most, for the one date that matters.
- **Icon:** neutral, small, beside a contact line at most.
- **Error text:** crimson with a word that says what is wrong.
- **Code:** monospace on the pale variant, sm corners. A cider maker's papers rarely need it.

## Do's and Don'ts

- Do put the date, the place and the amount where a reader looks first: in the title, a figure or the first line.
- Do keep the bough on covers, title slides and social cards, and the paper itself clear of drawings.
- Do keep the apple red for figures, links and the mark; let a cover's russet do the colour work.
- Do name volumes and rates with their unit: "4 kegs", "$18.50 an hour".
- Do check every page on US Letter and on A4 before sending it.
- Don't put the bough, or any picture of fruit, under a paragraph or a table.
- Don't set body text below 14 px (9.25 pt), or a label in capitals tracked wide.
- Don't use the cider amber for text on paper; it is a highlight and a chart colour only.
- Don't use colour alone to say a variety is ready or a payment is late; add the word.
- Don't add more apples or leaves to a document, as bullets, icons or a picture behind text, or a rustic distressed texture.

## Decisions

- Waives D-83: the ground is the flesh of a cut apple, a cream with a breath of green, from the fruit the Purpose is about; the red stays on the apple's cheek, in the primary.
- The display face is Vollkorn, renamed Bikeshed Orchard Display, at 600 for titles and headings and 700 for figures, because the Purpose is a working cider maker's papers and Vollkorn is a sturdy, warm book serif that reads as made for use rather than for show; its old-style figures are made lining in the build so an amount, a date or a keg count stands on the line wherever data appears (D-28).
- The text face is Overpass, renamed Bikeshed Orchard Text, because its letters come from painted road signs and a picker reading a start time or a publican checking a keg count reads at arm's length, often outdoors; it is open and plain without being one of the faces every interface uses (D-21), and the pair is new in the catalogue (D-08).
- The paper is the cream of a cut apple's flesh with a breath of green in it (`#f2f1e2`) and the ink a warm near-black like wet bark, so a page reads as the inside of the fruit the documents are about and still prints as plain white (D-13).
- The accent is the apple red `#a2484e`, the red on a cider apple's cheek with the bloom still on it, kept for figures, links and the mark, because a picker or a publican looks first for a date and an amount, and one strong colour on the page points straight at them (D-14).
- The calling card is the fruiting bough in `--pattern` (`graphics/branch.svg`), because a laden bough at harvest is the one picture that says orchard before a word is read, and drawn in the cover's top-right corner it reaches into the document the way a branch reaches over a gate. Every shape in it has a cream keyline over opaque, saturated fills, so the bough still reads on the russet at the half strength a deck's title slide gives it. The art sits at x 1200 and over and never below y 100 of a 1600 by 1000 tile: on the first screen it stays above the figure card, on a title slide and a social card only the corner shows, and the apples hang nearest the corner so a 340 px card still shows two of them. By night the same bough is drawn a shade lower (`graphics/branch-dark.svg`) for the deeper band.
- `--gradient-surface`, the desk under every sheet, invoice and slide, carries the card to the documents that never show a cover: two windfalls from the bough, a red cider apple and a golden russet, lie in its top-right corner beside the sheet, seen from above, shaded from the stalk's dimple to their sides, the red one with its stalk standing in the dimple, so the orchard shows in an invoice's first screen; the desk itself is cider held up to the light, pale straw at the top deepening to amber at the foot. That is the grammar's four layers: the red apple's stalk, two apples and the cider. By night the same windfalls lie a shade lower on cider in a dark cellar.
- `band` is russet `#833f29`, and `--gradient-brand` draws it from `#8e4630` into `#70351f`, one hue's own range, because a russet apple's skin is the orchard's own colour and the leaf green and red of the bough read on it; the cover is russet rather than apple red, which would sit on top of the catalogue's bill-poster and sale-sign reds.
- `--gradient-accent`, a social card's ground, is the same russet drawn the other way, because a card shared on its own should read as the cover it came from.
- By night the band deepens to `#6c311e` with cream words (D-17), and the bough's own greens and reds carry the cover in the dark, since the deep red-brown range is shared by several designs.
- Leaf green `#27420b` and cider amber `#ad7c1d` are the secondary and tertiary, set at lightness 0.32 and 0.62 either side of the apple red's 0.52, so a chart's first three bars stay apart in greyscale and for a reader who cannot tell red from green (D-19); leaf green stays off the covers, so the russet and the bough are the cover's only colours.
- `--shadow-1` to `--shadow-3` are soft and tinted with the bark-brown ink, from one light above, on screen by day only (D-41); by night they become a single outline, `--surface-raised` the lifted `#2f2015`, because a raised sheet in the dark is lighter than its desk.
- `--ornament` is `none`, because a leaf or a sprig under each title would be one more underline in a catalogue full of them, and the bough already says orchard on every cover; on paper a section begins with its heading and space.
- `--motion-enter` is one settle, up 8 px and in over 380 ms, because the Temperament's motion is 1: a sheet arrives once, the way one is laid on a table, and then is still (D-42).
- The sample logo is an apple halved from stalk to eye, the cut a cider maker makes to look at a variety's flesh and core: its own outline with the stalk in its dimple, the pale flesh, and a heart-shaped core with two pips. It is drawn from the subject's own material, has no letters and no leaf, and at 16 px it reads as half an apple, pale inside a red skin; it is a different object from the bough on the cover and the windfalls on the desk, so a cover never shows one picture twice (D-45). The three logo properties name it in apple red and straw for the paper, as a cream line drawing for the russet band in either scheme, and in light apple red for the dark page.
- The scale ratio is 1.2 from 17 px, because tempo 1 wants one large title and even steps after it, and 17 px of an open sans reads comfortably on a phone held at arm's length in an orchard.
- Rejected: a green-and-red farmhouse look with a gingham desk, an apple-red cover and leaves between every section, because a red cover sits among the catalogue's reds, a check belongs to a picnic rather than a press house, and a leaf under every heading is decoration a reader has to look past.
- Rejected: a dark cellar design on oak-black with gold type, the cider as a label on a bottle, because the pickers' calendar and the barrel order are working papers printed and pinned up in daylight, and a black slab costs toner and reads as a luxury drink, not as a farm's paperwork.
