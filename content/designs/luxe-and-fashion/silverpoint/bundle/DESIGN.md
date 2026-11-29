---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Silverpoint
description: Ivory, ink and silver, a tall engraved serif over a quiet sans, a double silver hairline round every panel, and a sheen that crosses the cover once. For jewellers' estimates, private letters and CVs that are judged before they are read.
colors:
  primary: "#3b3d43"
  on-primary: "#faf8f5"
  secondary: "#1e1f23"
  on-secondary: "#faf8f5"
  tertiary: "#76612f"
  neutral: "#86888f"
  surface: "#faf8f5"
  on-surface: "#1e1f23"
  surface-variant: "#f0eee9"
  on-surface-variant: "#55575e"
  outline: "#a2a5aa"
  error: "#9e2b25"
  dark:
    primary: "#c1c4c9"
    on-primary: "#131416"
    secondary: "#e9e8e4"
    on-secondary: "#131416"
    tertiary: "#d4bd8f"
    neutral: "#80838a"
    surface: "#131416"
    on-surface: "#e9e8e4"
    surface-variant: "#1c1d20"
    on-surface-variant: "#aeb0b6"
    outline: "#5f6268"
    error: "#f0a19a"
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
    fontWeight: 500
    lineHeight: 1.1
    letterSpacing: -0.01em
  display-sm:
    fontFamily: Bikeshed Silverpoint Display, serif
    fontSize: 42px
    fontWeight: 500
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
    fontFamily: Bikeshed Silverpoint Display, serif
    fontSize: 20.5px
    fontWeight: 600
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

**Purpose.** For documents a client judges before reading a word: a jeweller's estimates, private letters, an executive's CV. The first second should feel like lifting a heavy engraved card, quiet and exact.

**Temperament.** Density 1, tempo 1, motion 1. A page holds little and leaves the rest empty on purpose; the eye moves slowly, through small steps of size and wide space; and the only motion is an unveil and one pass of light across the cover.

**Stance.** Quiet: colour lives only in type and rules. The one block, the graphite cover, is a grey, not a colour.

**Calling card.** A silver hairline frame: two silver hairlines with a hair of ivory between them round every card, panel and sheet, carried by `--rule-weight` at 3 px with `--rule-style: double`.

Silverpoint is the card a fine jeweller sends with an estimate: ivory stock, ink-black type, a frame of two silver lines engraved round the edge, and a great deal of empty space that is clearly on purpose. Its one indulgence is light: the cover is graphite satin, lit across the middle like a polished plate, and when it opens a sheen crosses it once and is still. Everything else is restraint. The name comes from the old drawing method, a silver stylus on prepared paper that leaves a fine grey line nothing can thicken.

Use it for documents where the reader judges quality before content: a jeweller's estimate or valuation, a private client's report, a letter of engagement, an executive CV and its cover letter, an invitation, a rate card. For everyday notes, Plain; for a printed CV that should stay sober and familiar, Classic.

Two faces with distinct jobs. Bikeshed Silverpoint Display, a renamed subset of Cormorant Garamond, is a high-contrast old-style serif drawn for large sizes, with a true italic; it sets display, headlines and the largest titles. Bikeshed Silverpoint Text, a renamed subset of Jost, a geometric sans with a quiet, even colour, sets everything read, and small labels tracked wide.

The sample logo is a point inside a ring: a hairline circle round a graphite lozenge, the mark a silver stylus leaves. It has no letters, so it never contradicts the name a document carries; a client replaces it with its own.

## Colors

Near-monochrome: ink, ivory, graphite and silver, with one old-gold note.

- **Primary, graphite `#3b3d43`:** links, the main action and the satin cover, the grey of a silverpoint line pressed hard. Dark: a light silver `#c1c4c9`.
- **On-primary, ivory `#faf8f5`:** text on graphite and on the satin. Dark: the ink `#131416`, on a silver satin.
- **Secondary, ink `#1e1f23`:** a second button and the darkest end of the satin. Dark: ivory `#e9e8e4`.
- **Tertiary, old gold `#76612f`:** a distinction such as "current", at most once a page. Dark: `#d4bd8f`.
- **Neutral `#86888f`:** list markers and chart axes.
- **Surface `#faf8f5` and on-surface `#1e1f23`:** ivory stock and a soft black ink, the ivory warm and the ink a little cool, as paper and metal are. Dark: `#131416` and `#e9e8e4`.
- **Surface-variant `#f0eee9` and on-surface-variant `#55575e`:** a quiet panel, the backdrop behind a sheet; dates, places, captions. Dark: `#1c1d20` and `#aeb0b6`.
- **Outline, silver `#a2a5aa`:** the frame and the hairline rules. Dark: `#5f6268`.
- **Error `#9e2b25`:** errors on screen only, always with the word. Dark: `#f0a19a`.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 15.5:1 | 15.0:1 |
| on-surface-variant on surface | 6.8:1 | 8.5:1 |
| primary on surface (links) | 10.2:1 | 10.5:1 |
| primary on surface-variant | 9.4:1 | 9.6:1 |
| on-primary on primary | 10.2:1 | 10.5:1 |
| on-secondary on secondary | 15.5:1 | 15.0:1 |
| error on surface | 7.0:1 | 9.0:1 |

The satin runs from `#26272b` to `#5a5d63`, and ivory keeps at least 6.2:1 on its lit band; the dark scheme's silver satin runs from `#a2a5aa` to `#e2e4e9`, and the ink keeps at least 7.5:1. The silver of the frame is a decoration, not a boundary: an input or a focus ring is drawn in the graphite, which keeps more than 3:1.

**Charts** take ink, graphite, old gold and the neutral, each at least 3:1 on ivory. Near-monochrome charts depend on their labels, so label each series directly rather than in a key; the steps of lightness keep a greyscale copy readable. Quantities use a ramp from the graphite.

## Typography

Scale ratio 1.2, a minor third, from a 17 px body: 14, 17, 20.5, 24.5, 29.5, 35, 42, 51 and 61 px. The steps are small so that space, not size, makes the hierarchy, and the scale still climbs to 61 px for a name on a letterhead.

- **Display, 61, 51 and 42 px at 500:** a name on a CV or letterhead, an estimate's title, a single figure. Cormorant at large sizes, where its hairlines are at their best, leading 1.08 to 1.12 and tracked in by 0.01 to 0.015 em.
- **Headline, 35, 29.5 and 24.5 px:** section headings, at 500 and, for the smallest, 600 so its hairlines hold. Mixed case, never tracked out.
- **Title, 20.5 px in the display face at 600; then 17 and 14 px in the text face at 500:** a stone or a service in the serif; an employer, a date line or a field name in the sans.
- **Body, 20, 17 and 15 px at 400:** Jost at 17 px with a 1.6 line height for reading; 20 px for a letter's opening; 15 px for notes. Running text is never tracked.
- **Label, 13 and 12 px, tracked 0.1 to 0.12 em:** section labels, table headers, a contact line, typed in the case the words take. Tracked wide, the way engraved stationery sets small type.

Use the display italic for a quotation, the name of a piece or a single word of emphasis in a heading. Jost's figures are tabular with `tabular-nums`; use that in any column of carats, sizes or amounts. Three weights of each face at most: Cormorant at 500 and 600 with its italic at 500, Jost at 400, 500 and, for bold, 600.

## Layout

Space is the luxury. Spacing runs xs 6 px, sm 12 px, md 20 px, lg 36 px, xl 64 px, wider than the other designs at every step. A letterhead takes xl beneath it; sections are separated by lg and a hairline; paragraphs by md.

The grid is twelve columns with 36 px (lg) gutters and margins of at least xl on a wide screen; text takes the first seven or eight columns and the rest stays empty. Keep the measure short, about 60 characters. Align to a strong left edge; centre only a title page or an invitation. On a phone at 320 px, margins fall to md and the display sizes step down two levels; the space between sections stays generous. On paper a letter or an estimate is a Letter sheet with margins of at least 0.75 in, and the frame prints as two fine grey lines.

## Elevation & Depth

Flat. There is no shadow at any depth (`--shadow-1` to `--shadow-3` are none): an edge is the silver frame, and a sheet on its backdrop is told apart by tone. A raised panel in the dark scheme is lifted by lightness, on the surface-variant.

There is no glow. Print shows the page as it is on screen, without the sheen's movement.

## Shapes

Crisp. Corners are 0 to 2 px; only a badge and an avatar are round. The frame and the structural rules are the double hairline (`--rule-weight: 3px`, `--rule-style: double`): two lines of one pixel with one pixel of ground between them, which a high-density screen and a printer both draw as engraving. Rows in a table take it too, in the silver, so a list of stones reads like an engraved schedule; the heavier rules under a heading and above a total are the same pair drawn in ink.

The **pattern** is the sheen: a soft diagonal band of light at 6 % white, one every 360 px across, on a 720 px tile with no seam. It is invisible on ivory and reads only on the satin and on dark grounds, as light on a polished plate. The **ornament** is a silver hairline interrupted by an open lozenge with a point at its centre, for the break between a letter's parts or a CV's sections.

## Motion & Micro-interaction

Slow and brief. Content is unveiled with `--motion-enter`: from 8 px below and transparent, into place over 600 ms on a soft ease. Then, once, the shimmer: `--motion-ambient` moves the sheen one tile across the satin in 2.4 s after a 600 ms pause, and it is still within three seconds. It never repeats.

Interface feedback uses the tokens: 160 ms for a state change, 400 ms for something opening, 240 ms for something closing. On paper nothing moves, and a reader who asks for reduced motion sees the page at rest from the start.

## Voice & Content Strategy

Silverpoint writes as a discreet professional writes: few words, each chosen. `VOICE.md` has the detail:

- **Tone:** assured, courteous and spare. Understatement over superlatives.
- **Claims:** a fact stated once, without adjectives: "Platinum band, size 6.5, set with your three stones."
- **Letters:** a reason in the first line, a next step in the last, signed with the full name.
- **Capitals:** only through tracked labels; headings in mixed case.
- **Dates:** April 8, or Wednesday, April 8 for an appointment.

## Components

- **Buttons:** graphite `button-primary` and ink `button-secondary`, label-lg tracked wide, square, 46 px. Rare in a document.
- **Link:** graphite, underlined, the underline offset well below the text.
- **Card:** ivory inside the double silver frame, 2 px corners, generous 36 px padding, no shadow.
- **Callout:** surface-variant, for an aside such as a fitting date or a note on the fee.
- **Table:** `table-header` in tracked label-md over the ink double rule, rows divided by the silver double hairline, figures tabular.
- **Divider:** the double hairline, or the lozenge ornament between major parts.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** label-sm in graphite, tracked, outlined, for a status such as Ready to collect.
- **Status done:** label-md in old gold, beside the word.
- **Icon:** neutral, hairline-drawn, used almost never.
- **Error text:** error colour, on screen only.
- **Code:** the reader's monospace on surface-variant.

## Do's and Don'ts

- Do leave space empty: it is what makes this design feel considered.
- Do keep the display face at 20 px and above, where its hairlines hold.
- Do let the frame be the only edge: no shadow, no fill behind a framed card.
- Do let the satin appear once: a cover, a letterhead band or a title slide.
- Do write less: one strong line instead of three good ones.
- Don't set body text in the display face, or display text in the sans.
- Don't use colour for emphasis; the old gold is a note, not a voice.
- Don't add icons, shadows under text or a second sheen.
- Don't track mixed-case text; only labels are spaced out.
- Don't use superlatives: "world-class", "best-in-class", "unparalleled".

## Decisions

- Ground: ivory `#faf8f5` with a cool soft-black ink, both barely tinted, because the Purpose is a heavy card stock and pure white reads as an office printer.
- Type pair: Cormorant Garamond over Jost, because a high-contrast serif drawn for large sizes carries a name like engraving, and a geometric sans with an even colour stays out of its way in the small text.
- Accent: graphite, the grey of a silverpoint line, as the one accent with jobs (links, the main action, the cover), because the stance is quiet and a colour would break the near-monochrome the Temperament asks for.
- Calling card: the silver frame, carried by `--rule-weight` at 3 px with `--rule-style: double`, because two fine lines round an ivory panel are what a reader remembers of engraved stationery, and one property puts them round every card and sheet.
- Twin check: a double rule is also a ledger's mark under a total; here it is silver and frames panels, so it reads as engraving, not bookkeeping.
- `--shadow-1` to `--shadow-3`: none, because the frame is the edge and a second way of separating a card would be noise.
- `--gradient-brand`: graphite satin in one hue's own range, the look of polished metal with one lit band, and silver satin in the dark scheme.
- `--gradient-accent`: graphite from dark to light, for a post or a second cover, so it is a sibling of the satin.
- `--gradient-surface`: the surface-variant, flat, so a sheet sits on a slightly deeper ivory.
- `--surface-raised`: the surface, and the surface-variant in the dark scheme, so night panels lift by lightness.
- `--glow: none`: a halo is light from nowhere; the only light here is the sheen.
- `--display-case: none`: Cormorant's lower case is where its beauty is.
- `--pattern`: the sheen, white at 6 %, invisible on ivory by design and quiet on a dark slide, so the shimmer lives only on the satin and on dark grounds.
- `--ornament`: the lozenge rule, the one break between a letter's parts.
- `--logo`, `--logo-on-primary` and `--logo-dark`: the ring and lozenge in graphite on ivory, in one colour (ivory on the satin, ink on the dark scheme's silver) and in light silver on the dark ground.
- `--motion-enter`: an unveil in 600 ms, under the 700 ms a page may take, because motion 1 allows an arrival.
- `--motion-ambient`: one pass of the sheen, 2.4 s after a 600 ms pause, ending exactly where it rests, because the shimmer is the design's one indulgence and the rule is that nothing keeps moving.
- Scale ratio 1.2 from a 17 px body, because tempo 1 asks for small steps, and space does the work a larger ratio would.
- Waives D-14: the graphite satin cover is more than a tenth of a first screen, because a cover is where this design spends its one block; it is a near-neutral grey, and away from covers graphite is only links and the main action.
- Rejected: gold on black, a wide classical serif centred like an invitation, because a dark ground prints as toner on an estimate and centring breaks on a CV's second page.
- Rejected: a white gallery page with a single geometric sans and a loose, asymmetric layout, because a sans alone loses the engraved hand that a jeweller's valuation is judged by.
