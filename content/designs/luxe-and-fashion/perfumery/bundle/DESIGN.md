---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Perfumery
description: Blush and smoke. A cover cut in facets of one pink range like a flacon's glass, a frosted-glass label floating on it, a delicate high-contrast serif for titles and a calm sans for the notes. For a perfume house's release cards for a new scent, fragrance sheets, stockist orders and newsletters.
colors:
  primary: "#914c6c"
  on-primary: "#fdf6f7"
  secondary: "#423141"
  on-secondary: "#fdf6f7"
  tertiary: "#b38256"
  neutral: "#908188"
  surface: "#fdf6f7"
  on-surface: "#251c20"
  surface-variant: "#f6ebee"
  on-surface-variant: "#665159"
  outline: "#e0cfd3"
  error: "#9d3013"
  band: "#e3adb8"
  on-band: "#251c20"
  dark:
    primary: "#e4aac4"
    on-primary: "#1a1217"
    secondary: "#bba6b9"
    on-secondary: "#1a1217"
    tertiary: "#dab28b"
    neutral: "#7e7076"
    surface: "#1a1217"
    on-surface: "#f1e6e9"
    surface-variant: "#261c21"
    on-surface-variant: "#c2aeb5"
    outline: "#4a3a42"
    error: "#ee9781"
    band: "#412331"
    on-band: "#f1e6e9"
typography:
  display-lg:
    fontFamily: Bikeshed Perfumery Display, Georgia, serif
    fontSize: 61px
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: -0.015em
  display-md:
    fontFamily: Bikeshed Perfumery Display, Georgia, serif
    fontSize: 51px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.012em
  display-sm:
    fontFamily: Bikeshed Perfumery Display, Georgia, serif
    fontSize: 42.5px
    fontWeight: 400
    lineHeight: 1.12
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Perfumery Display, Georgia, serif
    fontSize: 35px
    fontWeight: 400
    lineHeight: 1.18
    letterSpacing: -0.008em
  headline-md:
    fontFamily: Bikeshed Perfumery Display, Georgia, serif
    fontSize: 29.5px
    fontWeight: 400
    lineHeight: 1.22
    letterSpacing: -0.004em
  headline-sm:
    fontFamily: Bikeshed Perfumery Display, Georgia, serif
    fontSize: 24.5px
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Perfumery Display, Georgia, serif
    fontSize: 20.5px
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: 0.01em
  title-md:
    fontFamily: Bikeshed Perfumery Text, Verdana, sans-serif
    fontSize: 17px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Perfumery Text, Verdana, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Perfumery Text, Verdana, sans-serif
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Perfumery Text, Verdana, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Perfumery Text, Verdana, sans-serif
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Perfumery Text, Verdana, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.04em
  label-md:
    fontFamily: Bikeshed Perfumery Text, Verdana, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.06em
  label-sm:
    fontFamily: Bikeshed Perfumery Text, Verdana, sans-serif
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.08em
rounded:
  sm: 6px
  md: 12px
  lg: 22px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 20px
  lg: 40px
  xl: 64px
motion:
  state-change:
    duration: 160ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 360ms
    timingFunction: cubic-bezier(0.2, 0.7, 0.2, 1)
  surface-exit:
    duration: 220ms
    timingFunction: cubic-bezier(0.4, 0, 1, 1)
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.full}"
    padding: 20px
    height: 44px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.full}"
    padding: 20px
    height: 44px
  link:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.body-md}"
  label:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.lg}"
    padding: 24px
  callout:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 20px
  table-header:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.label-md}"
    padding: 8px
  divider:
    backgroundColor: "{colors.outline}"
    height: 1px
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
    textColor: "{colors.secondary}"
    typography: "{typography.label-md}"
  icon:
    textColor: "{colors.neutral}"
  error-text:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
    typography: "{typography.body-md}"
---

## Overview

**Purpose.** For the customers and stockists of a small perfume house reading a new scent's release card, a fragrance sheet, a wholesale order or the newsletter, on a phone or printed and kept by the till. The first second should feel like lifting the cap off a scent: soft, rosy and a little smoky.

**Temperament.** Density 1, tempo 1, motion 2. A page holds one scent or one order; the eye drifts from a delicate title to its notes; and a label clears into focus as it arrives, the way a mist settles.

**Stance.** Marked: colour sits in a few blocks. Covers are blush by day and smoke by night, cut in facets of one pink range; inside, the page is blush-white with smoky rose for links and the main action, and every sheet and slide lies on faint facets of frosted glass.

**Calling card.** Frosted glass, carried by `--backdrop` and `--surface-raised`: on a cover, a pale label with a lit top edge blurred over the cover's facets and the cloud of mist behind it, like the frosted label on a flacon, holding the scent's name, its figure and a line of notes; inside a document, every sheet and slide is the same frosted glass laid over faint facets (`--gradient-surface`).

Perfumery is the counter of a small perfume house in the evening. The cover is blush glass cut in facets, the way light falls through a flacon on the counter; a soft mist hangs at its right, as an atomiser leaves it; and on top sits a label of frosted glass, the one thing the eye reads first. By night the blush turns to smoke, and the label is smoked glass. Inside a document the page is quiet: blush-white paper, smoky ink, a rose the colour of a dried petal for links, and every sheet laid on faint facets, frosted.

Two faces. Bikeshed Perfumery Display, a renamed subset of Bellefair, is a delicate, high-contrast serif with long hairlines, for a scent's name and a page's title. Bikeshed Perfumery Text, a renamed subset of Rethink Sans, a calm, open sans with a true italic and lining figures of one width, sets the notes, the prices and the small print; its hyphen stays a hyphen between figures, so a telephone number and an order number read as written.

The sample logo is a faceted flacon with an atomiser, its spray head, tube and bulb, and a glint cut out of the glass. It has no letters, so it never contradicts the name a house prints; a house replaces it with its own.

## Colors

One pink range, from blush to smoke, with an amber for a chart's third series.

- **Primary, smoky rose `#914c6c`:** links, the main action, a scent's figure, the mark. Dark: blush `#e4aac4`.
- **On-primary, blush white `#fdf6f7`:** words on a rose button. Dark: the smoke `#1a1217`.
- **Secondary, smoke `#423141`:** a second action, a status such as In stock, a chart's first series. Dark: `#bba6b9`.
- **Tertiary, amber `#b38256`:** a chart's third series and the amber note in a fragrance wheel; never text. Dark: `#dab28b`.
- **Neutral `#908188`:** list markers, chart axes and icons.
- **Surface `#fdf6f7` and on-surface `#251c20`:** blush-white paper and a smoky ink, both tinted toward the rose. Dark: smoke `#1a1217` and a blush white `#f1e6e9`.
- **Surface-variant `#f6ebee` and on-surface-variant `#665159`:** a callout, a table header; notes, sizes and dates. Dark: `#261c21` and `#c2aeb5`.
- **Outline `#e0cfd3`:** hairlines. Dark: `#4a3a42`.
- **Error `#9d3013`:** a burnt red kept apart from the rose, always with the word. Dark: `#ee9781`.
- **Band `#e3adb8` and on-band `#251c20`:** the blush cover with smoky words. By night the cover is smoke, `#412331`, with blush-white words: it darkens with the room and never turns pale.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 15.6:1 | 15.1:1 |
| on-surface-variant on surface | 6.8:1 | 8.8:1 |
| primary on surface (links) | 5.7:1 | 9.5:1 |
| primary on surface-variant | 5.2:1 | 8.5:1 |
| on-primary on primary | 5.7:1 | 9.5:1 |
| on-secondary on secondary | 11.3:1 | 8.1:1 |
| on-band on band | 8.6:1 | 11.4:1 |
| error on surface | 6.9:1 | 8.2:1 |

The cover is one soft face across its left three quarters and more, where its words are, `#dca2ae` easing to `#e4b2bb`; then facets at its right, behind and beside the label and the mist, with two thin bevels of `#efcbd1`, and the smoky words keep at least 7.7:1 on the deepest; by night they run from `#31202a` to `#4a2c3d`, with bevels of `#553646`, and the blush-white words keep at least 8.5:1 on a bevel. The frosted label lets 36 per cent of the cover through, so its words keep 4.5:1 or more over the deepest facet, the rose figure among them.

**Charts** take smoke, rose and amber, in that order, stepped in lightness (0.34, 0.51 and 0.65 in OKLCH) so they stay apart as bars side by side for a colour-blind reader and in greyscale, each at 3:1 or more on the page; then the neutral and a dashed rose. Quantities use a ramp from the outline to the rose.

## Typography

Scale ratio 1.2, a minor third, from a 17 px body: 14, 17, 20.5, 24.5, 29.5, 35, 42.5, 51 and 61 px. Tempo 1 wants small steps; Bellefair's hairlines give the titles their contrast without a jump in size.

- **Display, 61, 51 and 42.5 px at 400:** a scent's name on a cover, a release card's title, an order's total. Bellefair at leading 1.08 to 1.12, tracked in by 0.01 to 0.015 em. Its figures are lining and proportional, so a total never shows a gap after a 1.
- **Headline, 35, 29.5 and 24.5 px at 400:** a section of a note ("Top notes", "How it wears"), in sentence case.
- **Title, 20.5 px in Bellefair, then 17 and 14 px in Rethink Sans at 600:** a scent's name in a list, a size, a table's caption.
- **Body, 20, 17 and 15 px at 400:** Rethink Sans at 17 px with a 1.6 leading; 20 px for a release card's opening; 15 px for ingredients and terms.
- **Label, 14, 13 and 12 px at 600, tracked 0.04 to 0.08 em:** buttons, table headers, a size such as 50 ml.

The text face's italic names a note ("*green fig*, *bergamot*"). The text face's figures are lining and of one width from the start, so tables of sizes and prices line up and "(555) 010-0142" or "INV-2026-013" keep a plain hyphen. In print, body is 11 pt and the smallest label 7.75 pt.

## Layout

A 12-column grid, 1080 px wide with 24 px gutters; running text takes seven columns, about 64 characters a line. A fragrance sheet sets its notes in three short columns (top, heart, base) beside the scent's name on a wide screen, and stacked on a phone.

Spacing: xs 4 px, sm 8 px, md 20 px, lg 40 px, xl 64 px. A cover gives its label lg of room on every side; sections are lg apart; a note and its description sm. On a phone at 320 px the margins fall to md and the display sizes step down one level. A sheet for paper is US Letter with 0.75 in margins, set in one pair of size properties beside its `@page` rule.

## Elevation & Depth

Glass and a soft fall. The frosted label is `--surface-raised`, the surface at 64 per cent, blurred behind by `--backdrop` (16 px, a little more saturation), so the mist behind it shows as soft light; light catches its top edge in a white line, its sides are a white hairline rim at 55 per cent, the rim of a glass label, and below it falls a soft shadow in the smoke colour, low in chroma. A sheet or a slide is the same glass over faint facets of blush (`--gradient-surface`). At most two frosted panels a screen, and never behind running text that is not on the panel itself. By night the label is smoked glass, the surface-variant at 66 per cent with a faint blush rim and top edge, and it lifts by lightness. Print drops the blur, the ring and the fall; the label prints as its own colour.

## Shapes

Soft, like a bottle's shoulder: sm 6 px for badges and code, md 12 px for callouts and inputs, lg 22 px for labels, cards and slides; buttons and badges are fully round, like a stopper. Rules are 1 px hairlines in the outline.

The **pattern** is an atomiser's mist: on a 1400 by 1400 px tile, a cloud of soft white droplets, 12 to 34 px across and each fading at its edge, kept to the tile's outer quarter and densest at its upper right, where a cover's label sits once the tile is anchored there; droplets that cross an edge are drawn again on the other side, so it tiles without a seam. White on the blush-white page it is all but invisible; on the cover it is a soft spray beside the label, and through the label it blurs into light. By night it has its own file, in blush white at about half the opacity. There is no ornament: the label is the decoration.

## Motion & Micro-interaction

Motion 2: a label clears into focus. A card, a label or a slide arrives with `--motion-enter`: from transparent, blurred 6 px and a hair small, to its place in 560 ms on an ease that settles slowly, like a mist. Nothing moves after that, and nothing loops (`--motion-ambient` is `none`). State changes take 160 ms, a surface opening 360 ms and closing 220 ms. Print and reduced motion show every page at rest.

## Voice & Content Strategy

Perfumery writes as a perfumer talks at the counter: sensory, precise about ingredients and quantities, and never breathless. `VOICE.md` has the detail.

- **Tone:** warm, evocative and exact. A scent is described by its notes and how it wears, not by what it will do for you.
- **Notes:** top, heart and base, each a short list of real ingredients.
- **Sizes and prices:** 50 ml; $58.00 a bottle; twelve to a case.
- **Dates:** ships from March 2.
- **Headings:** sentence case, short; a scent's name as the house writes it.

## Components

- **Buttons:** rose `button-primary` and smoke `button-secondary`, label-lg, fully round, 44 px high. One a page.
- **Link:** smoky rose in the body size, underlined; blush by night.
- **Label:** the frosted panel: `--surface-raised` with `--backdrop`, lg corners, the white rim of `--shadow-2`, 24 px padding. On a cover, never in running text.
- **Callout:** the surface-variant with md corners, for a note on how a scent wears or on storage.
- **Table:** `table-header` in label-md on the surface-variant, hairline rows, sizes and prices right-aligned in tabular figures.
- **Divider:** the outline hairline.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** label-sm in rose on the surface-variant, fully round, for a size or Limited batch.
- **Status done:** label-md in smoke beside the word, for In stock or Shipped.
- **Icon:** neutral, line-drawn, at text size.
- **Error text:** burnt red with what went wrong and what to do.

## Do's and Don'ts

- Do keep the frosted label on covers: a scent's name, one figure and a line of notes.
- Do keep the facets in one pink range, blush by day and smoke by night.
- Do name real notes and real quantities: 50 ml, twelve to a case.
- Do keep the display face at 19 px and above, where its hairlines hold.
- Do check a cover by night: the label is smoked glass, not a pale card.
- Don't put more than two frosted panels on a screen, or one behind a paragraph.
- Don't add a second hue to the facets, or a glow.
- Don't describe what a scent will make someone feel; describe how it smells and wears.
- Don't use the amber for words.
- Don't say "seductive", "intoxicating" or "elevate".

## Decisions

- Ground: blush-white `#fdf6f7` with a smoky ink `#251c20`, both tinted toward the rose (D-13), because the Purpose is a perfume house's counter and its papers: white with a breath of pink reads as tissue paper in a box, and pure white as a pharmacy.
- Type pair: Bellefair over Rethink Sans. Bellefair's long hairlines and small, delicate serifs are a scent's name engraved on a label, and Rethink Sans stays calm and open for notes and prices at 15 px, with a true italic for a note's name, figures of one width for an order, and a hyphen that never turns into a dash between figures (D-20, D-28).
- Accent: smoky rose `#914c6c`, the blush deepened until it reads as a link (5.7:1), because the Stance is marked and the blush itself is too pale to carry words.
- Calling card: frosted glass, carried by `--backdrop` and `--surface-raised`, because a frosted label on a flacon is the thing a customer remembers; the two properties put that label on every cover and card, and `--surface-raised` makes every sheet and slide the same glass, the invoice's and the deck's among them. It is frosted glass on purpose (D-40): on a cover a short label, and inside a document a sheet whose own words are on it, over facets too faint to cost contrast.
- Waives D-40: every sheet and slide is the same frosted glass, 64 per cent of the page over faint facets, so glass sits behind the sheet's own words. The facets behind are within 2 per cent of the page's lightness, so the words keep their contrast measured through the sheet over the deepest facet: the ink 14.7:1, the muted ink 6.5:1 and the rose links 5.4:1, and by night 13.7:1, 8.0:1 and 8.6:1. The blur itself (`--backdrop`) is kept to a cover's label and a card, two a screen at most.
- `--surface-raised`: the surface at 64 per cent, so 36 per cent of the cover shows through, enough for the frost to show the mist, and every word on the label keeps 4.5:1 over the deepest facet; by night the surface-variant at 66 per cent.
- `--backdrop`: a 16 px blur and a little saturation, the frost of etched glass, never under running text.
- `--gradient-brand`: one soft face of glass across the left 79 per cent, where a cover's words sit, then facets of cut glass with two thin bright bevels at about 80 and 92 per cent, leaning so they rise away from the words, behind and beside the label and the mist, as light falls through a faceted flacon: one pink range, the look of a real material (D-15), and never a bevel through a word. By night the same in smoke, `#31202a` to `#4a2c3d`, so a dark cover stays dark (D-17).
- `--gradient-accent`: a deeper blush for a social post or a second cover, still dark enough to carry the smoky words, its one facet edge high in the top third, above a post's title.
- `--gradient-surface`: the same facets, faint (`#f2e3e7` to `#f8eef0`), behind every sheet and slide, so the inside of a document is glass too; through a sheet they fall to under one per cent of contrast, so words never sit on a visible edge.
- `--pattern`: an atomiser's mist, fewer and larger droplets that fade at their edges, kept to the tile's outer quarter and densest behind a cover's label, all but invisible on the page and blurred into light through the label, never under a cover's words (D-51); its own file by night.
- `--shadow-1` to `--shadow-3`: one light from above, in the smoke colour at low chroma, never coloured (D-16, D-41); `--shadow-2` adds the glass's lit top edge and white rim, which are the label's edge (D-35). By night a blush rim and a fall in black.
- `--ornament: none` and `--glow: none`: the label is the one decoration.
- `--logo`, `--logo-on-primary` and `--logo-dark`: the flacon and its atomiser in smoky rose on the page, in smoke on the blush cover, in blush white on the smoke cover by night, and in blush on a dark ground.
- `--motion-enter`: a label clearing into focus in 560 ms, opacity, a 6 px blur and a hair of scale, within the 700 ms a page may take (motion 2); `--motion-ambient: none`.
- Scale ratio 1.2 from a 17 px body, because tempo 1 asks for small steps, Rethink Sans reads best at 17 px, and Bellefair's contrast does the rest.
- Rejected: black and gold with a geometric sans, the department-store counter, because it is loud and prints as toner on an order, and the catalogue already holds a gold on black.
- Rejected: a pastel page with a rounded sans and a botanical watercolour pattern, because it says skincare, not scent, and a watercolour behind words is a pattern under text.
