---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Flash Sheet
description: A tattoo studio's forms, cards and invoices, set like an old sheet of flash. Covers are yellowed flash paper tacked at the corners, with a corner of flash in their top right, a nautical star and a banner scroll in heavy black outline and flat inks; every sheet lies pinned on the same yellowed paper, and headings are set in a heavy sign-painter's letter. For a studio's consent forms, aftercare cards, deposit invoices and guest-artist notices.
colors:
  primary: "#2c45ae"
  on-primary: "#ffffff"
  secondary: "#b9382a"
  on-secondary: "#ffffff"
  tertiary: "#8f6a10"
  neutral: "#777061"
  surface: "#f3eee1"
  on-surface: "#1b1915"
  surface-variant: "#ebe5d4"
  on-surface-variant: "#554f43"
  outline: "#d3c9b1"
  error: "#9f2412"
  band: "#cab37f"
  on-band: "#17140f"
  dark:
    primary: "#3d8fcb"
    on-primary: "#17161b"
    secondary: "#e2735f"
    on-secondary: "#17161b"
    tertiary: "#dcb452"
    neutral: "#878079"
    surface: "#17161b"
    on-surface: "#ede8de"
    surface-variant: "#211f26"
    on-surface-variant: "#bdb6aa"
    outline: "#3a3741"
    error: "#ff9a85"
    band: "#0f2a24"
    on-band: "#f1ead8"
typography:
  display-lg:
    fontFamily: Bikeshed Flash Sheet Display, Arial, sans-serif
    fontSize: 64px
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: -0.01em
  display-md:
    fontFamily: Bikeshed Flash Sheet Display, Arial, sans-serif
    fontSize: 52px
    fontWeight: 700
    lineHeight: 1.06
    letterSpacing: -0.01em
  display-sm:
    fontFamily: Bikeshed Flash Sheet Display, Arial, sans-serif
    fontSize: 42px
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Flash Sheet Display, Arial, sans-serif
    fontSize: 33px
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: -0.015em
  headline-md:
    fontFamily: Bikeshed Flash Sheet Display, Arial, sans-serif
    fontSize: 27px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: 0.005em
  headline-sm:
    fontFamily: Bikeshed Flash Sheet Display, Arial, sans-serif
    fontSize: 21px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: 0.01em
  title-lg:
    fontFamily: Bikeshed Flash Sheet Text, Arial, sans-serif
    fontSize: 21px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Flash Sheet Text, Arial, sans-serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Flash Sheet Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Flash Sheet Text, Arial, sans-serif
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Flash Sheet Text, Arial, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Flash Sheet Text, Arial, sans-serif
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Flash Sheet Text, Arial, sans-serif
    fontSize: 15px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.01em
  label-md:
    fontFamily: Bikeshed Flash Sheet Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.01em
  label-sm:
    fontFamily: Bikeshed Flash Sheet Text, Arial, sans-serif
    fontSize: 12px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.06em
rounded:
  sm: 2px
  md: 4px
  lg: 6px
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
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 260ms
    timingFunction: cubic-bezier(0.2, 0.9, 0.3, 1)
  surface-exit:
    duration: 180ms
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
  consent-item:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body-md}"
    rounded: "{rounded.sm}"
    padding: 16px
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
  icon:
    textColor: "{colors.neutral}"
  error-text:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
    typography: "{typography.body-md}"
---

## Overview

**Purpose.** For the clients of a tattoo studio: the consent form they read and sign before a session, the aftercare card that goes home with them, the invoice for a booking deposit and the notice that a guest artist is coming. Walls of flash in a good studio, every design drawn round in black and pinned at its corners, are what the covers recall, while the forms inside stay as plain about health and consent as a clinic's.

**Temperament.** Density 2, tempo 2, motion 1. A consent form holds its questions without crowding, a heavy heading steps clearly above plain text, and a sheet lands once as it arrives.

**Stance.** Bold: covers, title slides and mastheads are yellowed flash paper carrying a corner of flash, and the desk under every sheet is the same paper, so the studio's wall of flash runs behind every document; inside, colour stays in the flat inks of the flash and the blue of a link.

**Calling card.** A corner of tattoo flash, carried by --pattern: a nautical star, half black and half red, with an empty banner scroll running out from behind it and folding back into a red forked tail, drawn as flash is in heavy black outline with flat inks, in the top right of every cover, title slide and post, with a tack in the corner and red tacks at the cover's other three corners (--gradient-brand). By night the same flash sits on the dark studio wall and the tacks are brass.

Flash Sheet is a studio's paperwork set the way its walls are hung. The cover is the yellowed tan of old flash paper, the page a lighter, cleaner paper, the ink near black, and the one accent is the deep blue of a swallow's back. Flash has a grammar: a heavy black line round everything and a few flat inks inside it, never a gradient. A document's own sheet stays clean, a fresh drawing, and the desk behind it is the yellowed flash paper of the covers, so an invoice looks pinned to the studio's wall of flash.

Two faces share the work. Bikeshed Flash Sheet Display, a renamed subset of Passion One, sets every title, heading, figure and statement: a heavy, condensed letter like a sign painter's, the kind lettered on a studio's window and in the banners of its flash. Bikeshed Flash Sheet Text, a renamed subset of Radio Canada, sets everything read: a clear, open sans with a true italic, a bold and tabular figures, chosen because a consent form and aftercare instructions have to be read correctly the first time.

The sample logo is a swallow in flight, drawn as flash draws it: heavy black outline, a blue back and wings, a red throat, a paper breast and a forked tail. It carries no letters, so it never contradicts the name a studio gives itself; a studio replaces it with its own mark.

## Colors

The palette is a sheet of flash: aged paper for the covers, cleaner paper for the page, black for the line, a swallow's blue for what matters, flash red for the second voice and an ochre for the rare third. By night the studio's lights are down: the cover turns to the deep green-black of the wall, the flash keeps its paper and inks, and the colours lift to their own light forms.

- **Primary, swallow blue `#2c45ae`:** links, the main action, a figure and the first series of a chart. By night `#3d8fcb`.
- **On-primary, white:** text on primary. By night the dark ground `#17161b`.
- **Band, yellowed flash paper `#cab37f`, and on-band `#17140f`:** the ground of every cover, title slide and masthead by day, and the desk under every sheet, with near-black words at 9.0:1. By night the band is the deep green-black of a studio wall, `#0f2a24`, with paper words `#f1ead8` at 12.7:1.
- **Secondary, flash red `#b9382a`:** a second action, a chart's second series, a warning that is not an error. By night `#e2735f`.
- **Tertiary, ochre `#8f6a10`:** a chart's third series and nothing else, never text. By night `#dcb452`.
- **Neutral `#777061`:** list markers, chart axes and icons.
- **Surface `#f3eee1` and on-surface `#1b1915`:** clean drawing paper and a near-black ink. By night `#17161b` and `#ede8de`, kept short of white.
- **Surface-variant `#ebe5d4` and on-surface-variant `#554f43`:** table heads, callouts, notes and captions. By night `#211f26` and `#bdb6aa`.
- **Outline `#d3c9b1`:** rules and the edge of a field. By night `#3a3741`.
- **Error `#9f2412`:** errors, always with the word. By night `#ff9a85`.

For charts, use the blue, the red and the ochre, then the neutral: by day they sit at lightnesses of 0.44, 0.53 and 0.55 at three far-apart hues, and the blue is the darkest by a clear step; by night 0.63, 0.68 and 0.79. Each keeps 3:1 or more on the page. A quantity is a ramp of blue from the outline to the swallow blue.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 15.2:1 | 14.7:1 |
| on-surface-variant on surface | 7.0:1 | 8.9:1 |
| primary on surface (links) | 7.1:1 | 5.1:1 |
| primary on surface-variant | 6.5:1 | 4.6:1 |
| on-primary on primary | 8.2:1 | 5.1:1 |
| on-band on band | 9.0:1 | 12.7:1 |
| on-secondary on secondary | 5.7:1 | 5.9:1 |
| error on surface | 6.6:1 | 8.8:1 |

The flash hangs in a cover's top right corner, above where a cover's words and its figure card begin, and the tacks sit 9 px in from the cover's corners, outside every word and at least 40 px from a slide's number; the design page's phone card paints the band and three whole tacks, clear of its words.

## Typography

Scale ratio 1.25, from a body size of 17 px: 14, 17, 21, 27, 33, 42, 52 and 64 px. A major third gives the heavy headings the jump a sign painter's lettering has over the small print beneath it; the deck sets its own sizes on top of it.

- **Display, 64, 52 and 42 px:** a cover's title, a figure, a guest artist's name. Passion One's bold is heavy and condensed, so a figure is plainly the focal point by weight, tracked in by 0.01 em, leading 1.05 to 1.08.
- **Headline, 33, 27 and 21 px:** a slide's heading, a section of the consent form, an aftercare step, an invoice's number. Also Passion One, so every heading has the same lettered voice; it is narrow, so a deck's titles keep to two lines.
- **Title, 21, 17 and 14 px in the text face at 700:** a question on the form, a column's head, a client's name.
- **Body, 20, 17 and 15 px at 400:** 17 px at 1.55 for reading; 20 px for a slide and the lede; 15 px for notes and dense tables.
- **Label, 15, 14 and 12 px at 700:** buttons, table heads, a booking number. The smallest is tracked 0.06 em because it is sometimes set in capitals.

In print, body is 11 pt and the smallest label 8 pt. Both faces have lining figures. Passion One's zero is a narrow, upright oval, narrower than its O, so a lone figure such as $120.00 never reads with an O in it, and its hyphen is a short bar. Radio Canada's tabular figures line up a deposit, a session and a balance.

## Layout

A 12-column grid, 1120 px wide with 24 px gutters; prose keeps to about 66 characters (eight columns). A consent form is one question to a row: the question, then the client's answer and initials, each row whole on a page. An aftercare card is a numbered list of steps with the studio's number at its foot. A deck is 16:9 with one idea a slide. A printed sheet is US Letter with 0.75 in margins, set in one pair of size properties beside its `@page` rule.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 48 px. A question sits sm above its answer; questions are separated by md; sections by xl. On a phone at 320 px margins fall to md, tables scroll within their own box, and display sizes step down one level.

## Elevation & Depth

By day a sheet is a clean drawing pinned to the wall: a soft shadow from one light above, tinted by the black ink, with no ring round it. By night a card is lifted by lightness and edged by a hairline in the outline colour. Print drops every shadow and the desk; covers print as drawn.

The **desk** behind every sheet and slide is the studio's wall of yellowed flash, carried by `--gradient-surface`: the cover's own paper, so a clean invoice lies pinned on it. By night it is the same paper with the lights down, a deep olive brown `#3a3224`, kept visibly apart from the night sheet laid on it.

## Shapes

Nearly square corners, as cut paper and a ruled panel are: sm 2 px for badges and code, md 4 px for buttons and callouts, lg 6 px for cards and slides. Rules are 1 px of the outline colour; the heavy line belongs to the flash.

The **pattern** is a file of its own (`graphics/flash.svg`, and `graphics/flash-dark.svg` by night) drawn in a 1600 by 1000 tile: the star, the banner running out to its right and folding into a forked tail, two sparks and a tack, outlines 9 px of black, fills flat, kept to x 1300 and beyond and above y 115, with one spark lower at the tile's right edge. The star sits at the left of the group and the banner's folded, forked end at the right, so the part a narrow carrier's mask keeps, the right of the corner, still holds a banner beside a star. There is no **ornament**: the flash is the card, and a cover carries no device under its title.

## Motion & Micro-interaction

A sheet, card or slide lands once with `--motion-enter`: from a touch larger and transparent to its place in 260 ms, as a stencil is laid down on paper. Nothing loops, drifts or moves after that (`--motion-ambient` is `none`).

Interface feedback uses the motion tokens: state changes in 120 ms, a surface entering in 260 ms, one leaving in 180 ms. Print shows the page at rest, and a reader who asks for reduced motion sees no entrance at all.

## Voice & Content Strategy

Flash Sheet writes like a careful artist talking a client through a booking: direct, warm and exact about health, consent and money. `VOICE.md` holds the detail:

- **Tone:** plain and steady. What to do, when, and why, in that order.
- **Health and consent:** stated as instructions and questions, never softened and never joked about. Every question can be answered no.
- **Headings:** sentence case: "Before your session".
- **Money:** dollars and cents, with what the deposit holds and when it comes off.
- **Dates and times:** "March 6, 11:00"; a session by its length in hours.

## Components

- **Buttons:** blue `button-primary` and red `button-secondary`, label-lg, md corners, 44 px high. One primary action a sheet: pay the deposit, sign the form.
- **Link:** blue, underlined, in the body size.
- **Card:** the paper surface with `--shadow-2`, lg corners; at most three on a slide.
- **Consent item:** a question in body-md with a yes and a no and a space for initials, sm corners and a 1 px rule, each kept whole on a printed page.
- **Callout:** surface-variant with md corners, for a health question that needs a word with the artist first.
- **Table:** `table-header` in label-md on surface-variant, 1 px rows, amounts right-aligned in tabular figures.
- **Divider:** the outline rule between questions or steps.
- **Caption:** body-sm in on-surface-variant, for a design's placement and size.
- **Badge:** label-sm in blue on surface-variant, full corners, for Guest artist or Booked.
- **Icon:** neutral, line-drawn, at text size.
- **Error text:** the error colour with what went wrong and what to do.

## Do's and Don'ts

- Do keep the flash to a cover's top right corner and the tacks to its corners, never under a word.
- Do draw flash in heavy black outline with flat inks; never a gradient, a glow or a white die-cut border.
- Do give every consent question a yes, a no and a place for initials, and keep it whole on a printed page.
- Do check a consent form and an aftercare card in both schemes and in print: they are signed on paper and kept on a phone.
- Don't joke about pain, needles, regret or removal anywhere in a studio's documents.
- Don't draw an anchor, a heart or a skull as a mark: they are everyone's flash, not this studio's.
- Don't use blue for more than links, one action and a figure on a page.
- Don't animate anything that is not arriving, and never loop.
- Don't set running text, a form's answers or aftercare steps in Passion One.

## Decisions

- Yellowed flash paper `#cab37f` as the band, with near-black words, because a studio's own material is its flash, drawn in black on paper yellowed on the wall (Purpose); a mid tan needs dark words, which it gets at 9.0:1.
- By night the band turns to the deep green-black of a studio wall, `#0f2a24`, with paper words, so a guest-artist notice read late is not a slab of tan, and its flash keeps its paper, black and red, and its tacks turn to brass, so by night it is still a sheet of flash on the wall (Purpose, D-17).
- The calling card is a corner of flash, in `--pattern`: a nautical star and an empty banner scroll in 9 px black outline with flat fills, so it holds at the half strength the deck lays a pattern at. The banner runs out from behind the star to the right and ends in a folded, forked tail, so where a post, a landing tile or a phone fades the corner from the left, what is left is a banner beside a star and never a star trailing a streak. The banner is left empty, as flash leaves it for a client's name, because words never go in an image.
- The pattern carries no swallow, though a flash sheet often does, because the swallow is the mark: one motif twice on a cover would read as one long shape on a phone.
- The flash stops above y 115 of its tile everywhere but its right edge, so it sits above a cover's figure card and beside the logo on a phone, and never under a title, a lede or a byline (D-51).
- Tacks in `--gradient-brand` at the cover's top left, bottom left and bottom right, and in the pattern at its top right: each a solid red head drawn round in a black line, about 11 px across, set 9 px in from the edges (12 px on a social post) so each is whole on every carrier, the design page's phone card included, and stays 40 px clear of a slide's number. A sheet of flash is tacked at its corners. They are solid heads, not perforation and not rings, which two other designs own. They reach covers only: a sheet inside a document has no gradient of its own to carry them.
- On the invoice the card is the desk: `--gradient-surface` is the cover's yellowed flash paper, so a clean sheet lies pinned on the studio's wall of flash; by night the same paper is darkened to a deep olive brown, `#3a3224`, a clear step lighter than the night sheet, so the wall is still there behind it. The sheet itself has a soft shadow and no ring, since a plate ring round a sheet is another design's.
- Passion One for the display and every heading: heavy, condensed lettering like a sign painter's, with lining figures and a narrow zero, so a figure is plainly the focal point by weight (D-32) and a deck's titles keep to two lines. It has lower case, so a statement stays in sentence case.
- Radio Canada for the text: a clear, open sans with a true italic, a bold and tabular figures, because a consent form and aftercare steps must be read right the first time (D-20, D-28). Its open shapes keep a long form legible on a phone.
- Swallow blue `#2c45ae` as the one accent: the blue of a flash swallow's back, dark enough for links at 7.1:1. It departs from a red or a green accent because every flash red and green sits within reach of another design's on a paper page, and no other retro and period design uses blue (D-08); red stays in the flash and as the second voice, and the ochre is the third, at three distinct hues (D-14, D-19).
- `--gradient-accent` lays the same tacks in a social post's corners.
- A carrier that paints no pattern, a deck's closing slide or the design page's phone card, shows three tacks: a gradient list holds four layers, three tacks and the band, so the fourth tack lives in the pattern, which a title slide shows at half strength.
- `--shadow-1` to `--shadow-3` come from one light, soft and low by day, tinted by the black ink; by night a card is lifted by lightness with a hairline edge (D-17, D-41).
- `--surface-raised` is the paper by day and the raised night surface by night; `--glow` is `none`: flash is flat ink (D-16).
- `--ornament` is `none`: the flash is the card, and a second device would compete with it.
- `--logo`, `--logo-dark` and `--logo-on-primary` give the swallow: black-outlined blue, red and paper on the page and the band, and a paper-outlined form with a lifted blue for the night page and the night band (D-45).
- `--motion-enter` is one landing of 260 ms (motion 1); `--motion-ambient` is `none` (D-43).
- Rejected: a black page with neon script lettering, as a studio's window sign at night. Striking, but a consent form on black is hard to read and prints as a slab of toner.
- Rejected: a clinical white page with a single line drawing. Clean and safe, but it says nothing of the studio's hand, and a client could not tell it from a dentist's form.
