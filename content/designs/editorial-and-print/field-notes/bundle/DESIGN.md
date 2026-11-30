---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Field Notes
description: A naturalist's field notebook. A sturdy slab for headings over a warm reading serif, graphite ink on buff paper, a deep moss green, and a specimen tag tied under each section's heading. For survey reports, site notes, field guides and project diaries.
colors:
  primary: "#556b2f"
  on-primary: "#ffffff"
  secondary: "#84867d"
  on-secondary: "#1a1c17"
  tertiary: "#5e3218"
  neutral: "#7b7d74"
  surface: "#f1efe1"
  on-surface: "#262823"
  surface-variant: "#e9e5d3"
  on-surface-variant: "#55574e"
  outline: "#cdc8b4"
  error: "#b0281f"
  band: "#2c2f2a"
  on-band: "#f1efe1"
  dark:
    primary: "#cbd38c"
    on-primary: "#1b1d17"
    secondary: "#8e9087"
    on-secondary: "#1b1d17"
    tertiary: "#9c5833"
    neutral: "#868a7c"
    surface: "#1b1d17"
    on-surface: "#e9e7da"
    surface-variant: "#252820"
    on-surface-variant: "#b1b3a5"
    outline: "#3c4034"
    error: "#f29a8a"
    band: "#282b25"
    on-band: "#ece9dc"
typography:
  display-lg:
    fontFamily: Bikeshed Field Notes Display, Georgia, serif
    fontSize: 48px
    fontWeight: 600
    lineHeight: 1.08
    letterSpacing: -0.015em
    fontFeature: '"lnum", "pnum"'
  display-md:
    fontFamily: Bikeshed Field Notes Display, Georgia, serif
    fontSize: 40px
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: -0.013em
    fontFeature: '"lnum", "pnum"'
  display-sm:
    fontFamily: Bikeshed Field Notes Display, Georgia, serif
    fontSize: 33px
    fontWeight: 600
    lineHeight: 1.12
    letterSpacing: -0.011em
    fontFeature: '"lnum", "pnum"'
  headline-lg:
    fontFamily: Bikeshed Field Notes Display, Georgia, serif
    fontSize: 28px
    fontWeight: 600
    lineHeight: 1.18
    letterSpacing: -0.008em
    fontFeature: '"lnum", "pnum"'
  headline-md:
    fontFamily: Bikeshed Field Notes Display, Georgia, serif
    fontSize: 23px
    fontWeight: 600
    lineHeight: 1.22
    letterSpacing: -0.005em
    fontFeature: '"lnum", "pnum"'
  headline-sm:
    fontFamily: Bikeshed Field Notes Display, Georgia, serif
    fontSize: 19px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: 0em
    fontFeature: '"lnum", "pnum"'
  title-lg:
    fontFamily: Bikeshed Field Notes Display, Georgia, serif
    fontSize: 19px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0em
    fontFeature: '"lnum", "pnum"'
  title-md:
    fontFamily: Bikeshed Field Notes Text, Georgia, serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Field Notes Text, Georgia, serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Field Notes Text, Georgia, serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Field Notes Text, Georgia, serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Field Notes Text, Georgia, serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Field Notes Text, Georgia, serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.03em
  label-md:
    fontFamily: Bikeshed Field Notes Text, Georgia, serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.04em
  label-sm:
    fontFamily: Bikeshed Field Notes Text, Georgia, serif
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.06em
rounded:
  sm: 2px
  md: 4px
  lg: 8px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 32px
  xl: 48px
motion:
  state-change:
    duration: 120ms
    timingFunction: ease-out
  surface-enter:
    duration: 320ms
    timingFunction: cubic-bezier(0.2, 0.7, 0.3, 1)
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 14px
    height: 44px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 14px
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
  observation:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body-md}"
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
  caption:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.body-sm}"
  specimen-label:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.label-md}"
  icon:
    textColor: "{colors.neutral}"
  error-text:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
    typography: "{typography.body-md}"
---

## Overview

**Purpose.** For the people who read what a survey team writes in the field and back at the desk: a client reading a site survey, a volunteer reading a field guide, a manager reading a project diary week by week. The first second should feel like opening a field notebook that has been out in the weather: careful, handwritten in spirit, and dated.

**Temperament.** Density 2, tempo 1, motion 1. Room for notes and tables side by side, an even step from heading to text, and one settle into place as a section arrives.

**Stance.** Marked: moss green carries a few blocks, a specimen tag under each section's heading, the main action and the one figure that matters, while the pages stay graphite on buff, a cover is the notebook's graphite board and a social card its bark-brown back.

**Calling card.** A specimen tag, carried by `--pattern`, `--ornament` and `--logo`: a moss-green tag hanging on its twine from the top edge of every cover, title slide and post, swung at a slant in the corner; the same tag tied under each section's heading; and the mark is a tag with a fern pressed into it, on every letterhead, slide foot and invoice.

Field Notes is a naturalist's notebook. Headings are set in Bikeshed Field Notes Display, a renamed subset of Zilla Slab, a slab serif with the plain, square-shouldered look of a label stamped onto a specimen drawer. Text is set in Bikeshed Field Notes Text, a renamed subset of Literata, a warm book serif drawn for long reading on screens, with a true italic for Latin names and a bold for counts.

The furniture is the field's: a graphite cover like a waterproof notebook's board with a tag hanging in its corner, a tag tied under a section's heading, observations boxed in a shade darker than the paper, and tables of counts with their dates and places. The sample logo is a specimen tag hanging from its twine, a pressed fern frond cut out of it and its eyelet punched through; it has no letters, so it never contradicts the name a document carries.

## Colors

The paper is buff, the colour of a waterproof field notebook, and the ink is graphite, as if written in pencil and inked over at the desk. Moss is the one colour with a job.

- **Primary, moss `#556b2f`:** links, specimen tags, a figure in a summary, the main action.
- **On-primary, white:** text on moss.
- **Band, graphite board `#2c2f2a`, and on-band buff `#f1efe1`:** the ground of a cover, a title slide or a site summary's header, like a field notebook's cover, with a moss tag hanging in its top corner.
- **Secondary, pencil grey `#84867d`:** a second button with graphite type on it, the second series of a chart, the edge of an input at 3.2:1. Too light for text on the paper.
- **Tertiary, bark `#5e3218`:** the brown of oak bark, for a chart's third series and the odd note that is not an error.
- **Neutral `#7b7d74`:** list markers, chart axes and icons.
- **Surface `#f1efe1` and on-surface `#262823`:** buff paper and graphite ink.
- **Surface-variant `#e9e5d3` and on-surface-variant `#55574e`:** an observation box, a table header, a sidebar; captions, coordinates, dates and weather.
- **Outline `#cdc8b4`:** the hairlines of tables and boxes.
- **Error `#b0281f`:** errors on screen and a correction in a report, always with the word.

The dark scheme is the notebook by lamplight in a field tent: a deep green-black `#1b1d17`, ink `#e9e7da`, and moss lifted to a pale lichen `#cbd38c`, yellower than the day's moss, so links read without glare. The band does not turn pale: by night it is graphite `#282b25`, a step above the page, with buff type, so a cover is the same dark board it is by day. Print always uses the light scheme.

For charts, use moss, pencil grey and bark, then the neutral, each at least 3:1 on the paper. They sit at three lightnesses, bark darkest, moss between and grey lightest by day, and by night bark `#9c5833` lowest, grey between and lichen highest, so bars side by side stay apart in greyscale and without colour vision. A quantity is a ramp of moss from the outline colour to the primary.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 12.8:1 | 13.6:1 |
| on-surface-variant on surface | 6.3:1 | 7.9:1 |
| primary on surface (links) | 5.1:1 | 10.7:1 |
| on-primary on primary | 5.9:1 | 10.7:1 |
| on-band on band | 11.7:1 | 11.7:1 |
| on-secondary on secondary | 4.6:1 | 5.2:1 |
| error on surface | 5.7:1 | 7.9:1 |

## Typography

Scale ratio 1.2, from a body size of 16 px: 13, 16, 19, 23, 28, 33, 40 and 48 px. A notebook does not shout: each heading is one step above the last, and a page reads at an even pace.

- **Display, 48, 40 and 33 px:** a report's title, a site's name on a cover, a figure on a slide. Zilla Slab at 600, leading 1.08 to 1.12, tracked in a little.
- **Headline, 28, 23 and 19 px at 600:** a section, a site, a day's entry. A specimen tag hangs under a section's heading.
- **Title, 19 px in the display face, then 16 and 13 px in the text face at 700:** a plot's name, a box's heading, a table's caption.
- **Body, 19, 16 and 14 px at 400:** 16 px at 1.6 is the reading size, untracked; 19 px for a summary under a title; 14 px for notes, coordinates and sources. Latin names go in the italic.
- **Label, 14, 13 and 12 px at 600, tracked 0.03 to 0.06 em:** table headers, field names such as Date, Plot and Weather, and buttons.

The slab draws old-style figures unless told otherwise, so every display and headline role asks for lining figures of their own widths (`lnum`, `pnum`): a count of 41 never reads as a small capital and a letter. The text face's figures line up in tables (`tnum`). In print, body is 10.5 pt and the smallest label 8 pt.

## Layout

A 12-column grid, 1104 px wide with 24 px gutters. Prose keeps to about 66 characters (eight columns); an observation box or a photograph's caption may take the four beside it. A sheet for paper is US Letter with 0.75 in margins, set in one pair of size properties beside its `@page` rule.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 48 px. A heading has its tag sm below it and the text md below that; entries are separated by lg, sections by xl. On a phone at 320 px the columns stack, the observation box follows the paragraph it belongs to, and the display sizes step down one level.

## Elevation & Depth

By day a card is a page laid on the desk: a soft shadow from one light above, in graphite, and no border, since the shadow is its edge. By night there is no drop shadow: a card is lifted by lightness to the surface-variant, with a faint hairline of the night ink as its edge. Print drops every shadow; a card prints as a hairline box.

## Shapes

Corners are slightly worn: sm 2 px for tags and badges, md 4 px for buttons, inputs and observation boxes, lg 8 px for cards and slides. Rules are 1 px hairlines in the outline colour.

The **ornament** is the specimen tag, under a section's heading: a moss tag with clipped corners, a reinforced eyelet and two pencilled lines, hanging at a slant from a loop of twine, with a buff edge so it reads on the paper and on a dark page. The **pattern** is the same tag hanging on its twine from the top edge of a 1600 by 1200 tile, in its outer quarter, swung 24 degrees, its foot above 130 px, so on a cover anchored top right it hangs in the corner beside the logo and above the hero's card, never over the words.

## Motion & Micro-interaction

One settle. A section or slide arrives with `--motion-enter`: from 6 px below and transparent to its place in 320 ms, easing out, like a page laid flat. Nothing else moves, and nothing loops (`--motion-ambient` is `none`). State changes take 120 ms. A reader who asks for reduced motion sees no entrance, and print shows the page at rest.

## Voice & Content Strategy

Field Notes writes like a careful surveyor: what was seen, where, when and how sure. `VOICE.md` holds the detail:

- **Tone:** observant and modest; certainty is stated, never assumed.
- **Records:** date, place, time and weather before the observation: "April 14, plot 3, 6:10 a.m., dry, light wind".
- **Names:** the common name, then the Latin in italic the first time.
- **Numbers:** counts in digits, measurements with units, grid references as written on the map.
- **Doubt:** "probably", "heard, not seen" and "one, possibly two" are information, not weakness.

## Components

- **Buttons:** moss `button-primary` and pencil-grey `button-secondary` with graphite type, label-lg, md corners, 44 px high.
- **Link:** moss, underlined, in the body size.
- **Card:** the paper with a soft shadow by day and lifted by lightness by night, lg corners, for a site summary or a species card.
- **Observation:** surface-variant with md corners, for a boxed record beside the text: date, place, weather, count.
- **Specimen label:** label-md in moss, for a plot or a sample's number beside a heading.
- **Table:** headers in label-md on surface-variant, hairline rows, counts right-aligned in tabular figures.
- **Divider:** a hairline, or the specimen tag between major parts.
- **Caption:** body-sm in on-surface-variant under a photograph or a sketch, with the date.
- **Icon:** neutral, line-drawn, at text size.
- **Error text:** the error colour, with what is wrong and what to do.

## Do's and Don'ts

- Do give every record a date, a place and a time.
- Do set Latin names in the italic, never in quotation marks.
- Do let the tag appear in its three places and nowhere else: hanging in a cover's corner, tied under a section's heading, and as the mark.
- Do say how sure an observation is, in words.
- Do keep moss for links, tags, the main action and one figure a page.
- Don't hang the tag over running text or a table; it belongs in a cover's corner and under a section's heading.
- Don't round a figure, or invent a count, a species or a source.
- Don't use the pencil grey for text on the paper.
- Don't add a second ornament, a leaf border or a photograph texture.
- Don't animate anything but the one settle, and never loop.

## Decisions

- Buff paper `#f1efe1` and graphite `#262823`: the Purpose is a notebook that has been out in the field, and a waterproof notebook's buff with pencil-grey ink is what one looks like; both are tinted toward the moss hue so the page reads as one material.
- Moss `#556b2f` as the one accent (Stance, marked): a naturalist's olive moss, dark enough for links at 5.1:1 and quiet enough to sit in a few blocks without turning the page into a garden; it is held to tags, links, the main action and one figure, so it marks what matters without turning the page into a garden.
- Zilla Slab over Literata: the slab is the plain, square-shouldered lettering of a specimen label or a drawer's card, and the book serif is drawn for long reading on screen with the true italic Latin names need and a bold for counts (D-20, D-29).
- The display and headline roles ask for `lnum` and `pnum`, and the subset keeps both features, because the slab draws old-style figures by default and a lone count must read as a number (D-28).
- The scale ratio is 1.2 from a 16 px body (tempo 1): a field report reads at an even pace, a 48 px title still leaves room for a summary under it, and a 16 px Literata keeps an invoice's labels and dates on one line.
- The calling card is the specimen tag, in three places at once: hanging in the corner of every cover, title slide and post (`--pattern`), tied under each section's heading (`--ornament`), and as the mark on every letterhead and invoice (`--logo`). A tag tied to a specimen is the thing a reader remembers of a collector's work, and carried this way it reaches every document, not only the ones with section headings. A cover's title carries nothing under it.
- `--pattern` is one tag hanging on its twine from the top edge of a 1600 by 1200 tile, in the outer quarter, swung 24 degrees, drawn 1.3 times life size from its twine point and ending above 130 px: drawn whole and solid, in moss with a buff edge, so it reads at the half strength a deck's title slide gives a pattern, and kept above the hero's card and clear of a post's headline (D-51).
- `--gradient-brand` is graphite in its own range, a little lighter at the top like a notebook's board worn by handling, and dark in both schemes (D-15, D-17); `--gradient-accent` is bark brown `#4f2a13`, the notebook's back board, so a social card is a block of its own beside the graphite cover, with buff words in both schemes.
- `--shadow-1` to `--shadow-3` are soft graphite shadows from one light by day; by night they are a hairline ring and no drop, since a dark scheme lifts by lightness, and `--surface-raised` becomes the surface-variant (D-17, D-41).
- `--logo`, `--logo-dark` and `--logo-on-primary` give a tag with a fern frond cut out of it, hanging from its twine, in moss on paper, lichen by night and buff on the graphite band: the tag makes an invoice's letterhead this design's and nobody else's, and the fern inside keeps it from reading as a shop's price label. One colour, cut with a mask, so the paper shows through the frond and the eyelet.
- `--motion-enter` is one 320 ms settle from 6 px below (motion 1), and `--motion-ambient` is `none`: a notebook page is laid down once and stays.
- Rejected: an explorer's journal, sepia paper, a script face for headings and torn edges. Charming once, then a costume, and a script face fails a table of counts.
- Rejected: a botanical plate, white paper, engraved illustrations and a high-contrast display serif. Beautiful, but it is a museum's voice, not a field worker's.
