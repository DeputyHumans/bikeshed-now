---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Two Ink
description: Printed in two inks, fluorescent pink and a deep federal blue, on off-white paper, with the second ink landing a few points off register. For gig posters, art prints and postcards, and the price sheets and invoices of a small print studio.
colors:
  primary: "#c4007c"
  on-primary: "#ffffff"
  secondary: "#2f4b9a"
  on-secondary: "#ffffff"
  tertiary: "#3a2a6e"
  neutral: "#7c7f8e"
  surface: "#f7f3ec"
  on-surface: "#1c1e28"
  surface-variant: "#efeae1"
  on-surface-variant: "#4f5366"
  outline: "#cfc7ba"
  error: "#b13a0b"
  band: "#ff48b0"
  on-band: "#1a2550"
  dark:
    primary: "#ff92cc"
    on-primary: "#16171f"
    secondary: "#6f8be0"
    on-secondary: "#16171f"
    tertiary: "#8466c8"
    neutral: "#6f7283"
    surface: "#16171f"
    on-surface: "#ece6dc"
    surface-variant: "#202230"
    on-surface-variant: "#b8b5c4"
    outline: "#353849"
    error: "#ffa29a"
    band: "#22346f"
    on-band: "#ece6dc"
typography:
  display-lg:
    fontFamily: Bikeshed Two Ink Display, Arial, sans-serif
    fontSize: 64px
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: -0.035em
    fontFeature: '"lnum", "pnum"'
  display-md:
    fontFamily: Bikeshed Two Ink Display, Arial, sans-serif
    fontSize: 51px
    fontWeight: 800
    lineHeight: 1.06
    letterSpacing: -0.03em
    fontFeature: '"lnum", "pnum"'
  display-sm:
    fontFamily: Bikeshed Two Ink Display, Arial, sans-serif
    fontSize: 40px
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: -0.025em
    fontFeature: '"lnum", "pnum"'
  headline-lg:
    fontFamily: Bikeshed Two Ink Display, Arial, sans-serif
    fontSize: 32px
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Bikeshed Two Ink Display, Arial, sans-serif
    fontSize: 25.5px
    fontWeight: 700
    lineHeight: 1.18
    letterSpacing: -0.014em
  headline-sm:
    fontFamily: Bikeshed Two Ink Display, Arial, sans-serif
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: -0.008em
  title-lg:
    fontFamily: Bikeshed Two Ink Text, Arial, sans-serif
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Two Ink Text, Arial, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Two Ink Text, Arial, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.02em
  body-lg:
    fontFamily: Bikeshed Two Ink Text, Arial, sans-serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Two Ink Text, Arial, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Two Ink Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Two Ink Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.02em
  label-md:
    fontFamily: Bikeshed Two Ink Text, Arial, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.03em
  label-sm:
    fontFamily: Bikeshed Two Ink Text, Arial, sans-serif
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.08em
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
  full: 4px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 32px
  xl: 64px
motion:
  fast:
    duration: 120ms
    timingFunction: cubic-bezier(0.2, 0.8, 0.2, 1)
  normal:
    duration: 260ms
    timingFunction: cubic-bezier(0.2, 0.8, 0.2, 1)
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
  band:
    backgroundColor: "{colors.band}"
    textColor: "{colors.on-band}"
    typography: "{typography.display-lg}"
    padding: 32px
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
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: 4px
  overprint:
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

**Purpose.** For the artists, bands and venues a small two-ink print studio prints for, and the people who stop in front of what it prints: a gig poster on a wall, an art print in a frame, a stack of postcards, and the studio's price sheet, quote and invoice open on a phone. A page looks just off the drum: loud pink, deep blue, and the slight drift between them that says it was printed, not rendered.

**Temperament.** Density 2, tempo 3, motion 1. A page holds a moderate amount; the eye is thrown from a huge headline straight down to the reading size, with little in between; and a section settles into register once as it arrives.

**Stance.** Bold: fluorescent pink carries whole sections, covers, title slides, the social post and the band at the head of a poster, while every page meant for reading stays on off-white paper with colour back in links, rules and the echo.

**Calling card.** Two inks off register: the figure a reader came for, an amount due or a statistic, printed in one ink with its echo in the other 3 px down and to the right, carried by `--glow` as a text shadow with no blur: federal blue printed as a light screen, `#8ea2ee`, by day, and a lifted blue by night. It is on the invoice's amount due, on a deck's figures and on the design's own figure. One detail repeats the same drift without carrying the card: the halftone `--pattern` prints in both inks along a cover's top edge.

Two Ink is the look of a stencil duplicator: a machine that prints one flat ink per pass through a drum, fast and cheap, so a small studio runs posters and art prints in two inks and lets them overlap. The inks are fluorescent pink and federal blue. Where they overlap they make a deep violet, which is the design's third colour. The paper is an uncoated off-white, warm, a little toothy. Nothing is blended: an ink is either there or it is not, and a tone is a screen of dots.

Two faces share the work. Bikeshed Two Ink Display, a renamed subset of Bricolage Grotesque, sets headlines heavy and tight: a grotesque with ink traps and a slightly irregular, hand-cut feel that suits a poster. Bikeshed Two Ink Text, a renamed subset of Work Sans, sets everything read: wide, open and plain, with a true italic, so the loud headlines have something calm to land on.

Use it for gig posters and art prints, postcards and event announcements, a studio's price sheet, a quote or an invoice, or a short deck. For a long report or a CV, a quieter design suits better.

What is real and what is a stand-in: nothing here is a person's own material. The sample logo, a square patch of a halftone screen printed twice, is a placeholder a studio replaces with its own mark; Small Hours Press, its prices and its dates are made up.

## Colors

Two inks on paper, and the colour they make together. By night the paper goes dark, the inks lift, and the band becomes the second ink.

- **Primary, deep fluorescent pink `#c4007c`:** links, the main action, the figure that matters, the lower ink of the mark. A fluorescent ink cannot carry small text on paper, so the pink that does is the ink's deepest shade. By night `#ff92cc`, lighter and about a quarter less chroma than the band.
- **On-primary, white:** text on a pink button. By night the night ink `#16171f`.
- **Secondary, federal blue `#2f4b9a`:** the second ink: the echo of the figure, a second action, badges, the upper ink of the mark. White type on it. By night `#6f8be0` with dark type.
- **Tertiary, overprint violet `#3a2a6e`:** what pink and blue make where they overlap. A third chart series, a status in the overprint, used once or twice a page. By night `#8466c8`.
- **Neutral `#7c7f8e`:** chart axes, list markers and icons.
- **Surface `#f7f3ec` and on-surface `#1c1e28`:** uncoated off-white paper and a blue-black ink. By night `#16171f` and a warm `#ece6dc`, kept short of white.
- **Surface-variant `#efeae1` and on-surface-variant `#4f5366`:** a heavier sheet for tables, code and callouts; captions, dates and notes. By night `#202230` and `#b8b5c4`.
- **Outline `#cfc7ba`:** hairlines between rows. By night `#353849`.
- **Error `#b13a0b`:** a burnt orange, far from the pink in hue, always with the word. By night `#ffa29a`.
- **Band `#ff48b0` and on-band `#1a2550`:** the fluorescent pink itself, as a solid, with a deep federal blue on it. By night the band is the deep federal blue `#22346f` carrying the warm paper `#ece6dc`, so a cover at night stays dark, never glares and never shimmers; the pink stays in its mark, its pattern and its echo.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 15.0:1 | 14.4:1 |
| on-surface-variant on surface | 6.9:1 | 8.9:1 |
| primary on surface (links) | 5.2:1 | 8.7:1 |
| primary on surface-variant | 4.8:1 | 7.7:1 |
| on-primary on primary | 5.8:1 | 8.7:1 |
| on-band on band | 4.8:1 | 9.5:1 |
| on-secondary on secondary | 8.1:1 | 5.5:1 |
| error on surface | 5.5:1 | 9.3:1 |

Every stop of the band keeps the blue ink at 4.5:1 or more: the pink runs from `#ff55b6` (5.1:1) to `#ff45ae` (4.7:1), and the night blue from `#263a7a` to `#1f2f66` with the warm paper at 8.6:1 and over.

**Charts** take, in order: pink `#c4007c`, federal blue `#2f4b9a`, overprint violet `#3a2a6e`, the ink `#1c1e28` and the neutral `#7c7f8e`, each 3.5:1 or more on the paper. The first three step down in lightness (0.54, 0.44 and 0.34 in OKLCH), so they part as bars side by side and in a black-and-white copy; label each series directly as well. A quantity is a ramp of the pink from a pale tint `#f9d3e5` to `#c4007c`, or a halftone of it.

## Typography

Scale ratio 1.26, from a body size of 16 px: 13, 16, 20, 25.5, 32, 40, 51 and 64 px. Each third step doubles the size, so a poster can leap straight from a 64 px headline to the 16 px reading size, as tempo 3 asks; a deck scales the largest step up with the slide.

- **Display, 64, 51 and 40 px, display face at 800:** a poster's headline, a cover's title, the one figure on a slide. Leading 1.05 to 1.08, tracked in by 0.025 to 0.035 em so the heavy letters lock together like wood type. Figures are lining and proportional (`lnum`, `pnum`), so a 1 sits close to its neighbours and a 0 never reads as a letter.
- **Headline, 32, 25.5 and 20 px, display face at 700:** a section, a slide's heading, a poster's second line. Sentence case, short.
- **Title, 20, 16 and 13 px, text face at 700:** a card's heading, an item's name, a table's caption.
- **Body, 19, 16 and 14 px at 400:** 16 px at 1.6 is the reading size, untracked, kept to about 66 characters a line; 19 px for a poster's lede; 14 px for notes, sources and dense tables.
- **Label, 14, 13 and 12 px at 600, tracked 0.02 to 0.08 em:** buttons, table headers, field names and the occasional kicker, such as "Issue 4" or "Print run".
- **Code, 14 px:** the reader's own monospace, for a file name or a dimension in a spec. A print studio quotes few of them.

The text face's figures are proportional by default; tables set them tabular, so prices and quantities line up and a total sits under its column. In print, body is 10.5 pt and the smallest label 8 pt.

## Layout

A 12-column grid, 1120 px wide with 24 px gutters and 48 px margins; prose keeps to eight columns, about 66 characters. A poster may break the grid with a headline that runs across all twelve; inside pages keep it. A deck is 16:9 with one idea a slide. A sheet for paper is US Letter with 0.6 in margins, its size in one pair of properties beside its `@page` rule, so switching to A4 changes both.

Spacing is wide where the tempo jumps and tight where things belong together: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 64 px. A headline sits lg above what follows; a band is xl tall at its padding; rows of a price table are sm apart. On a phone at 320 px the margins fall to md, display sizes step down two levels, and every row of columns stacks.

## Elevation & Depth

Paper has no light source, so nothing here is lit. An edge is a printed keyline: `--shadow-2` is a 1.5 px rule in the blue-black ink around a card or a sheet, its one edge; `--shadow-1` a faint 1 px keyline for a slide; `--shadow-3`, for the one thing that floats, is the same keyline, because a print has no second sheet to lift it. By night the keylines are drawn in the light ink at lower strength, and raised paper is lifted by lightness (`--surface-raised` `#202230`), never by a dark drop. Print drops the keylines.

## Shapes

Corners are nearly square, because paper is guillotined: sm 2 px, md 3 px, lg 4 px, and full 4 px as well, so a badge or an avatar is a cut square rather than a pill. Rules are 1.5 px (`--rule-weight`), solid, in the outline between rows and in the ink above a total.

There is no **ornament**: the echo and the halftone already show the drift, and a stroke under a heading would be one more bar under a title.

The **pattern** is a halftone screen along the whole top edge of a 1200 px tile: dots on a staggered grid, near-touching at the edge and shrinking to nothing within its top 160 px, so it tints a cover's head and never reaches its words, printed once in federal blue and again in deep pink 5 px right and 4 px down. The lower two thirds of the tile are empty paper, so whatever sits on a cover's lower half stands clear, and the dots run off both side edges at the same rows, so the screen repeats without a seam. Anchored at a cover's top right and masked in from the right, it shows as a tint across the head of a band, a title slide or a social post, beside the logo on a phone, and never under running text.

## Motion & Micro-interaction

Motion is one settle into register. A section, card or slide comes in with `--motion-enter`: from 4 px right and 3 px down and transparent, to its place in 260 ms, decelerating, the way a sheet stops against the guide. Nothing loops or drifts after that (`--motion-ambient` is `none`). Interface feedback uses the motion tokens, 120 ms for a state change and 260 ms for a surface. Print shows the page at rest, and a reader who asks for reduced motion sees nothing move.

## Voice & Content Strategy

Two Ink writes like the order sheet and the note on the studio door: what to send, when it will be ready, what the inks will do. `VOICE.md` holds the detail:

- **Tone:** direct and a little playful. The fun is in names and in the honesty about the process, never in the figures.
- **Claims:** what will happen, with a number: "200 copies, folded and stapled, ready April 18."
- **The drift:** said plainly as part of the process, never apologised for and never promised away.
- **Headlines:** sentence case, short enough for a poster, under seven words where they can be.
- **Money and dates:** $1,186.00; April 18; sizes as 11 × 17 in.

## Components

- **Buttons:** pink `button-primary` and blue `button-secondary`, label-lg, md corners, 44 px high. One primary action a section.
- **Link:** deep pink in the body size, underlined. Light pink by night.
- **Band:** the fluorescent pink solid with blue type, xl padding, for a poster's head or a cover; the halftone tints its top edge, above its words.
- **Card:** paper with the ink keyline as its one edge, lg corners.
- **Figure:** a lone display figure in the pink with its echo in screened federal blue (`--glow`), lining and proportional figures. One a page.
- **Callout:** the heavier sheet with md corners, for a note such as "Proofs go out the day before the run".
- **Table:** `table-header` in label-md on the heavier sheet, 1.5 px rules, quantities and prices right-aligned in tabular figures.
- **Divider:** the outline rule between major parts.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** label-sm in white on federal blue, square corners, for a status such as Proof sent.
- **Overprint:** label-md in the violet, for the rare mark that is both inks at once, such as Two-ink.
- **Icon:** neutral, drawn with flat strokes, at text size.
- **Error text:** burnt orange with what failed and what to do.
- **Code:** the reader's monospace on the heavier sheet, sm corners.

## Do's and Don'ts

- Do keep the pink for bands, covers, links and the one echoed figure; inside pages stay paper.
- Do give a page one echoed figure, and no more; a heading needs no mark beneath it.
- Do set a lone display figure lining and proportional, and every column of prices tabular.
- Do label chart series directly; a black-and-white copy must still tell them apart.
- Do let the second ink drift by the same few points everywhere, so it reads as one press, not as a glitch.
- Don't blend pink into blue, or fade any ink into another; an ink is a solid or a screen of dots.
- Don't put the halftone under body text, a price table or the figure a reader came for.
- Don't set small text in the fluorescent pink of the band; on paper only the deep pink carries words.
- Don't add a soft shadow, a glow with blur, or frosted glass; paper has none.
- Don't promise perfect registration in a studio's copy; the drift is the process.

## Decisions

- Waives D-83: the ground is the uncoated off-white stock a two-ink studio prints on, named in the Purpose as what comes off the drum; the two inks stay pink and blue on it.
- The ground is an uncoated off-white `#f7f3ec` and the ink a blue-black `#1c1e28`, because the readers meet these documents as printed sheets and posters (Purpose), and a warm, toothy paper is what two flat inks are printed on.
- The two inks are fluorescent pink and federal blue, the commonest pair a two-ink studio runs, and the pink sits at hue 352, cool enough to keep clear of the catalogue's reds; the deep pink `#c4007c` is the accent because only the ink's deepest shade carries text at 4.5:1 on the paper, and the band keeps the true fluorescent `#ff48b0` where it carries no small text.
- The third colour is the overprint violet `#3a2a6e`, because a two-ink print has exactly one more colour, the one the inks make together; the three step down in lightness so they part as bars and in greyscale (D-19).
- The band is the fluorescent pink with federal blue type by day and the deep federal blue with the warm paper's ink by night, because a pink slab glares in a dim room (D-17), the second ink is the natural night ground, and pink type on that blue shimmers; the pink keeps to the mark, the halftone and the echo there.
- The night primary is a light pink `#ff92cc`, lifted and quieter than the band, so links and the figure read at 8.7:1 on the dark paper and the design keeps a pink of its own by night.
- The calling card is two inks off register, carried by `--glow` alone, as `3px 3px 0` in federal blue printed as a light screen (`#8ea2ee`) behind the figure: an echo in the other ink is what a second pass through the drum leaves, where pink under pink, or a dark blue under the blue-black ink, would only read as a smudged bold; the light screen stays apart from the pink of the design's figure and from the blue-black ink of an invoice's amount alike; it has no blur, so it is no glow (D-16), and it lands on the one figure a reader came for, the invoice's amount due, a deck's figures and the design's own figure, as the Temperament's one focal point asks. By night the echo is the lifted blue `#6f8be0`, so it reads beside light letters on the dark paper.
- `--ornament` is `none`: the echo carries the drift on every figure and the halftone on every cover, so a stroke under each heading would show the same idea a third time and add one more bar under a title (Economy).
- `--pattern` is a halftone screen in both inks, off register, because a tone in this process is a screen of dots, never a gradient (D-15); it runs along the whole top edge of its 1200 px tile and fades out a third of the way down, so it still shows on a phone's corner or a small post when a cover is anchored at its top right, and nothing on a cover's lower half sits on a dot (D-51). It supports the card; it does not carry it.
- `--gradient-brand` and `--gradient-accent` stay within the pink's own range, a touch heavier at the foot as a drum lays ink; `--gradient-surface` is a flat heavier paper.
- `--shadow-1` to `--shadow-3` are keylines only, never blurred, coloured or offset, because paper has no light and a print has no second sheet under it (D-41); a card has exactly one edge, the keyline (D-35); by night, lightness lifts.
- `--rule-weight` is 1.5 px, solid, the weight of a keyline that survives a duplicator; `--display-case` stays `none`, because the display face's lowercase is half its character.
- `rounded.full` is 4 px, not a pill, because paper is cut square and an echo behind a square-cut figure reads as a misregistered tint rather than a button's shadow (D-38).
- Bricolage Grotesque, renamed, for display: heavy, tight and a little irregular, like wood type on a poster, which tempo 3 needs; pinned to optical size 48 and normal width, at 700 and 800 only.
- Work Sans, renamed, for text: wide and open, with a true italic and bold (D-20, D-29), so long text stays calm under loud headlines; a face few interfaces use as their own (D-21).
- The scale ratio is 1.26 from 16 px, so every third step doubles, giving the poster-sized jumps of tempo 3 within a 64 px top (D-24).
- `--logo`, `--logo-dark` and `--logo-on-primary` give a square patch of a printing screen, twenty-five dots growing from one corner to the other until they touch, in blue over pink for paper, in deep blue with the paper as its echo on the pink band, and in light inks by night; a screen of dots is the process's own material, square so it reads as a printed patch rather than an interface icon, and no other built-in mark uses dots in a screen (D-45).
- `--motion-enter` is one 260 ms settle from a few points off register, motion 1, and `--motion-ambient` is `none` (D-42, D-43).
- Rejected: a pink immersed ground, every page a fluorescent sheet with blue type. Unmistakable for a second, then unreadable at length and a slab of toner on paper (D-18).
- Rejected: a single-ink black photocopy look with a pink highlighter. Cheaper and calmer, but it throws away the two inks and their overlap, which are the whole subject of a two-ink studio's work.
