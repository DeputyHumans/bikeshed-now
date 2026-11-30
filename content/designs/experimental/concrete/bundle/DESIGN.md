---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Concrete
description: Raw concrete grey, the joints of its formwork and the pits where the ties came out, with one surveyor's mark sprayed in safety orange in the corner. Heavy, narrow headlines over plain text, for the booking rota, the house rules and the monthly bill of a shared commercial kitchen.
colors:
  primary: "#2e2a26"
  on-primary: "#ffffff"
  secondary: "#5f5953"
  on-secondary: "#ffffff"
  tertiary: "#c94f0c"
  neutral: "#77706a"
  surface: "#eeece8"
  on-surface: "#1f1c19"
  surface-variant: "#dedad4"
  on-surface-variant: "#514b45"
  outline: "#c3bdb5"
  error: "#b3261e"
  band: "#877e78"
  on-band: "#12100d"
  dark:
    primary: "#f3e9df"
    on-primary: "#1c1a18"
    secondary: "#b9b2a9"
    on-secondary: "#1c1a18"
    tertiary: "#e0692a"
    neutral: "#8f8880"
    surface: "#1c1a18"
    on-surface: "#e4dfd8"
    surface-variant: "#282522"
    on-surface-variant: "#b0a9a0"
    outline: "#3d3935"
    error: "#ff8a7a"
    band: "#2b2825"
    on-band: "#ece7e0"
typography:
  display-lg:
    fontFamily: Bikeshed Concrete Display, Arial, sans-serif
    fontSize: 48px
    fontWeight: 800
    lineHeight: 1.06
    letterSpacing: -0.02em
  display-md:
    fontFamily: Bikeshed Concrete Display, Arial, sans-serif
    fontSize: 40px
    fontWeight: 900
    lineHeight: 1.08
    letterSpacing: -0.018em
  display-sm:
    fontFamily: Bikeshed Concrete Display, Arial, sans-serif
    fontSize: 33px
    fontWeight: 900
    lineHeight: 1.1
    letterSpacing: -0.015em
  headline-lg:
    fontFamily: Bikeshed Concrete Display, Arial, sans-serif
    fontSize: 28px
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Bikeshed Concrete Display, Arial, sans-serif
    fontSize: 23px
    fontWeight: 700
    lineHeight: 1.18
    letterSpacing: -0.005em
  headline-sm:
    fontFamily: Bikeshed Concrete Display, Arial, sans-serif
    fontSize: 19px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Concrete Text, Arial, sans-serif
    fontSize: 19px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Concrete Text, Arial, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Concrete Text, Arial, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Concrete Text, Arial, sans-serif
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Concrete Text, Arial, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Concrete Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Concrete Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.04em
  label-md:
    fontFamily: Bikeshed Concrete Text, Arial, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.05em
  label-sm:
    fontFamily: Bikeshed Concrete Text, Arial, sans-serif
    fontSize: 12px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.06em
rounded:
  sm: 2px
  md: 2px
  lg: 4px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 40px
motion:
  state-change:
    duration: 100ms
    timingFunction: linear
  surface-enter:
    duration: 150ms
    timingFunction: ease-out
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
    padding: 24px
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
    textColor: "{colors.on-surface}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.sm}"
    padding: 4px
  icon:
    textColor: "{colors.neutral}"
  error-text:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
    typography: "{typography.body-md}"
---

## Overview

**Purpose.** For the cooks, bakers and small food makers who hire bench time in a shared commercial kitchen, and the manager who runs it: the bench booking rota pinned up for the week, the house rules on the wall, the cleaning schedule signed at every changeover, and the monthly bill for the hours used. Its rules ought to carry the weight of a poured floor: plain, heavy and hard to argue with, so they read as the building's own.

**Temperament.** Density 3, tempo 1, motion 0. A rota and a cleaning schedule are full of rows, so pages are dense and evenly paced; headings are heavy but only a step or two above the text; nothing moves.

**Stance.** Quiet: the page is concrete-grey paper with ink and charcoal type, and colour is in type and rules only, with one exception, the surveyor's orange in the corner. Covers are the cast wall itself, raw grey.

**Calling card.** Formwork, the marks a mould leaves on a cast wall: the joints of its plywood panels, twice as wide as they are tall, and the round pits where the form ties were drawn out, with one surveyor's level mark sprayed in safety orange beside them. It is carried by `--pattern`, a corner of that wall in the top right of the paper first screen, every cover and every title slide, beside the logo and above the words; by `--gradient-brand`, the cover band itself, raw concrete grey `#877e78`, mottled lighter where the pour settled and crossed by no line where a word may fall; and by `--gradient-surface`, the desk under every sheet and slide drawn as a floor of 480 by 240 px cast panels, with two tie-hole pits in its right margin.

Concrete is a shared kitchen's paperwork drawn in the material of its building. The pages are a pale concrete grey, the headings a heavy narrow grotesque in charcoal, the text a sturdy sans, and the only colour is the surveyor's orange, sprayed once in a corner the way a site marks a level. It is meant to feel like the notices on a commissary's wall: unadorned, legible from across the room, and permanent.

Two faces share the work. Bikeshed Concrete Display, a renamed subset of Darker Grotesque at 700, 800 and 900, sets every heading and figure: narrow, black and slightly blunt, so a rota's day names and a rule's title read from the door. Its own nought is nearly a round O, so each of its three weights carries its own full stop drawn again in the middle of the nought: a section's 01 or a bill's total never reads as O1. Bikeshed Concrete Text, a renamed subset of Chivo, sets everything read, with a true italic and figures that sit in columns by default, so a rota's hours and a bill's amounts align.

The sample logo is the sawn face of a slab: pebbles of aggregate in several sizes, their corners worn round, set in a matrix of cement, so it reads as stones in concrete and not as a crack. It carries no letters, so it never contradicts the name a document gives its kitchen; a business replaces it with its own mark.

## Colors

Concrete, ink and one sprayed orange. The greys are all warm, as cement is.

- **Primary, wet concrete `#2e2a26`:** links, underlined; the main action; the figure that matters; a chart's first series. It is darker than the page's grey and barely lighter than the ink, so it reads as a heavier ink rather than a colour, which is what a quiet design asks. By night a pale cement `#f3e9df`.
- **On-primary, white:** text on primary. By night the night ground `#1c1a18`.
- **Band, raw concrete `#877e78`, and on-band ink `#12100d`:** the ground of every cover, title slide and masthead, 4.8:1. By night the band is the same wall in the dark, `#2b2825`, with pale cement words `#ece7e0`, 11.9:1, so a cover is never a pale slab in a dark room.
- **Secondary, mid concrete `#5f5953`:** a second action, a badge, a chart's second series. By night `#b9b2a9`.
- **Tertiary, safety orange `#c94f0c`:** a chart's third series and the one highlight on a page. The orange of the sprayed mark itself is the brighter `#f2611d`, drawn only in the pattern. By night `#e0692a`.
- **Neutral `#77706a`:** list markers, chart axes and icons.
- **Surface `#eeece8` and on-surface `#1f1c19`:** a pale concrete grey and a near-black ink, both warm. By night `#1c1a18` and `#e4dfd8`.
- **Surface-variant `#dedad4` and on-surface-variant `#514b45`:** the desk, table heads, code and callouts; captions and sources. By night `#282522` and `#b0a9a0`.
- **Outline `#c3bdb5`:** rules and the edge of an input. By night `#3d3935`.
- **Error `#b3261e`:** errors and missed sign-offs, always with the word. By night `#ff8a7a`.

For charts use charcoal, mid concrete and orange, then the neutral, then hatching for a fifth series. Their lightnesses are 0.29, 0.47 and 0.58 by day and 0.94, 0.77 and 0.66 by night, so bars side by side stay apart on a greyscale printout and without colour vision. A quantity is a ramp of grey from the outline to the primary.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 14.2:1 | 13.1:1 |
| on-surface-variant on surface | 7.3:1 | 7.6:1 |
| primary on surface (links) | 11.9:1 | 14.5:1 |
| primary on surface-variant | 10.2:1 | 12.7:1 |
| on-primary on primary | 14.5:1 | 14.5:1 |
| on-band on band | 4.8:1 | 11.9:1 |
| on-secondary on secondary | 6.9:1 | 8.3:1 |
| error on surface | 5.5:1 | 7.6:1 |

## Typography

Scale ratio 1.2, from a body size of 16 px: 13, 16, 19, 23, 28, 33, 40 and 48 px. A minor third keeps the steps short, tempo 1, so a page of rules reads as one even wall of text with heavy markers in it rather than a poster; the weight of the display face does the work that size would do in a louder design.

- **Display, 48 px at 800, 40 and 33 px at 900:** a cover's title at 800; a slide's figure, a statement and the amount due at 900, Darker Grotesque at its heaviest, leading 1.06 to 1.1, tracked in by up to 0.02 em.
- **Headline, 28, 23 and 19 px at 700:** a rule's or a day's heading, a slide's title. Short: "Ovens", "Tuesday", "After every booking".
- **Title, 19, 16 and 13 px in the text face at 700:** a station's name in the rota, a table's caption.
- **Body, 18, 16 and 14 px at 400:** 16 px at 1.5 is the reading size, untracked; 18 px for a slide's body and a lede; 14 px for notes and dense rotas.
- **Label, 14, 13 and 12 px at 700, tracked 0.04 to 0.06 em:** buttons, column heads, field names, initials boxes on a cleaning sheet. Sentence case; never stencilled.

Figures are lining throughout. The text face's figures are tabular by default, so a rota's times and a bill's hours line up with nothing asked of a template, and proportional on request, so a lone figure set in it has no gap after its 1. The display face's figures are lining and proportional, so the amount due on a cover is set tight; its nought carries a dot, so it is never an O; and a slide's figure at 900 stands two weights above the 700 slide title over it. In print, body is 10.5 pt and the smallest label 8 pt.

## Layout

A 12-column grid, 1120 px wide with 16 px gutters, dense by design; prose keeps to eight columns, about 70 characters a line, and rotas and schedules take the full width. A rota is a table with a column per day; a house rule is a heading and two or three short paragraphs. A sheet for paper is US Letter with 0.6 in margins, set in one pair of size properties beside its `@page` rule, so the rota fits a week on one page.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 24 px, xl 40 px. Rows sit sm apart; sections lg; a cover's title sits xl above its first line of text. On a phone at 320 px a rota becomes one day at a time, margins fall to md, and the display sizes step down one level.

## Elevation & Depth

Low and from one light above, like a slab under a work light. By day a card or a sheet casts a short shade in the ink, never coloured, and by night nothing casts one: a sheet or a card is the surface-variant on a darker ground, with its hairline border as its edge. Print drops every shadow.

The page behind a deck's slides or an invoice's sheet is the **desk**, drawn as the kitchen floor: the surface-variant crossed by the joints of 480 by 240 px cast panels, a dark line with a lighter ridge beside it, and two tie-hole pits down its right margin, each a dark bore in a shallow recess with a pale rim. A sheet laid on it is fresh paper, `--surface-raised`, lighter than the floor.

## Shapes

Nearly square, as a cast edge is after its arris is knocked off: sm 2 px for badges and inputs, md 2 px for buttons and callouts, lg 4 px for cards and slides, full only for an avatar's initials. Rules are 1 px in the outline colour, with a table's head and total ruled at twice that in the ink.

The **pattern** is the formwork corner: two plywood joints, three tie-hole pits, each a shallow recess with a darker bore and light on its lower rim, and the surveyor's level mark, a triangle standing on its point over a short line with a few droplets thrown off round it, every part opaque so it holds at the half strength a title slide shows it at, all in the top right of a 1600 px tile and above 260 px, so on any cover it sits beside the logo and clear of the words, and on the paper first screen it shows above the figure card. There is no **ornament**: under a title the page draws its own 1 px rule.

## Motion & Micro-interaction

None. Motion 0: nothing enters, nothing loops (`--motion-enter` and `--motion-ambient` are `none`). A wall does not arrive, and a rota read at 5:00 in the morning should be where it was left.

Interface feedback is a 100 ms change of state with no movement. Print and reduced motion are the same as the screen.

## Voice & Content Strategy

Concrete writes like a well-run kitchen's notices: short, firm, practical, and fair. `VOICE.md` holds the detail:

- **Tone:** plain and direct. A rule says what to do, when, and what happens if it is not done.
- **Rules:** an imperative and a time: "Wipe, sanitise and sign the sheet before 23:00", never "please try to clean up".
- **Headings:** sentence case, a few words, a place or a time: "Cold store", "Thursday".
- **Times and money:** 24-hour times in rotas, 5:00 to 23:00; money to the cent, $28.00 an hour.
- **People:** first names and a bench number on a rota; nobody is shamed by name on a wall.

## Components

- **Buttons:** charcoal `button-primary` and mid concrete `button-secondary`, label-lg, 2 px corners, 44 px high. One primary action a section: "Book next week's bench".
- **Link:** charcoal, underlined, in the body size. Pale cement by night.
- **Card:** fresh paper on the slab, 4 px corners, a short shade by day and a hairline by night, 24 px padding.
- **Callout:** surface-variant with 2 px corners, for a rule's exception or an allergen note.
- **Table:** `table-header` in label-md on surface-variant, rows in the body size with 1 px rules, times and amounts right-aligned in the text face's tabular figures. A rota's empty slot is an en dash, never a blank.
- **Divider:** the outline rule between parts.
- **Caption:** body-sm in on-surface-variant, for a photograph's or a reading's note.
- **Badge:** label-sm on surface-variant, 2 px corners, for a bench number or a status such as Signed.
- **Icon:** neutral, line-drawn, square-ended, at text size.
- **Error text:** the error colour, with what was missed and what to do now.

## Do's and Don'ts

- Do keep the orange to the sprayed mark, one highlight a page and a chart's third series.
- Do set rotas and schedules as tables across the full width, with every time in 24-hour form.
- Do write a rule as an imperative with a time.
- Do keep the pattern in the corner above the words, and keep every line off the cover band itself.
- Don't add hazard stripes, stencilled letters or caution tape: this is a kitchen's paperwork, not a building site.
- Don't draw a fine square grid; formwork panels are twice as wide as they are tall and large.
- Don't colour headings; weight carries them.
- Don't animate anything.

## Decisions

- Ground: a pale concrete grey `#eeece8` with a warm near-black ink, because the Purpose is notices on a commissary's wall and a pure white page reads as an office; the grey sits at the dark end of the paper range, so the cover's raw concrete and the page read as one material (D-13).
- Primary: wet concrete `#2e2a26`, a heavier ink rather than a hue, because a quiet design keeps colour to type and rules, and the one colour this design owns is the surveyor's orange, which belongs to the corner and not to every link (D-04, D-14). Links are underlined, so they never rely on colour (D-70).
- By night the primary is a pale cement `#f3e9df`, lighter than the ink, for the same reason inverted: by night a heavier ink is a brighter one (D-17).
- Accent: safety orange, sprayed once in the pattern's corner, and kept as a chart's third series and one highlight a page, because it is the mark a surveyor leaves on a cast wall and the only colour a building site's concrete ever wears.
- The calling card is formwork, carried by `--pattern` (the corner of a cast wall: two joints, three tie-hole pits and the sprayed level mark) on the paper first screen, every cover and every title slide; by `--gradient-brand`, the raw concrete band; and by `--gradient-surface`, a floor of 480 by 240 px panels with two tie-hole pits under every sheet. The panels are large and twice as wide as they are tall, as plywood forms are, so they never read as a fine grid (D-05).
- The cover band is raw concrete `#877e78` with dark ink, 4.8:1: a cast wall is a mid grey, and white type on it would fall below 4.5:1 (D-67). By night it is the same wall in the dark, `#2b2825`, with pale words (D-17).
- `--gradient-brand` draws no line at all: a joint placed anywhere on the band falls under a title, a lede or a byline on some cover, so the band is raw concrete with three soft lighter patches where the pour settled, never darker, so its dark ink keeps 4.8:1 or better under every word (D-51, D-67). The joints live in the pattern's corner, to the right of the words. The gradients are one hue's own range, concrete's greys (D-15).
- The pattern's art sits in the tile's top right, above y 260 and clear of its edges, so on the paper first screen it shows above the figure card, and on a title slide, a post and a phone it stays beside the logo (D-51).
- Darker Grotesque over Chivo: the Purpose asks for headings read from across a kitchen, and Darker Grotesque at 800 is heavy and narrow enough to fit a day's name in a rota's column, and headings sit at 700 so a figure at 900 outweighs them; Chivo is sturdy, has a true italic (D-20, D-29) and tabular figures by default, so times and amounts line up (D-28). Neither is a face every interface uses (D-21) or one every launch page wore (D-22).
- Figures: Darker Grotesque's nought is nearly its O and the face has no slashed or dotted form, so the display face ships as three static weights, 700, 800 and 900, each with its own full stop drawn again in the middle of its nought. A section number, a slide figure and the amount due then read as figures, never O1, in the same face as the words beside them, and at 900 a slide's figure plainly outweighs its 700 title, though both are the same near-black (D-28). The text face's subset keeps its proportional figures beside its default tabular ones, so a lone figure asked for proportionally has no gap after its 1.
- Scale ratio 1.2 and density 3: a rota and a cleaning schedule are mostly rows, and short steps keep a dense page even (D-24).
- Shadows from one light above, short and in the ink, at three depths by day; none by night, where a sheet is lifted by lightness and edged by its hairline (D-17, D-41).
- `--surface-raised` is fresh paper `#f7f6f3` by day, lighter than the page and the floor, so a sheet on the desk reads as laid on concrete; by night it is the surface-variant over the darker floor.
- Corners of 2 and 4 px: a cast edge with its arris knocked off, never rounded (D-38).
- `--ornament` is `none`: the card lives in the corner and the band, and anything drawn under every title would be a second device. The page's own 1 px rule sits under the first screen's title.
- `--logo`, `--logo-dark` and `--logo-on-primary` give the sawn face of a slab, rounded pebbles of several sizes set in cement, so it reads as aggregate rather than a cracked tile, in charcoal on the page, dark ink on the concrete cover, and pale cement by night on the page and on the night cover: the material the whole design is drawn from (D-45).
- `--motion-enter` and `--motion-ambient` are `none`: motion 0, because a wall does not arrive and a rota should be where it was left (D-42, D-43).
- Rejected: hazard yellow and black with stencilled capitals for every heading. It shouts "building site", which a kitchen is not, and stencilled capitals tire across a page of rules.
- Rejected: a dark immersed slab with white type and a grid of fine lines, like an architect's presentation board. Handsome on a screen, but a rota printed in it is a page of toner, and a fine grid reads as graph paper rather than cast concrete.
