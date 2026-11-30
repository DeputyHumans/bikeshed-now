---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Silverpoint
description: Ivory, ink and silver, a tall engraved serif over a quiet sans, an engraved double rule under a name, a head and a total, and a silverpoint sketch of a ring in the corner of every cover. For the estimates, valuations and letters a fine jeweller sends clients who judge them before they read them.
colors:
  primary: "#3b3d43"
  on-primary: "#faf8f5"
  secondary: "#878990"
  on-secondary: "#1e1f23"
  tertiary: "#76612f"
  neutral: "#86888f"
  surface: "#faf8f5"
  on-surface: "#1e1f23"
  surface-variant: "#f0eee9"
  on-surface-variant: "#55575e"
  outline: "#a2a5aa"
  error: "#9e2b25"
  band: "#3b3d43"
  on-band: "#faf8f5"
  dark:
    primary: "#cbced3"
    on-primary: "#131416"
    secondary: "#83868d"
    on-secondary: "#131416"
    tertiary: "#bba578"
    neutral: "#80838a"
    surface: "#131416"
    on-surface: "#e9e8e4"
    surface-variant: "#1c1d20"
    on-surface-variant: "#aeb0b6"
    outline: "#5f6268"
    error: "#f0a19a"
    band: "#33353b"
    on-band: "#e9e8e4"
typography:
  display-lg:
    fontFamily: Bikeshed Silverpoint Display, serif
    fontSize: 61px
    fontWeight: 500
    lineHeight: 1.08
    letterSpacing: -0.015em
  display-md:
    fontFamily: Bikeshed Silverpoint Display, serif
    fontSize: 51px
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.01em
  display-sm:
    fontFamily: Bikeshed Silverpoint Display, serif
    fontSize: 42px
    fontWeight: 600
    lineHeight: 1.12
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Silverpoint Display, serif
    fontSize: 35px
    fontWeight: 500
    lineHeight: 1.15
    letterSpacing: -0.005em
  headline-md:
    fontFamily: Bikeshed Silverpoint Display, serif
    fontSize: 29.5px
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: 0em
  headline-sm:
    fontFamily: Bikeshed Silverpoint Display, serif
    fontSize: 24.5px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Silverpoint Text, sans-serif
    fontSize: 20.5px
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Silverpoint Text, sans-serif
    fontSize: 17px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0.01em
  title-sm:
    fontFamily: Bikeshed Silverpoint Text, sans-serif
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0.02em
  body-lg:
    fontFamily: Bikeshed Silverpoint Text, sans-serif
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Silverpoint Text, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Silverpoint Text, sans-serif
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Silverpoint Text, sans-serif
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: 0.1em
  label-md:
    fontFamily: Bikeshed Silverpoint Text, sans-serif
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: 0.12em
  label-sm:
    fontFamily: Bikeshed Silverpoint Text, sans-serif
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: 0.12em
  code-md:
    fontFamily: ui-monospace, monospace
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
rounded:
  sm: 0px
  md: 2px
  lg: 2px
  full: 999px
spacing:
  xs: 6px
  sm: 12px
  md: 20px
  lg: 36px
  xl: 64px
motion:
  state-change:
    duration: 160ms
    timingFunction: cubic-bezier(0.25, 0.1, 0.25, 1)
  surface-enter:
    duration: 400ms
    timingFunction: cubic-bezier(0.25, 0.1, 0.25, 1)
  surface-exit:
    duration: 240ms
    timingFunction: cubic-bezier(0.42, 0, 1, 1)
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.sm}"
    padding: 20px
    height: 46px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.sm}"
    padding: 20px
    height: 46px
  link:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.body-md}"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.lg}"
    padding: 36px
  callout:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 20px
  table-header:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.label-md}"
    padding: 12px
  divider:
    backgroundColor: "{colors.outline}"
    textColor: "{colors.on-surface}"
    typography: "{typography.label-sm}"
  caption:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.body-sm}"
  badge:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: 6px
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

**Purpose.** For a fine jeweller's clients, who judge a document before they read a word of it: an estimate for a commission, a valuation for the insurer, a letter about a fitting. The first second should feel like lifting a heavy engraved card, quiet and exact.

**Temperament.** Density 1, tempo 1, motion 1. A page holds little and leaves the rest empty on purpose; the eye moves slowly, through small steps of size and wide space; and the only motion is an unveil.

**Stance.** Quiet: colour lives only in type and rules. The one block, the graphite cover, is a grey, not a colour.

**Calling card.** The engraved double rule: a thick line over a thin one with a hair of ivory between them, under a title and a letterhead's name, carried by `--ornament`, and under a document's head and above its total, carried by `--rule-style: double`.

Silverpoint is the card a fine jeweller sends with an estimate: ivory stock, ink-black type, a double rule engraved under the name, and a great deal of empty space that is clearly on purpose. Its one indulgence is light: the cover is graphite satin, dark where its words sit and lit towards its right edge like a polished plate. The name comes from the old drawing method, a silver stylus on prepared paper that leaves a fine grey line nothing can thicken, and the corner of every cover, and of the first page, carries a jeweller's sketch of a ring drawn that way, grey lines heightened with white. Everything else is restraint.

Use it for what a fine jeweller, a watchmaker or a goldsmith sends a client: an estimate for a commission, a valuation, a receipt for a repair, a letter of engagement, an invitation to a private view of new pieces, a rate card. For everyday notes, Plain; for a CV, Classic.

Two faces with distinct jobs. Bikeshed Silverpoint Display, a renamed subset of Cormorant Garamond, is a high-contrast old-style serif drawn for large sizes, with a true italic and, in this subset, lining figures by default; it sets display and headlines. Bikeshed Silverpoint Text, a renamed subset of Jost, a geometric sans with a quiet, even colour, sets everything read, and small labels tracked wide.

The sample logo is a brilliant-cut stone in profile, its crown in silver and its pavilion in graphite, each facet a separate piece. It has no letters, so it never contradicts the name a document carries; a client replaces it with its own.

## Colors

Near-monochrome: ink, ivory, graphite and silver, with one old-gold note.

- **Primary, graphite `#3b3d43`:** links, the main action and the satin cover, the grey of a silverpoint line pressed hard. Dark: a light silver `#cbced3`.
- **On-primary, ivory `#faf8f5`:** text on graphite. Dark: the ink `#131416` on the light silver.
- **Band `#3b3d43` and on-band ivory:** the satin a cover, a title slide or a letterhead band is drawn on, and its words. Dark: a deeper graphite `#33353b` with ivory `#e9e8e4`, so a cover stays dark at night.
- **Secondary, silver `#878990`:** a second button, with ink words, and the third series of a chart. Dark: a pewter `#83868d`.
- **Tertiary, old gold `#76612f`:** a distinction such as "current", at most once a page, and the second series of a chart. Dark: `#bba578`.
- **Neutral `#86888f`:** list markers and chart axes.
- **Surface `#faf8f5` and on-surface `#1e1f23`:** ivory stock and a soft black ink, the ivory warm and the ink a little cool, as paper and metal are. Dark: `#131416` and `#e9e8e4`.
- **Surface-variant `#f0eee9` and on-surface-variant `#55575e`:** a quiet panel, the backdrop behind a sheet; dates, places, captions. Dark: `#1c1d20` and `#aeb0b6`.
- **Outline, silver `#a2a5aa`:** the hairline rules and a card's one edge. Dark: `#5f6268`.
- **Error `#9e2b25`:** errors on screen only, always with the word. Dark: `#f0a19a`.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 15.5:1 | 15.0:1 |
| on-surface-variant on surface | 6.8:1 | 8.5:1 |
| primary on surface (links) | 10.2:1 | 11.7:1 |
| primary on surface-variant | 9.4:1 | 10.7:1 |
| on-primary on primary | 10.2:1 | 11.7:1 |
| on-band on band | 10.2:1 | 10.0:1 |
| on-secondary on secondary | 4.7:1 | 5.1:1 |
| error on surface | 7.0:1 | 9.0:1 |

The satin runs from `#26272b` to `#5a5d63`, its light gathered between 70 and 90 % of the way across, to the right of where a cover's title sits, and ivory keeps at least 6.2:1 even on that band. By night it stays graphite, a step deeper, from `#26282d` to `#4d5057`, and ivory keeps at least 6.5:1: a cover is never the brightest thing in a dim room. The silver of the rules is a decoration, not a boundary: an input or a focus ring is drawn in the graphite, which keeps more than 3:1.

**Charts** take graphite, old gold and silver, in that order, then the muted ink. They sit a clear step of lightness apart (OKLCH 0.36, 0.50 and 0.63; by night 0.85, 0.73 and 0.62), so bars side by side differ in tone and not only in hue, and a greyscale copy keeps them apart; each keeps at least 3:1 on its ground. Label each series directly rather than in a key. Quantities use a ramp from the graphite.

## Typography

Scale ratio 1.2, a minor third, from a 17 px body: 14, 17, 20.5, 24.5, 29.5, 35, 42, 51 and 61 px. The steps are small so that space, not size, makes the hierarchy, and the scale still climbs to 61 px for a name on a letterhead.

- **Display, 61 px at 500, 51 px at 700 and 42 px at 600:** a name on a letterhead, an estimate's title, a single figure. Cormorant at large sizes, where its hairlines are at their best, leading 1.08 to 1.12 and tracked in by 0.01 to 0.015 em. The middle size carries a slide's figures and a statement, so it is set heaviest: a figure in it leads a slide whose heading is set lighter beside it.
- **Headline, 35, 29.5 and 24.5 px:** section headings, at 500 and, for the smallest, 600 so its hairlines hold. Mixed case, never tracked out.
- **Title, 20.5, 17 and 14 px in the text face at 500:** a stone or a service, an employer, a date line, a field name, and the amount due at the foot of an estimate, where Jost's lining figures keep every nought a nought.
- **Body, 20, 17 and 15 px at 400:** Jost at 17 px with a 1.6 line height for reading; 20 px for a letter's opening; 15 px for notes. Running text is never tracked.
- **Label, 13 and 12 px, tracked 0.1 to 0.12 em:** section labels, table headers, a contact line, typed in the case the words take. Tracked wide, the way engraved stationery sets small type.

Use the display italic for a quotation, the name of a piece or a single word of emphasis in a heading.

Figures are lining wherever they appear. Cormorant's own figures are old-style, and its nought is a small round o, so its subset makes the lining figures the default: an invoice number reads INV-2026-013 and a total $2,480.00, never with an o for a nought, with nothing asked of a template. The old-style figures stay in the font for a template that asks for them in running text. The serif carries no tabular figures, so a lone figure set in it is never spaced out to fit a column it is not in. Titles are set in Jost, whose figures are lining by nature and tabular with `tabular-nums`, for the amount due at the foot of an estimate and any column of carats, sizes or amounts. Three weights of each face at most: Cormorant at 500, 600 and 700 with its italic at 500, Jost at 400, 500 and, for bold, 600.

## Layout

Space is the luxury. Spacing runs xs 6 px, sm 12 px, md 20 px, lg 36 px, xl 64 px, wider than the other designs at every step. A letterhead takes xl beneath it; sections are separated by lg and a hairline; paragraphs by md.

The grid is twelve columns with 36 px (lg) gutters and margins of at least xl on a wide screen; text takes the first seven or eight columns and the rest stays empty. Keep the measure short, about 60 characters. Align to a strong left edge; centre only a title page or an invitation. On a phone at 320 px, margins fall to md and the display sizes step down two levels; the space between sections stays generous. On paper a letter or an estimate is a Letter sheet with margins of at least 0.75 in, and the engraved pair prints under its head and above its total.

## Elevation & Depth

Flat. Nothing casts a shade and nothing is framed (`--shadow-1` to `--shadow-3` are none). A sheet on its backdrop is told apart by tone, a card by its one silver hairline, and a raised panel in the dark scheme is lifted by lightness, on the surface-variant.

There is no glow. Print keeps the rules and the corner sketch as drawn.

## Shapes

Crisp. Corners are 0 to 2 px; only a badge and an avatar are round. Rules are 1.5 px (`--rule-weight`) in `--rule-style: double`. A rule between rows is too fine to be doubled, so it draws as one silver hairline, and forty stones read as a schedule rather than a ledger. Where a document doubles its rule, under a table's head, above a total, under a letterhead, it comes out as the engraved pair, two lines of one pixel with one pixel of ground between them, drawn in ink.

The **ornament** is the same pair drawn as an image, so it holds at any size and by night: a thick line of 1.5 px over a thin one of 0.75 px, about 3 px apart, in the ink by day and in light silver `#cbced3` by night, under a title on a quiet first page and under a section divider's heading. Two equal hairlines merge into one grey line at a slide's scale; thick over thin stays two. Nothing breaks it and nothing sits on it; it is a rule, not a decoration. The **pattern** is a jeweller's sketch of a solitaire ring drawn in silverpoint: the band in perspective, the stone in its prongs, a little hatching on the band's shaded side, in grey lines with white heightening, as silverpoint is drawn on toned paper. It sits in the top right corner of a 1600 × 1000 tile, about 180 by 80 px, above where a page's first card begins, so the quiet first page and every cover's corner carry the design's own drawing; the grey reads on ivory and the white on the graphite satin.

## Motion & Micro-interaction

Slow and brief. Content is unveiled with `--motion-enter`: from 8 px below and transparent, into place over 600 ms on a soft ease. Then nothing moves (`--motion-ambient: none`): the corner sketch is a drawing, and a drawing stays where it was put.

Interface feedback uses the tokens: 160 ms for a state change, 400 ms for something opening, 240 ms for something closing. On paper nothing moves, and a reader who asks for reduced motion sees the page at rest from the start.

## Voice & Content Strategy

Silverpoint writes as a discreet professional writes: few words, each chosen. `VOICE.md` has the detail:

- **Tone:** assured, courteous and spare. Understatement over superlatives.
- **Claims:** a fact stated once, without adjectives: "Platinum band, size 6.5, set with your three stones."
- **Letters:** a reason in the first line, a next step in the last, signed with the full name.
- **Capitals:** only through tracked labels; headings in mixed case.
- **Dates:** April 8, or Wednesday, April 8 for an appointment.

## Components

- **Buttons:** graphite `button-primary` with ivory words and silver `button-secondary` with ink words, label-lg tracked wide, square, 46 px. Rare in a document.
- **Link:** graphite, underlined, the underline offset well below the text.
- **Card:** ivory with one silver hairline round it, 2 px corners, generous 36 px padding, no shadow and no frame.
- **Callout:** surface-variant, for an aside such as a fitting date or a note on the fee.
- **Table:** `table-header` in tracked label-md over the ink double rule, rows divided by one silver hairline, the ink pair again above the total, figures tabular.
- **Divider:** a silver hairline, or the engraved pair between major parts.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** label-sm in graphite, tracked, outlined, for a status such as Ready to collect.
- **Status done:** label-md in old gold, beside the word.
- **Icon:** neutral, hairline-drawn, used almost never.
- **Error text:** error colour, on screen only.
- **Code:** the reader's monospace on surface-variant.

## Do's and Don'ts

- Do leave space empty: it is what makes this design feel considered.
- Do keep the display face at 20 px and above, where its hairlines hold.
- Do keep the engraved pair for the places a reader looks first: under a name, under a head, above a total.
- Do let the satin appear once: a cover, a letterhead band or a title slide.
- Do write less: one strong line instead of three good ones.
- Don't set body text in the display face, or display text in the sans.
- Don't use colour for emphasis; the old gold is a note, not a voice.
- Don't add icons, shadows, frames round cards or a second drawing.
- Don't track mixed-case text; only labels are spaced out.
- Don't use superlatives: "world-class", "best-in-class", "unparalleled".

## Decisions

- Ground: ivory `#faf8f5` with a cool soft-black ink, both barely tinted, because the Purpose is a heavy card stock and pure white reads as an office printer.
- Type pair: Cormorant Garamond over Jost, because a high-contrast serif drawn for large sizes carries a name like engraving, and a geometric sans with an even colour stays out of its way in the small text.
- Accent: graphite, the grey of a silverpoint line, as the one accent with jobs (links, the main action, the cover), because the stance is quiet and a colour would break the near-monochrome the Temperament asks for.
- Calling card: the engraved double rule, because two fine lines under a name are what a client remembers of a jeweller's engraved stationery. It reaches the first page and every section divider through `--ornament`, and an estimate's head and total through `--rule-style: double`, so the same pair is in every place a reader looks first.
- `--rule-weight: 1.5px` and `--rule-style: double`: a row's rule is too fine to double and draws as one hairline, while the rules a document draws at twice the weight, under its head and above its total, come out as the engraved pair. Forty stones then read as a schedule, not a ledger.
- `--ornament`: the engraved pair as an image, thick over thin in the ink, with a light silver twin by night, so it stays two lines at a slide's scale and on a dark page, and the rule under a title is the same pair as the rule under an estimate's head. Nothing breaks it, because the card is the rule itself.
- `--shadow-1` to `--shadow-3`: none. Nothing on engraved stationery casts a shade, and a card keeps the one hairline every card has; the pair is kept for the rules a reader looks at, not spent on boxes.
- `--gradient-brand`: graphite satin in one hue's own range, the look of polished metal with one lit band, set between 70 and 90 % so a cover's title and words sit on the dark graphite and the light falls beside them. By night the same graphite a step deeper, lit more softly, so a dark cover stays dark and its ivory words keep 6.5:1; a jeweller's client reading an estimate in the evening should not meet a pale slab.
- `--gradient-accent`: graphite from dark to light, for a post or a second cover, so it is a sibling of the satin, and deeper by night like it.
- Secondary and the chart colours: silver for the second button and a chart's third series, with old gold second, so graphite, gold and silver sit a clear step of lightness apart and bars side by side can be told apart in greyscale on a printed valuation.
- Figures: lining by default in the serif's subset, because Cormorant's old-style nought reads as an o in an estimate's number and its total, the lines a client checks; the old-style figures stay for running text that asks for them. No tabular figures in the serif, so a lone total is never spaced out; titles in Jost, whose figures are lining and tabular, for the amount due at the foot of an estimate.
- `display-md` at 700: a slide's figures and a statement are set in it, and at the serif's lighter weights a figure did not lead a slide whose heading sits beside it.
- `--gradient-surface`: the surface-variant, flat, so a sheet sits on a slightly deeper ivory; by night the ground itself, so a sheet or a slide is lifted by lightness.
- `--surface-raised`: the surface, and the surface-variant in the dark scheme, so night panels lift by lightness.
- `--glow: none`: a halo is light from nowhere; the only light here is the satin's band.
- `--display-case: none`: Cormorant's lower case is where its beauty is.
- `--pattern`: a ring sketched in silverpoint, because the drawing method the design is named for is the one thing no other quiet design can draw, and a quiet first page shows only its paper, its rule and its corner; grey lines with white heightening, so it reads on ivory and on the satin.
- `--logo`, `--logo-on-primary` and `--logo-dark`: a cut stone in profile, the thing a jeweller sets, drawn in solid facets with nothing finer than a pixel at 16 px and no ring round it, in graphite on ivory, in one colour (ivory, on the satin by day and by night, since the satin is dark in both) and in light silver on the dark ground.
- `--motion-enter`: an unveil in 600 ms, under the 700 ms a page may take, because motion 1 allows an arrival.
- `--motion-ambient: none`: the corner holds a drawing, and a drawing that slid across a cover would look misplaced; the unveil is the only motion.
- Scale ratio 1.2 from a 17 px body, because tempo 1 asks for small steps, and space does the work a larger ratio would.
- Waives D-14: the graphite satin cover is more than a tenth of a first screen, because a cover is where this design spends its one block; it is a near-neutral grey, and away from covers graphite is only links and the main action.
- Rejected: gold on black, a wide classical serif centred like an invitation, because a dark ground prints as toner on an estimate and centring breaks on an estimate's second page.
- Rejected: a white gallery page with a single geometric sans and a loose, asymmetric layout, because a sans alone loses the engraved hand that a jeweller's valuation is judged by.
