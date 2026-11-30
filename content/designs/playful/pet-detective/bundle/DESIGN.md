---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Pet Detective
description: The case papers of an agency that finds lost pets. Every cover is a manila case folder with its tab standing up from the top edge, a trail of paw prints walks out of its corner, and under every sheet the folder lies open on the desk. Round, eager headings over a sturdy slab that takes notes. For case reports, lost-pet posters, sightings logs and the invoice for the search.
colors:
  primary: "#58669a"
  on-primary: "#ffffff"
  secondary: "#24304f"
  on-secondary: "#ffffff"
  tertiary: "#bd6c2b"
  neutral: "#857b6a"
  surface: "#f9f4e6"
  on-surface: "#1d2029"
  surface-variant: "#f0e8d4"
  on-surface-variant: "#4d483d"
  outline: "#dccfb2"
  error: "#a3261b"
  band: "#e8c184"
  on-band: "#1b2a4a"
  dark:
    primary: "#e8c184"
    on-primary: "#131c35"
    secondary: "#9fb0ee"
    on-secondary: "#131c35"
    tertiary: "#e08a5a"
    neutral: "#8f96aa"
    surface: "#131c35"
    on-surface: "#ede6d6"
    surface-variant: "#1b2644"
    on-surface-variant: "#c3c5d0"
    outline: "#34405f"
    error: "#ff9b8a"
    band: "#24345c"
    on-band: "#f2e6cc"
typography:
  display-lg:
    fontFamily: Bikeshed Pet Detective Display, Trebuchet MS, sans-serif
    fontSize: 57px
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: -0.02em
  display-md:
    fontFamily: Bikeshed Pet Detective Display, Trebuchet MS, sans-serif
    fontSize: 48px
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: -0.018em
  display-sm:
    fontFamily: Bikeshed Pet Detective Display, Trebuchet MS, sans-serif
    fontSize: 40px
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: -0.015em
  headline-lg:
    fontFamily: Bikeshed Pet Detective Display, Trebuchet MS, sans-serif
    fontSize: 33px
    fontWeight: 700
    lineHeight: 1.16
    letterSpacing: -0.035em
  headline-md:
    fontFamily: Bikeshed Pet Detective Display, Trebuchet MS, sans-serif
    fontSize: 28px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.006em
  headline-sm:
    fontFamily: Bikeshed Pet Detective Display, Trebuchet MS, sans-serif
    fontSize: 23px
    fontWeight: 700
    lineHeight: 1.28
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Pet Detective Text, Georgia, serif
    fontSize: 19px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Pet Detective Text, Georgia, serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Pet Detective Text, Georgia, serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Pet Detective Text, Georgia, serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Pet Detective Text, Georgia, serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Pet Detective Text, Georgia, serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Pet Detective Text, Georgia, serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.03em
  label-md:
    fontFamily: Bikeshed Pet Detective Text, Georgia, serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.04em
  label-sm:
    fontFamily: Bikeshed Pet Detective Text, Georgia, serif
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.07em
  code-md:
    fontFamily: ui-monospace, monospace
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  code-sm:
    fontFamily: ui-monospace, monospace
    fontSize: 13px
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
  xl: 48px
motion:
  state-change:
    duration: 120ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 320ms
    timingFunction: cubic-bezier(0.2, 0.8, 0.2, 1)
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
    textColor: "{colors.secondary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: 4px
  status-done:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
    typography: "{typography.label-md}"
  highlight:
    backgroundColor: "{colors.band}"
    textColor: "{colors.on-band}"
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

**Purpose.** For the owners of a lost cat, dog or tortoise, and the neighbours helping look, reading what a pet-finding agency writes about the search: the case report sent each evening, the lost-pet poster taped to a lamp post, the log of every sighting and the invoice for the hours searched. An owner should open it and feel that somebody serious has opened a file on their pet, and that the somebody is fond of animals.

**Temperament.** Density 2, tempo 2, motion 1. A case report holds a timeline, a map's worth of street names and a few photographs; headings stand out without shouting, and a sheet slides out once as it arrives.

**Stance.** Marked: the manila of the case folder fills covers, title slides and mastheads, and lies open on the desk under every sheet; inside a page colour stays in links, figures and one button, on a cream file paper.

**Calling card.** The manila case folder. Every cover is the closed folder with its tab standing 36 px up from the top edge, slanted at the shoulders, carried by `--gradient-brand`, so a section slide's strip of it shows the notch the tab leaves; under every sheet the desk is the same folder lying open with its crease down the middle and its tab at the top, carried by `--gradient-surface`. A trail of paw prints walks out of a cover's corner in `--pattern`.

Pet Detective treats a missing cat with the gravity of a missing person and the warmth of the person who loves it. The file is real: a case number, the times of sightings, a description good enough to pick the right tabby out of three. The voice is gentle and dry, and the faces split the job the same way.

Two faces share the work. Bikeshed Pet Detective Display, a renamed subset of Grandstander, sets the headings: round, eager, slightly bouncy letters at 700 and 800, readable on a poster from across the street. Bikeshed Pet Detective Text, a renamed subset of Aleo, sets everything read: a slab with soft corners and a true italic, the kind of face a typed report was set in, and sturdy enough for street names at 14 px.

The sample logo is the case folder's tab, its shoulders slanted as the cover cuts them, standing on the folder's top edge, with one paw print knocked out of it. It carries no letters, so it never contradicts the name on a case report; an agency replaces it with its own.

## Colors

The palette is the office's: a manila folder, the navy of the ink and the detective's coat, and a ginger kept for charts.

- **Band, manila `#e8c184`, and on-band detective navy `#1b2a4a`:** every cover, title slide and masthead, at 8.4:1. By night the folder is a navy one, `#24345c`, with pale manila words `#f2e6cc`, so a cover never glares on a phone in the dark.
- **Primary, serge blue `#58669a`:** links, the main button, a figure, the first series of a chart: the detective's coat, a dusty navy that stays readable on cream at 5.1:1. By night the manila itself, `#e8c184`.
- **On-primary, white:** words on a serge button. By night the navy `#131c35`.
- **Secondary, detective navy `#24304f`:** a second button, "Found" and "Closed" marks, the second series of a chart. By night a periwinkle `#9fb0ee`.
- **Tertiary, ginger `#bd6c2b`:** a tabby's colour, for the third series of a chart only, at 3.6:1. By night `#e08a5a`.
- **Neutral `#857b6a`:** list markers, map pins in a diagram, chart axes.
- **Surface `#f9f4e6` and on-surface `#1d2029`:** a cream file paper and a navy-black ink. By night the navy `#131c35` and a warm white `#ede6d6`.
- **Surface-variant `#f0e8d4` and on-surface-variant `#4d483d`:** table headers, callouts and the desk round the folder; times, captions and small print. By night `#1b2644` and `#c3c5d0`.
- **Outline `#dccfb2`:** rules between log entries and round a field. By night `#34405f`.
- **Error `#a3261b`:** a missed deadline or a closed sighting line, always with the word. By night `#ff9b8a`.

For charts, use navy, serge blue and ginger in that order, then the neutral. They sit at three lightnesses, navy darkest, serge between and ginger lightest, and by night ginger lowest, periwinkle between and manila highest, so a chart of sightings by day reads without colour vision and on a greyscale printout. A quantity is a ramp of serge blue from the outline to the primary.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 14.8:1 | 13.6:1 |
| on-surface-variant on surface | 8.3:1 | 9.8:1 |
| primary on surface (links) | 5.1:1 | 10.0:1 |
| on-primary on primary | 5.6:1 | 10.0:1 |
| on-band on band | 8.4:1 | 9.9:1 |
| on-secondary on secondary | 13.0:1 | 8.0:1 |
| error on surface | 6.7:1 | 8.3:1 |

## Typography

Scale ratio 1.2, from a body size of 16 px: 13, 16, 19, 23, 28, 33, 40, 48 and 57 px. A minor third keeps a case report calm while a poster's headline still carries across a street.

- **Display, 57, 48 and 40 px:** a poster's "Lost", a cover's title, the hours searched. Grandstander at 800 and 700, leading 1.08 to 1.12, tracked in by 0.015 to 0.02 em.
- **Headline, 33, 28 and 23 px:** a slide's or a section's heading, Grandstander at 700, sentence case. The largest is tracked in by 0.035 em, because Grandstander's round letters set wide and a slide's title should keep to two lines.
- **Title, 19, 16 and 13 px:** Aleo at 700, for a sighting's time and place, a table's caption, a pet's name in a list.
- **Body, 19, 16 and 14 px:** Aleo at 400. 16 px at 1.6 is the reading size; 19 px for a slide's body and the lede of a report; 14 px for the sightings log and notes.
- **Label, 14, 13 and 12 px:** Aleo at 600, tracked 0.03 to 0.07 em, for field names on a case sheet: "Case no.", "Last seen", "Answers to".
- **Code, 14 and 13 px:** the reader's own monospace, for a microchip number or a tracking link.

Grandstander draws its hyphen as long as a dash, so its subset leaves the hyphen out and a case number such as WC-0118 in a heading takes a plain hyphen from the fallback face. Display figures are lining and proportional. Aleo has no tabular set: its figures run from 0.55 to 0.60 em wide, so a column of hours and amounts is set right-aligned, where every amount ends in its cents under the one above, and the digits before them may drift by a few hundredths of an em. In print, body is 10.5 pt and the smallest label 8 pt.

## Layout

A 12-column grid, 1120 px wide with 24 px gutters; prose keeps to about 66 characters a line. A case report opens with a block of fields (case number, pet, last seen, owner), then a timeline of sightings, newest first. A sheet for paper is US Letter with 0.75 in margins, set in one pair of size properties beside its `@page` rule; a poster is the same sheet with one photograph and one headline.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 48 px. Fields sit sm apart, sightings md apart, sections lg apart. On a phone at 320 px, margins fall to md and the display sizes step down one level.

## Elevation & Depth

By day a sheet lies on the folder: a hairline contact shade and a soft fall below it, from one light, in the navy ink. By night nothing casts a shadow; a sheet is lifted a step in lightness from the navy, with a pale hairline edge.

The **desk** is the folder lying open: the inside of its front cover a shade darker on the left, a pressed crease down the middle, the back cover on the right with its tab standing at the top, and the surface-variant showing round its edges on a wide screen. By night it is a navy folder with a crease of light. Print drops the shadows and the desk.

## Shapes

Small, worn corners, like a folder's: sm 3 px, md 6 px for buttons and fields, lg 10 px for cards and slides, full only for badges. Rules are 1 px hairlines in the outline colour.

The **pattern** is a trail of eight paw prints walking up and out of the top-right corner of a 1600 px tile, left and right feet in turn, every print opaque, the oldest a dark manila and each newer one a step nearer the navy, so the trail holds at a slide's half strength; kept above where a cover's figure card begins. There is no **ornament**: the folder and its tab are the card, and a cover carries no line under its title.

## Motion & Micro-interaction

Motion is a sheet slid out of the folder: a card, section or slide comes up from 10 px lower and fades in over 320 ms, once. Nothing else moves (`--motion-ambient` is `none`).

Interface feedback uses the motion tokens: state changes in 120 ms, a surface entering in 320 ms, one leaving in 180 ms. Print shows the page at rest, and a reader who asks for reduced motion sees none.

## Voice & Content Strategy

Pet Detective writes like an investigator who is also very fond of cats: precise about times and places, gentle with the owner, and dry about the pet's character. `VOICE.md` holds the detail:

- **Facts first:** when, where, who saw it, what was done.
- **Times:** 6:40 pm, Tuesday, March 10; streets by name, never "near the park".
- **The pet:** by name, with a description good enough to tell it from its neighbours.
- **Humour:** in the pet's habits and the case's names, never in the owner's worry or the bill.

## Components

- **Buttons:** serge `button-primary` and navy `button-secondary`, label-lg, md corners, 44 px high. One primary action a page: "Report a sighting".
- **Link:** serge blue, underlined. Manila by night.
- **Card:** the cream paper with `--shadow-2` and lg corners, for one sighting or one photograph.
- **Callout:** surface-variant with md corners, for what the owner should do tonight.
- **Table:** `table-header` in label-md on surface-variant, hairline rows, times and amounts right-aligned: the sightings log, the hours searched.
- **Divider:** the outline hairline between sightings.
- **Caption:** body-sm in on-surface-variant, under a photograph: where and when it was taken.
- **Badge:** label-sm in navy on surface-variant, full corners, for "Open" or "Found".
- **Status done:** label-md in navy, beside "Found" or "Paid".
- **Highlight:** label-md in navy on manila, a folder label, for "Latest sighting".
- **Icon:** neutral, line-drawn, at text size.
- **Error text:** brick red with what went wrong and what to do.
- **Code:** the reader's monospace on surface-variant, for a microchip number.

## Do's and Don'ts

- Do keep the manila for covers, title slides, posts, mastheads, the desk and the highlight label.
- Do give every sighting a time, a street and who saw it.
- Do describe the pet so a stranger could pick it out: colour, markings, collar, what it answers to.
- Do keep the paw prints in the cover's corner.
- Don't add a magnifying glass, a rubber stamp or a silhouette of a detective; the folder is the card.
- Don't set running text in Grandstander; it is for headings and figures.
- Don't joke about the owner's worry, the reward or the bill.
- Don't put a paw print beside every heading; one trail on the cover is enough.

## Decisions

- The cover is the case folder in manila `#e8c184` with navy words, because the first thing an owner should see is that a file has been opened on their pet (Purpose); manila is the colour of nothing else at work, and a pale cover with navy ink reads in a gallery as a folder on a desk.
- By night the folder is a navy one, `#24345c`, with pale manila words, because a manila slab would be the brightest thing on a phone at night, and an owner reads the evening report in the dark (D-17).
- The calling card is the folder itself: the closed folder with its tab cut into the cover's top edge in `--gradient-brand`, and the same folder lying open on the desk in `--gradient-surface`, so the invoice and every deck carry it as well as the cover; a section slide's strip of the band shows the notch the tab leaves.
- The tab stands 36 px deep on every cover, from a phone to a slide, and its shoulders slant, drawn with two conic gradients. Beside the tab shows the next folder in the drawer, a deeper manila `#d4a866` by day (navy words keep 6.5:1 on it) and `#1b2848` by night, so the cut never lays the page's colour under a word on a phone's amount box; the folder itself is one hue's own range, lighter at the top (D-15).
- The paw prints in `--pattern` walk up and out of the corner, above the figure card and never under words: the trail an investigator follows, kept to where the cover has room (D-51).
- Serge blue `#58669a` is the one accent, for links, the main button, a figure and the first chart series: the detective's coat, a dusty navy kept apart from the navies of other designs and at 5.1:1 on the cream. Its hue is shared with Office Party's cobalt; the two read apart at a glance by a manila folder and Grandstander against a magenta cover, confetti and Gluten.
- Navy `#24304f`, serge `#58669a` and ginger `#bd6c2b` sit at three lightnesses by day, and `#e08a5a`, `#9fb0ee` and `#e8c184` by night, so a chart of sightings reads without colour vision and on a greyscale printout (D-19).
- Grandstander over Aleo: round, eager headings that a neighbour reads from across the street on a poster, over a slab that reads as a typed report, with a true italic and bold so emphasis is never faked (D-20, D-29).
- The text face is only Aleo and the reader's own monospace stands in for code: an agency's papers hold a microchip number at most (D-20).
- `--shadow-1` to `--shadow-3` are paper on card: soft, from one light, in the navy ink by day, and hairline edges by night (D-41).
- `--gradient-accent` is the same folder with its tab at the other end, so a post in a feed is a case file too.
- `--ornament` is `none`: the folder carries the card, and a line under a title would only be one more underline.
- `--logo`, `--logo-on-primary` and `--logo-dark` give the folder's tab with a paw print knocked out of it, in navy for the paper and the manila cover and in manila for the night page and the navy cover. The tab is the agency's own object, the one every case starts with, and the paw print in it says whose case; the trail on the cover stays a separate thing, prints in a row, so the mark and the pattern never read as one shape (D-45).
- `--motion-enter` is one 320 ms slide out of the folder (motion 1), ending at rest; `--motion-ambient` is `none` (D-43, D-44).
- Waives D-28: Aleo draws no tabular figures; its figures run from 0.55 to 0.60 em. Amounts in a sightings log or an invoice are right-aligned and always carry their cents, so each total's last digits sit under the ones above; a lone figure is Grandstander, lining and proportional.
- Rejected: a noir case file, black covers with a spotlight and a typewriter face throughout. Atmospheric, but it frightens an owner who is already worried, and a monospace report is hard going on a phone.
- Rejected: a pastel pet-shop page, rounded pink cards with paw prints on every heading. Friendly, but it reads as a shop selling toys, not an agency that will find a cat by morning.
