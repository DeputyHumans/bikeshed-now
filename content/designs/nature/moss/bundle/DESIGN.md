---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Moss
description: Deep olive and moss-dark ink on a pale stone paper, a serif cut with a knife's angles over a sturdy sans, and the light of an old wood on every cover and desk. For the quotes, notices to neighbours, aftercare letters and invoices of people who look after trees.
colors:
  primary: "#383500"
  on-primary: "#f2f5ee"
  secondary: "#758f6f"
  on-secondary: "#1b1d15"
  tertiary: "#874723"
  on-tertiary: "#f2f5ee"
  neutral: "#84887b"
  surface: "#f2f5ee"
  on-surface: "#1b1d15"
  surface-variant: "#e8ebe2"
  on-surface-variant: "#595d4f"
  outline: "#d1d4c9"
  error: "#a5342b"
  band: "#384301"
  on-band: "#eef0dc"
  dark:
    primary: "#c9eba8"
    on-primary: "#13130e"
    secondary: "#a1b99b"
    on-secondary: "#13130e"
    tertiary: "#b9774e"
    on-tertiary: "#13130e"
    neutral: "#707369"
    surface: "#13130e"
    on-surface: "#e7e9e0"
    surface-variant: "#22241c"
    on-surface-variant: "#b3b6a9"
    outline: "#35362e"
    error: "#f8a59a"
    band: "#232a05"
    on-band: "#e4e7d4"
typography:
  display-lg:
    fontFamily: Bikeshed Moss Display, Georgia, Times New Roman, serif
    fontSize: 48px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.015em
  display-md:
    fontFamily: Bikeshed Moss Text, Helvetica Neue, Arial, Verdana, sans-serif
    fontSize: 40px
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.02em
  display-sm:
    fontFamily: Bikeshed Moss Display, Georgia, Times New Roman, serif
    fontSize: 33px
    fontWeight: 400
    lineHeight: 1.12
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Moss Display, Georgia, Times New Roman, serif
    fontSize: 28px
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: -0.005em
  headline-md:
    fontFamily: Bikeshed Moss Display, Georgia, Times New Roman, serif
    fontSize: 23px
    fontWeight: 400
    lineHeight: 1.25
    letterSpacing: 0em
  headline-sm:
    fontFamily: Bikeshed Moss Display, Georgia, Times New Roman, serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Moss Text, Helvetica Neue, Arial, Verdana, sans-serif
    fontSize: 19px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Moss Text, Helvetica Neue, Arial, Verdana, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Moss Text, Helvetica Neue, Arial, Verdana, sans-serif
    fontSize: 13.5px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Moss Text, Helvetica Neue, Arial, Verdana, sans-serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Moss Text, Helvetica Neue, Arial, Verdana, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Moss Text, Helvetica Neue, Arial, Verdana, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Moss Text, Helvetica Neue, Arial, Verdana, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.02em
  label-md:
    fontFamily: Bikeshed Moss Text, Helvetica Neue, Arial, Verdana, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.03em
  label-sm:
    fontFamily: Bikeshed Moss Text, Helvetica Neue, Arial, Verdana, sans-serif
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.04em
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
  lg: 32px
  xl: 40px
motion:
  fast:
    duration: 180ms
    timingFunction: cubic-bezier(0.2, 0.7, 0.3, 1)
  normal:
    duration: 480ms
    timingFunction: cubic-bezier(0.2, 0.7, 0.3, 1)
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
    textColor: "{colors.primary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.sm}"
    padding: 4px
  status-done:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.tertiary}"
    typography: "{typography.label-md}"
  status-tertiary:
    backgroundColor: "{colors.tertiary}"
    textColor: "{colors.on-tertiary}"
    typography: "{typography.label-sm}"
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

**Purpose.** For the client who reads a tree surgeon's quote and method statement, then the invoice, and the neighbour who finds a notice through the door before the work and an aftercare letter after it. It should hold the quiet of an old wood, and of people who cut only what needs cutting.

**Temperament.** Density 2, tempo 1, motion 1. A page holds a method statement with its sequence of cuts and a priced list without crowding; the eye moves slowly from one cut-letter title to plain text; light comes up once when a page opens, and nothing moves after.

**Stance.** Quiet: deep olive only in titles' rules, links, figures and the mark; the page is pale stone paper with moss-dark ink. Covers, title slides and social cards are the moss band.

**Calling card.** The light of an old wood. On every cover, title slide, social card and the page's first screen, the edge of a canopy seen from below against the sun fills the top-right corner: dark leaf silhouettes with bright chartreuse light in the gaps, carried by `--pattern`. On a cover's moss band the sunflecks that light casts lie on its right, in `--gradient-brand`. Under every invoice, CV and deck, the desk's top-right corner lies in leaf shade with three sunflecks paler than the stone in it, carried by `--gradient-surface`.

Moss is the paperwork of tree work done well. It takes its look from the places that work happens in: an old wood where the light comes through in pools, a churchyard wall green with moss, the name of a wood cut into the oak sign at its gate, the olive of moss in shade. A sturdy serif whose curves are cut in straight facets, as a knife cuts letters into wood, sets titles and headings; a sturdy sans with a large x-height sets everything read, and in bold the figure a slide is about; the paper is a pale stone with a faint green cast, and the one colour is a deep olive moss.

Two faces share the page. Bikeshed Moss Display, a renamed subset of Alike Angular, sets titles, headings, section numbers and a figure on a card at its one weight, 400, in sentence case, never in capitals; its figures are lining and proportional, and its zero is an upright oval that never reads as an O. Bikeshed Moss Text, a renamed subset of Merriweather Sans, sets body text, labels, tables and the titles of steps at 400, 600 and 700, with a true italic and tabular figures for columns, and `display-md` at 700 in olive: the figure a slide is about, and a closing statement.

Use it for a tree-work quote and its method statement, a notice to neighbours, an aftercare letter, an invoice, a tree survey summary or a short deck for a parish council. For a garden designer's proposals, Earthen suits better; for a field survey with its readings, Field Notes.

What is real and what is a stand-in: nothing here is a person's own material. The acorn is a sample mark that a firm replaces with its own; the canopy and the sunflecks are the design's, not a photograph; Greenhollow Arborists, Wren Lane and every figure are made up.

## Colors

Colour is used as moss grows on stone: deep, in a few places, and never shouting.

- **Primary, deep olive `#383500`:** the rule under a title, links, figures, the mark. Moss in shade, dark enough to read as ink from across a table and as olive close to.
- **On-primary, stone `#f2f5ee`:** text on olive, which here means a button on screen.
- **Secondary, lichen sage `#758f6f`:** the grey-green of lichen on bark: a secondary button with dark ink on it, and the lightest series in a chart.
- **Tertiary, bark rust `#874723`:** the brown of a bracket fungus on a trunk: one mark of note per page, such as "Work done", and the middle series in a chart.
- **Neutral `#84887b`:** list markers and the dots between a date and a place.
- **Surface `#f2f5ee` and on-surface `#1b1d15`:** a pale stone paper with a faint green cast, and a moss-dark ink.
- **Surface-variant `#e8ebe2` and on-surface-variant `#595d4f`:** a panel for an aside or a table head; dates, captions and a page's footer.
- **Outline `#d1d4c9`:** fine rules between rows and sections.
- **Error `#a5342b`:** an error on screen, and a word such as "Do not park here" on a notice, always with its words.
- **Band, deep moss `#384301`, and on-band, pale lichen `#eef0dc`:** the ground of a cover, a title slide, a letterhead band and a social card, deeper at its foot, with three sunflecks of lighter moss on its right, under the canopy.

In the dark scheme the paper becomes a night stone `#13130e`, the ink `#e7e9e0`, and the olive lightens to a pale lichen green `#c9eba8`, so links and figures stay legible. A card or a sheet is lifted a step to `#1a1b15` with one fine edge instead of a shadow, and a panel inside it a step further, to `#22241c`. The band is the same moss a step deeper, `#232a05`, with its sunflecks dimmer, as a wood at dusk, and the canopy in its corner turns near-black against a dimmer lichen light. The desk's shaded corner becomes a moss shade on the night stone, its flecks a step lighter. Printing always uses the light scheme.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 15.5:1 | 15.2:1 |
| on-surface-variant on surface | 6.2:1 | 9.0:1 |
| primary on surface (links) | 11.4:1 | 14.1:1 |
| primary on surface-variant | 10.4:1 | 11.9:1 |
| on-primary on primary | 11.4:1 | 14.1:1 |
| on-secondary on secondary | 4.8:1 | 8.8:1 |
| error on surface | 6.1:1 | 9.6:1 |
| on-band on band | 9.2:1 | 11.9:1 |

**Charts** take, in order: deep olive `#383500`, bark rust `#874723`, lichen sage `#758f6f`, then the grey `#595d4f`, each at 3.2:1 or more on the paper. They step from dark to light (OKLCH lightness 0.32, 0.47 and 0.62) as well as in hue, so a deep olive bar, a rust bar and a sage bar stay apart side by side and in a black-and-white print, and a chart of twelve olive bars reads as a row of dark stems. Label each series directly. By night they step the other way: pale lichen `#c9eba8`, sage `#a1b99b`, rust `#b9774e`. Quantities use a ramp of the olive from `#e8ebe2` to `#383500`.

## Typography

Scale ratio 1.2, from 16 px body text: 13.5, 16, 19, 23, 28, 33, 40 and 48 px. In print the sizes are set in points: 16 px body is 10.5 pt, 14 px is 9.25 pt, and a 48 px title is 31.5 pt.

- **Display, 48 and 33 px serif at 400, 40 px sans at 700:** a document's title and a section's number (48 px, once per page, tracked in by 0.015 em at 1.1); the figure a slide is about and a closing statement (40 px, the sans at 700, tracked in by 0.02 em, in olive); a figure on a card or a pull quote (33 px serif), all lining and proportional.
- **Headline, 28, 23 and 19 px serif at 400:** section titles such as "Method statement", "What to expect on the day" and "Aftercare".
- **Title, 19, 16 and 13.5 px sans at 700:** a tree and where it stands ("Oak, front garden"), a step in a method statement, a table's group.
- **Body, 19, 16 and 14 px at 400:** 16 px at 1.6 is the reading size, kept under 75 characters a line; 19 px for the opening paragraph of a notice; 14 px for captions and a footer.
- **Label, 14, 13 and 12 px at 600, tracked 0.02 to 0.04 em:** table heads, dates beside entries, the "Due" over a figure. Sentence case, never capitals.

The display face has one weight, and the olive is close to the ink in lightness, so a figure in the serif at the size of a heading would only tie with it. The figure a slide is about is therefore `display-md`, the text face at 700 in olive: it wins by weight where it cannot win by colour. Every other figure role keeps the serif, whose figures are lining and whose zero is an upright oval, so an id such as INV-2026-013 in an invoice's title or "01" over a section keeps its zeros distinct from its letters. The text face's figures sit on the line and are proportional by default, with tabular figures in every table and column of totals. Use the sans' true italic for the names of species and for a quoted condition in a tree order.

## Layout

Each page is a fixed US Letter sheet; its padding is the margin, 0.6 in or more on every side, so the page looks the same whatever the print dialog's margin setting. The grid is one text column with a side column a third as wide for a tree's location, its species and the date, set with an lg gutter, the same on every sheet. A method statement runs in numbered steps, one cut per step; a notice to neighbours fits one sheet, with the day, the hours and a telephone number in its first paragraph; each sheet of a longer document carries a footer with the document's name and the page, "1 / 2". Switching to A4 is one pair of properties in the document, as its `AGENTS.md` says.

Spacing: xs 4 px between a label and its value, sm 8 px between the lines of an entry, md 16 px between paragraphs and rows, lg 32 px before a section title, xl 40 px between a letterhead and the body. The space before a section is twice the space inside it, so the page breathes the way a wood does, in clearings. On screen, below the sheet's width, sheets become full-width pages; at 320 px the side column folds under the main one.

## Elevation & Depth

On paper, none: a shadow costs ink and reads as a template in a client's hand. On screen by day a sheet lies on the desk of damp stone with a gentle shadow (`--shadow-2`: a 1 px contact shade and a soft fall, tinted by the moss ink, from one light above), so it reads as a page; the shadow is a card's only edge. `--shadow-1` is the faintest contact shade, `--shadow-3` lifts the one thing that floats. By night nothing casts a shadow: a card or a sheet is lifted a step in lightness, `#1a1b15` on the `#13130e` page, with one fine edge in the outline colour. Print drops them all.

## Shapes

Corners are softened like worn stone, never round: sm 3 px for a badge or code, md 6 px for a button or a callout, lg 10 px for a card or a sheet on screen. Rules are fine, 1 px solid in the outline colour between rows and sections; under a document's title the page draws the one rule in deep olive.

There is no **ornament**: a break between parts of a letter is space and the fine rule. The one drawn shape is the **canopy** (`--pattern`), seen from below against the sun: a field of bright chartreuse light, palest where the sun is, at the corner, overlaid by some forty-five large beech leaves, 40 to 70 px long, as silhouettes in two near-black olives, each on a short stalk, so the light shows in the gaps between them, and the lowest leaves hang past the light's edge. No branch, no twig and no ray: the leaves are the canopy itself, not a bough reaching in. It is opaque, so it holds at the half strength a deck gives it, and it keeps to x 1140 and over and y 104 and under of the tile, so it never runs under a word or onto the first screen's figure card. The **sunflecks** are ellipses of pale sun with a firm edge, wider than they are tall, as the sun's own image falls through a gap in leaves: on the desk three of different sizes, 124 to 240 px across, inside the leaf shade of its top-right corner and beside the sheet, never on it; on a cover three of lighter moss at the band's upper right, under the canopy and clear of every line of words.

## Motion & Micro-interaction

One arrival. A sheet, a card or a slide comes up from nothing in 480 ms, easing out, from a touch too bright to its own colours (`bs-dapple`), the way light comes up when a cloud moves off a wood. Hover and focus change colour in 180 ms. Nothing loops, nothing moves for longer than half a second, and under reduced motion and in print everything stands still.

## Voice & Content Strategy

Moss writes the way a careful tree surgeon talks at a client's door. `VOICE.md` holds the detail:

- **Tone:** calm, plain and exact about what will be cut, why, on which day, and who will tidy up.
- **The work, not adjectives:** "reduce the crown by about a quarter, cutting back to growth points", never "a good haircut".
- **Neighbours first:** a notice gives the day, the hours, what will stand in the lane and a number to call, in its first paragraph.
- **Capitalization:** sentence case for every heading and title.
- **Dates and money:** Wednesday, March 18, 8 am to 4 pm; $1,480.00, every line priced.
- **Spelling:** British in prose; US dates and money for a US client.

## Components

- **Buttons:** on screen only, olive `button-primary` with stone text and sage `button-secondary` with moss-dark text, label-lg, md corners, 44 px tall. A printed page has none.
- **Link:** deep olive in the body size, underlined. In print, write the address out in full.
- **Card:** paper with lg corners and one edge: the soft paper shadow by day, a fine outline on the lifted card by night, for a tree's entry in a survey or the summary of a quote.
- **Callout:** the pale panel with md corners, for what a neighbour must do ("Please move cars from the lane by 7:30 am"). Prints as plain text inside a fine rule.
- **Table:** `table-header` in label-md on the pale panel, fine `divider` rules, tabular figures, for a priced list or a schedule of trees.
- **Divider:** the outline at 1 px between rows and sections; the olive rule only under a title.
- **Caption:** body-sm in on-surface-variant, for a species, a location or a note under a drawing.
- **Badge:** label-sm in olive on the pale panel with sm corners, for a state such as "Tree preservation order".
- **Status done:** label-md in bark rust, for "Work done" beside a step.
- **Status tertiary:** label-sm in stone on bark rust with sm corners, for the one tag a page needs.
- **Icon:** neutral, small, beside a telephone number at most.
- **Error text:** error, on screen only, always with words.
- **Code:** monospace on the pale panel, sm corners.

## Do's and Don'ts

- Do put the day, the hours and a telephone number in the first paragraph of a notice to neighbours.
- Do give every line of a quote or an invoice its own price.
- Do set a figure in a column in the sans, in tabular figures, and the figure a slide is about in the sans at 700, in olive.
- Do keep the canopy in a cover's corner and the sunflecks on the desk in its shaded corner, beside a sheet, never under a word.
- Do check every page on US Letter and on A4 before sending it.
- Don't set a title in capitals; the cut-letter face is set in sentence case.
- Don't fake a bold of the display face; it has one weight, and a heading that needs more is a size larger.
- Don't use colour as the only way to tell a protected tree from another; say it in words.
- Don't add photographs of chainsaws, hard hats or felled trunks to a notice; a reader who is worried about a tree does not need them.
- Don't put a second accent colour, a shadow or a tinted panel on a printed page.

## Decisions

- The display face is Alike Angular, renamed Bikeshed Moss Display, set in sentence case at 400 for titles, headings, section numbers and a figure on a card, because the Purpose's readers meet tree work beside the oak sign at a wood's gate and the board on a churchyard bench, whose letters are cut with a knife, and this face draws its curves as the straight facets such a cut leaves.
- `display-md`, the figure a slide is about and a closing statement, is the text face at 700 in olive, because the face above has one weight and the olive cannot be lighter without landing on another design's green, so a figure in the serif would tie with the heading above it; at 700 it wins by weight (D-32).
- Its figures decided it: a quote, an invoice and a deck set totals, dates and ids such as INV-2026-013 in the display roles, so the face has to carry lining, proportional figures and a zero that never reads as an O (D-28). A flared inscriptional face, the obvious choice for letters cut in stone, usually has hanging figures and a zero as round as its O, so it cannot carry them.
- The text face is Merriweather Sans, renamed Bikeshed Moss Text, at 400, 600 and 700 with its true italic, because a notice is read on a phone in a doorway and a method statement on paper on a kitchen table, and a large x-height and sturdy strokes hold up at 14 px and at 9.25 pt; it is not one of the faces every interface uses (D-21), and the pair is new in the catalogue (D-08).
- The text face is drawn at 96% of the size asked for (`size-adjust` in `fonts/fonts.css`), because it is wide for its size, and at full size an address such as "418 Larch Street, Suite 2" breaks in an invoice's narrow columns; at 96% a 16 px body still reads as large as most faces at 16 px, and the scale above is unchanged.
- Both subsets leave out the hyphen-minus, because each face draws it as wide as an en dash, so "INV-2026-013" or "(555) 010-0142" would read as a range; the fallback faces named after them, Helvetica Neue and Arial for the text and Georgia for the titles, draw a short one, and the subsets keep their en dash for real ranges.
- The paper is a pale stone with a faint green cast (`#f2f5ee`) and the ink a moss-dark near-black (`#1b1d15`), because the documents are read beside a wall or a trunk, and a cool, green-tinged paper reads as stone where a warm one would read as a garden studio's oat paper (D-13).
- The accent is a deep olive (`#383500`), moss in shade, dark enough to read as ink from across a table, so the Stance can stay quiet; it is darker and yellower than the catalogue's garden and pitch greens, so a page in Moss is not a page in either (D-08).
- `band` is deep moss `#384301`, a forest's olive, because a cover, a title slide and a social card need a ground for pale type, and this one sits clear of the ledger greens, the pitch greens and the chalkboard teals.
- The calling card is the light of an old wood, because the Purpose's feeling, the quiet of a wood where someone careful is at work, is what a client and a neighbour should carry away, and light falling through a canopy is the one thing every old wood has. `--pattern` (`graphics/canopy.svg`) draws the canopy's edge as it looks from below against the sun, some forty-five large dark leaves, each 40 to 70 px long on its own stalk, with light only in their gaps, in the top-right corner of a 1600 by 1000 tile, from x 1140 and no lower than y 104. The leaves are few and large so each reads as a leaf on a cover 400 px wide and at the half strength of a title slide. It is drawn as silhouettes rather than as leaves on a bough because a canopy seen from beneath is what a reader under an old tree sees, and because a branch reaching into a cover's corner is another design's; opaque near-black against near-white chartreuse, it reads on the moss band at half strength and on the paper of the page's first screen, and keeps clear of every title and of the first screen's figure card.
- `--gradient-surface` puts the desk's top-right corner in leaf shade, deep moss at a fifth of its strength (`#c0c5af` fading to the stone `#e2e6da`), and sets three sunflecks of pale sun, `#f7f7e1`, of different sizes inside it, because light through leaves is only seen against shade, and so an invoice, a CV or a deck carries the card in its first screen without a word sitting on it. The shade's outer colour is the stone itself, so it is also the desk. By night the shade is moss on the night stone, `#1a1d0b`, with flecks a step lighter, `#2f3222`.
- `--gradient-brand` is the moss band, lighter at its top and deeper at its foot, with three sunflecks of lighter moss at its upper right, under the canopy, one hue's own range (D-15), because the light that comes through the canopy falls on the cover as it does on the desk. Each fleck is solid to 60% of its size and gone by 78%, so it has the edge a fleck of sun has, and all three sit right of 75% of the width and above the byline, where no title, lede or byline runs on a cover, a title slide, a closing slide, a landing page or a phone. By night they keep the day's lighter moss on the deeper band, a little fainter, so the pair reads as the same light at dusk.
- `--gradient-accent`, a social card's ground, is the same moss with its sunflecks just under the canopy at the top of a tall card, above its words, because a card shared on its own should read as the cover it came from.
- `--shadow-1` to `--shadow-3` are moss-tinted paper shadows from one light above, by day on screen only, because a sheet on a stone desk is the picture the Purpose wants; print drops them (D-41).
- By night the shadows are gone, `--surface-raised` is the lifted `#1a1b15` with a fine edge, the desk is the page's own stone with a moss shade and flecks a step lighter, and the canopy is near-black against a dimmer lichen light (`graphics/canopy-dark.svg`), because a shadow on a dark ground reads as a smear and a raised card should be lighter than its desk (D-17).
- The night band is a deeper moss `#232a05`, never pale, because a cover that turned light at night would be the brightest thing in a dim room (D-17); its olive and its canopy tell it from the near-black page.
- `--ornament` is `none`, because the page then draws its own fine olive rule under a title, and a drawn flourish there would compete with the canopy, which is the card.
- The sample logo is an acorn, its scaled cup on a short stalk over the nut, with a glint of light on the nut's shoulder, because an oak's seed is the old wood's own material and reads as an acorn at 16 px and in a deck's footer (D-45). The three logo properties name it in deep olive for the paper, in pale lichen for the moss band in either scheme, and in lichen green for the dark page.
- The secondary is lichen sage `#758f6f` and the tertiary bark rust `#874723`, so olive, rust and sage step from dark to light as well as in hue and stay apart as bars side by side and in grey (D-19).
- `--motion-enter` is one fade of 480 ms from a touch too bright (`bs-dapple`), because the Temperament's motion is 1 and light coming up in a wood is the only movement the Purpose has; it ends at the page's own colours (D-42, D-44).
- `--rule-weight` is 1 px solid in the outline colour, because the rules here only separate, and the card is the light, not the line.
- The scale ratio is 1.2 from 16 px, because tempo 1 wants one cut-letter title and small, even steps after it, and 16 px body prints at 10.5 pt.
- Rejected: a ground of dark forest green with a monospace for every measurement, like a tree surveyor's data logger, because the notice and the invoice print on paper, a slab of green costs toner, and a monospace says "software" to a neighbour.
- Rejected: a grey stone paper strewn with lichen dots, in a rounded sans laid out freely, because dots in a cover's corner read as a planting plan's canopies or a game's blots, and lichen at that size is a texture nobody remembers.
