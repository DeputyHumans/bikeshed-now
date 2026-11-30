---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Desert Bloom
description: Sand paper and sage after rain, with one hedgehog-cactus magenta, heavy sunlit headings, and a mesa's banded cliff on every cover. For the week a desert retreat plans for its guests, from the schedule and the arrival letter to the booking and its invoice.
colors:
  primary: "#a535b0"
  on-primary: "#ffffff"
  secondary: "#3b5534"
  on-secondary: "#ffffff"
  tertiary: "#b97f2b"
  neutral: "#948b7b"
  surface: "#f6f1e4"
  on-surface: "#221d17"
  surface-variant: "#efe9dc"
  on-surface-variant: "#5e574c"
  outline: "#d4c9b5"
  error: "#9c3917"
  band: "#7c9477"
  on-band: "#141c14"
  dark:
    primary: "#c073b2"
    on-primary: "#1e1a16"
    secondary: "#bed6b7"
    on-secondary: "#1e1a16"
    tertiary: "#d7a365"
    neutral: "#8a8070"
    surface: "#1e1a16"
    on-surface: "#eee7da"
    surface-variant: "#2a2520"
    on-surface-variant: "#bbb3a6"
    outline: "#3b342d"
    error: "#f1aa92"
    band: "#2e3d25"
    on-band: "#efe6d4"
typography:
  display-lg:
    fontFamily: Bikeshed Desert Bloom Display, Verdana, sans-serif
    fontSize: 52px
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: -0.03em
  display-md:
    fontFamily: Bikeshed Desert Bloom Display, Verdana, sans-serif
    fontSize: 41.5px
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: -0.025em
  display-sm:
    fontFamily: Bikeshed Desert Bloom Display, Verdana, sans-serif
    fontSize: 33px
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Bikeshed Desert Bloom Display, Verdana, sans-serif
    fontSize: 33px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Bikeshed Desert Bloom Display, Verdana, sans-serif
    fontSize: 26.5px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.015em
  headline-sm:
    fontFamily: Bikeshed Desert Bloom Display, Verdana, sans-serif
    fontSize: 21px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: -0.01em
  title-lg:
    fontFamily: Bikeshed Desert Bloom Display, Verdana, sans-serif
    fontSize: 21px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: -0.005em
  title-md:
    fontFamily: Bikeshed Desert Bloom Display, Verdana, sans-serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Desert Bloom Display, Verdana, sans-serif
    fontSize: 13.5px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.02em
  body-lg:
    fontFamily: Bikeshed Desert Bloom Text, sans-serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Desert Bloom Text, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Desert Bloom Text, sans-serif
    fontSize: 14.5px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Desert Bloom Text, sans-serif
    fontSize: 14.5px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.04em
  label-md:
    fontFamily: Bikeshed Desert Bloom Text, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.06em
  label-sm:
    fontFamily: Bikeshed Desert Bloom Text, sans-serif
    fontSize: 12px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.06em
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
  state-change:
    duration: 160ms
    timingFunction: ease-out
  surface-enter:
    duration: 460ms
    timingFunction: cubic-bezier(0.2, 0.8, 0.2, 1)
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
    textColor: "{colors.on-surface}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: 4px
  status-open:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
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

**Purpose.** For the guests of a desert retreat during their week: the schedule of walks and classes, the letter that tells them how to arrive, and the booking with its invoice. A guest should sense the cool of early morning in dry country: the day is planned, the water is ready, and nobody is in a hurry.

**Temperament.** Density 2, tempo 2, motion 1. A page holds a week without crowding it; the eye is moved by heavy headings over open, even text, one strong step of size at a time; and the only motion is a sheet arriving once, like first light.

**Stance.** Marked: sage carries the covers and the head of the design's page, and the hedgehog-cactus magenta appears only in the figure that matters and in the mark; every page itself is ink on sand paper.

**Calling card.** Sandstone strata: a mesa and a butte, their cliffs cut into uneven beds of ochre, rose and sand under a dark cap, standing in the top right corner of every cover, title slide and social card, carried by `--pattern`; and the same beds laid as faint, irregular, level bands across the desk under every sheet and slide, with one thick ochre bed beside the head of the page, carried by `--gradient-surface`, so an invoice lies on banded rock.

Desert Bloom is the high desert in the days after rain: the sage of the plain, a cliff of layered sandstone in the morning sun, sand-coloured paper, and here and there one flower of a vivid magenta on a prickly pear or a hedgehog cactus. Its materials come from the place the guests have come to see, so the week's papers feel as if they belong to it.

Use it for what a retreat, a field school, a desert inn or a guided walking week sends its guests: the week's schedule, an arrival letter with directions and what to pack, a booking confirmation, an invoice, a map card, a note about the weather. For anything technical, Technical or Plain suit better.

Two faces share the page. Bikeshed Desert Bloom Display, a renamed subset of Epilogue, sets display, headlines and titles at 800 and 700, broad and square-shouldered, as type looks painted on a trailhead sign. Bikeshed Desert Bloom Text, a renamed subset of Reddit Sans, sets everything read, in regular, bold and a true italic: a plainer, narrower grotesque of the same open build, so a schedule's lines and an invoice's addresses keep their measure, with lining figures that are tabular in a table and proportional in a sentence.

What is real and what is a stand-in: nothing here is a person's own material. The sample logo is a prickly pear, a broad pad with a smaller pad at its shoulder and one magenta flower open on its rim, with no letters, so it never contradicts the retreat's name; a retreat replaces it with its own. Saguaro Springs Retreat, its casitas, prices and walks are made up.

## Colors

The page is sand paper and warm ink. Sage belongs to covers, the hedgehog-cactus magenta to the figure a guest came for, and sandstone (ochre, rose and sand) to the cliff and the desk.

- **Primary, hedgehog-cactus magenta `#a535b0`:** links, the amount due, the one figure on a slide, the bloom in the mark. Never a whole block.
- **On-primary, white:** text on a magenta button.
- **Secondary, deep sage `#3b5534`:** the second series in a chart, a secondary button, an open status; the plain's own green, a few steps darker than the cover.
- **Tertiary, ochre `#b97f2b`:** the third chart series and the sandstone in the drawings. Never text.
- **Neutral `#948b7b`:** list markers and the dots between a time and a place.
- **Surface `#f6f1e4` and on-surface `#221d17`:** sand paper with a little warmth, and a warm brown-black ink.
- **Surface-variant `#efe9dc` and on-surface-variant `#5e574c`:** a pale panel for a note or a table head; times, captions and footers.
- **Outline `#d4c9b5`:** the fine rules between rows and sections.
- **Error `#9c3917`:** a fired clay red for an error on screen, clear of the magenta.
- **Band, sage `#7c9477`, and on-band `#141c14`:** the cover, the deck's title slide and the head of the design's page, a light sage with near-black juniper type, because sage after rain is pale and the cover keeps that light.

In the dark scheme the paper becomes the desert at night, a warm `#1e1a16`, with ink `#eee7da`; the magenta lifts to `#c073b2` so a link still reads, a raised sheet or card steps up to `#25211b` instead of casting a shadow, and panels step further to `#2a2520`. The band becomes a deep sage `#2e3d25` with sand type `#efe6d4`, so a cover is never a pale slab in a dim room; its mesa keeps its colours and reads more strongly there. Printing always uses the light scheme.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 14.8:1 | 14.1:1 |
| on-surface-variant on surface | 6.3:1 | 8.3:1 |
| primary on surface (links) | 5.0:1 | 5.2:1 |
| primary on surface-variant | 4.6:1 | 4.6:1 |
| on-primary on primary | 5.6:1 | 5.2:1 |
| on-secondary on secondary | 8.3:1 | 11.1:1 |
| error on surface | 6.0:1 | 9.0:1 |
| on-band on band | 5.3:1 | 9.4:1 |

**Charts** take, in order: magenta `#a535b0`, deep sage `#3b5534`, ochre `#b97f2b`, then the ink grey `#5e574c`, each at 3:1 or more on the paper. Sage, magenta and ochre step from dark to light (OKLCH lightness 0.42, 0.54 and 0.64) as well as in hue, so they part as bars side by side and in a black-and-white print; label each series directly. By night they step the other way, from the magenta up: magenta `#c073b2`, ochre `#d7a365`, pale sage `#bed6b7` (lightness 0.66, 0.76 and 0.85). Quantities use a ramp of the magenta from `#efe9dc` to `#a535b0`.

## Typography

Scale ratio 1.25, from 17 px body text: 13.5, 17, 21, 26.5, 33, 41.5 and 52 px. In print the sizes are set in points: 17 px body is 11.25 pt, 14.5 px is 9.5 pt, and a 52 px title is 34.5 pt.

- **Display, 52, 41.5 and 33 px at 800, in the display face:** a cover's title, the amount due, a figure on a slide. Tracked in by −0.02 to −0.03 em and set at 1.05 to 1.1, so the heavy letters close up as they do on a painted sign.
- **Headline, 33, 26.5 and 21 px at 700:** a document's title and its sections: a day of the week, Arrival, What to pack.
- **Title, 21, 17 and 13.5 px at 700:** a walk or a class within a day, a time and a place beneath it, a small group heading.
- **Body, 19, 17 and 14.5 px at 400, in the text face:** 17 px at 1.6 is the reading size of a letter or a schedule, kept under 75 characters a line; 19 px for an arrival letter's opening paragraph; 14.5 px for notes, captions and the page footer. 17 px is also the smallest size at which an invoice keeps its two parties side by side; smaller, they go three across and the addresses break.
- **Label, 14.5, 13 and 12 px at 700 in the text face, tracked 0.04 to 0.06 em:** times in a schedule's margin, table heads, a small kicker such as a day's date.

Use the text face's true italic for the name of a trail, a plant or a book, and for a word in Spanish or another language; the display face has no italic and a heading needs none. Figures are lining: tabular in a table or a column of amounts, so they align, and proportional in a lone figure such as the amount due, so a 1 leaves no gap.

## Layout

A printed page is a US Letter sheet whose padding is its margin, 0.65 in or more on every side. The grid is one column of text with an optional side column a third as wide for times and places, with a lg gutter, the same on every sheet: a schedule sets each day as a heading, then its walks and classes as rows of time, what and where. A letter keeps its date, its greeting and its signature in their customary places. Switching to A4 is one pair of properties, as each template's `AGENTS.md` says.

Spacing: xs 4 px between a time and its place, sm 8 px between the lines of an entry, md 16 px between entries and paragraphs, lg 24 px before a day's heading, xl 40 px between the head of a letter and its body. On screen below the sheet's width, the sheets become full-width pages; at 320 px the side column folds under the main one.

## Elevation & Depth

On paper, none. On screen by day a sheet lies on the banded desk with a short, warm shadow from one light above (`--shadow-2`: a contact shade and a soft fall, tinted with umber, never grey), and that shadow is its only edge. `--shadow-1` is the faintest contact shade; `--shadow-3` lifts the one thing that floats. By night nothing casts a shadow: a sheet or a card is lifted to `#25211b` and edged with one faint sand-coloured line, its only edge. Print drops them all.

## Shapes

Corners are softly rounded, to suit a broad geometric face: sm 3 px, md 6 px, lg 10 px, and full only for a small round marker. Rules are fine and solid, 1 px (`--rule-weight`) in the outline colour between rows and twice that under a table's head and over its total.

There is no ornament: a break between days is space and a fine rule, and nothing sits under a title, because the strata already belong to the cover's corner and the desk. The one large drawing is the **mesa** (`--pattern`): a flat-topped mesa about 340 px wide, its cap broken back at one end, and a small butte beside it, their cliffs banded from the top in a dark umber cap, ochre, a thin rose bed, sand, rose and sand, outlined by a 2 px edge in the cap's umber so the form holds on the sage at the half strength a title slide gives it, the east face lit and the west face in a fifth of shade, standing on slopes of fallen sand that fade to nothing, all within the top 90 px of the tile's top right corner. Small, as the mark, the place gives way to its plant: a prickly pear with one flower.

## Motion & Micro-interaction

One movement: a sheet, a card or a slide rises 8 px into place and fades in over 460 ms, easing out, once (`--motion-enter`), as the desert comes up out of shadow at first light. State changes take 160 ms. Nothing loops and nothing moves under reduced motion or in print.

## Voice & Content Strategy

Desert Bloom writes as a good host writes to a guest who is about to arrive: warm, plain and exact about the things that matter in dry country, which are times, water, shade and the way in. `VOICE.md` holds the detail:

- **Tone:** unhurried and practical. Every instruction has a reason a guest can see ("before the rock warms").
- **Times:** 6:15 am, with the day; a schedule lists the time first, then what, then where.
- **Dates and money:** US style, March 14 and $1,280.00; every amount to two decimals.
- **Capitalization:** sentence case for headings; capitals only in the tracked labels.
- **Spelling:** British in prose; names of places and trails as their signs spell them.
- **Warnings:** said once, plainly, with what to do: heat, flash floods, closed trails.

## Components

- **Buttons:** magenta `button-primary` for the one action that matters (confirm a booking, pay the balance) and deep sage `button-secondary` beside it, label-lg, md corners, 44 px tall.
- **Link:** magenta in the body size, underlined. In print, write the address out in full.
- **Card:** sand paper with lg corners and one edge, the warm shadow by day and a faint sand line by night, for a day in a schedule or a casita on a booking page.
- **Callout:** the pale panel with md corners, for a note such as "Trails close at noon from June to August". Prints as plain text inside a fine rule.
- **Table:** `table-header` in label-md on the pale panel, fine `divider` rules, tabular figures; a schedule's rows are time, what and where.
- **Divider:** the outline at 1 px between rows; twice that under a table's head and over a total.
- **Caption:** body-sm in on-surface-variant, for times, places and notes.
- **Badge:** label-sm in ink on the pale panel with full corners, for a status such as Booked or Full.
- **Status open:** label-md in deep sage, always with its word, for a class with places left.
- **Icon:** neutral and small, beside a time or a place at most.
- **Error text:** the clay red, on screen only.
- **Code:** monospace on the pale panel, sm corners, for a booking code or a gate code.

## Do's and Don'ts

- Do put the time first in a schedule, then what, then where.
- Do keep the magenta to the figure that matters, links and the mark; one magenta thing per screen.
- Do let the mesa stand in a cover's top right corner beside the logo, and never under a word.
- Do keep every amount to two decimals, so a column of figures aligns on its decimal point.
- Do say once, plainly, what the heat or the weather means for a walk, and what to bring.
- Don't set the magenta as a block, a cover or a background.
- Don't draw a flower, a cactus or a sun under a heading; the cover's corner and the desk carry the place.
- Don't set body text below 14.5 px (9.5 pt).
- Don't use colour as the only way to show a class is full; say Full.
- Don't print the dark scheme or the desk's strata; paper takes the light sheet alone.

## Decisions

- The ground is sand paper (`#f6f1e4`) and the ink a warm brown-black (`#221d17`), so a schedule reads in morning sun without glare and still prints as plain paper (D-13).
- The cover is a light sage (`#7c9477`) with near-black juniper type (`#141c14`), because the Purpose's first second is the cool of early morning after rain, and sage after rain is pale; a deep cover would be evening, and a sand cover would be one more beige among the catalogue's paper covers.
- By night the cover is a deep sage (`#2e3d25`) with sand type, because a light cover is the brightest thing on a dark page (D-17); the mesa keeps its own colours there and carries the design by night.
- The one accent is a hedgehog-cactus magenta (`#a535b0`), the purple-magenta of the cups that open on the low cacti after rain, holding 5.0:1 on the paper and kept to links, the figure a guest came for and the bloom in the mark, because one flower on a whole hillside is what a guest remembers from a desert after rain. It leans purple rather than pink so it stays its own among the nature designs' accents.
- The display face is Epilogue, renamed Bikeshed Desert Bloom Display, at 800 and 700, because a week's schedule is read at a glance on a phone at a trailhead, and broad, square-shouldered headings carry from arm's length.
- The text face is Reddit Sans, renamed Bikeshed Desert Bloom Text, at 400 and 700 with its italic, because the Purpose's papers are lists of times and places and a letter, read on a phone at a trailhead: a grotesque of the same open build as the headings, but narrower, keeps a slide's points, an invoice's addresses and its totals on their lines where Epilogue's broad text would break them. Its figures are lining, tabular in tables and proportional alone (D-28), and its zero is a plain oval that never reads as code.
- The calling card is the sandstone strata, because layered rock is the one thing every desert walk passes and no other design carries. `--pattern` (`graphics/mesa.svg`) draws a mesa and a butte in the top right of a 1600 by 1000 tile, at x 1086 to 1590 and wholly above y 90, in opaque beds of umber, ochre, rose and sand with a 2 px umber edge, so it stands beside the logo and above every title, reads at the half strength a title slide gives it and at 400 px in a gallery, and ends before the hero's figure card begins.
- `--gradient-surface`, the desk under every sheet and slide, lays the same beds across it as faint level bands of ochre, rose and umber in two long repeats of 1180 and 960 px, so no bed recurs on one screen and they read as strata rather than stripes, and one thick ochre bed, 68 px deep, on a layer of its own beside the head of every sheet and slide, so the invoice's first screen shows it once; by night the beds are the same at lower strength on the night ground, and on paper the desk is not printed.
- `--gradient-brand` and `--gradient-accent` are the sage's own range, lighter at the top, so the dark type keeps at least its 5.3:1 against every stop (D-15).
- `--shadow-1` to `--shadow-3` are short and warm, tinted with umber, from one light above, on screen by day only (D-41); by night they become one faint sand line for a card's edge and a short dark fall for what floats, and `--surface-raised` lifts a sheet to `#25211b` (D-17).
- `--ornament` is `none`, because the cover's corner and the desk carry the strata, and a bloom or a flower under a heading would be one more underline in a catalogue full of them.
- `--glow`, `--backdrop` and `--display-case` are none: nothing glows or frosts in daylight, and headings keep the sentence case a host writes in.
- `--rule-weight` is 1 px and solid, the catalogue's quiet default, because the rules here only separate rows and are not the card.
- `--motion-enter` is one rise and fade of 460 ms (`bs-first-light`), ending at rest, because the Temperament allows one movement and a page that comes up out of shadow is the morning the Purpose names (D-42).
- The sample logo is a prickly pear, a broad pad with a smaller pad at its shoulder and one magenta flower open on its rim, because the bloom the design is named for grows on it, and at 16 px it still reads as a green pad with a magenta crown (D-45). Its four forms draw it in sage and magenta on the paper, in juniper and pale magenta on the sage cover, in pale sage on the night cover, and in pale sage and light magenta on the night page.
- The secondary is a deep sage (`#3b5534`) and the tertiary an ochre (`#b97f2b`), so magenta, sage and ochre differ in lightness as well as hue and stay apart as bars and in grey (D-19).
- The scale ratio is 1.25 from 17 px body, because tempo 2 wants clear steps from a heavy title to a day's heading to a walk, and a 17 px body prints at 11.25 pt, a comfortable size for a guest reading a printed schedule at breakfast; it is also the smallest size at which an invoice keeps its two parties side by side, so no address breaks.
- Rejected: a terracotta cover with a brush-script display face and a border of cacti, because it reads as a gift shop, not as the week's working papers, and a script heading costs the times and places their legibility.
- Rejected: an indigo night-sky ground with a fine serif and a scatter of stars, for evenings and stargazing, because the week's papers are read in morning light and printed, and a dark ground breaks on paper.
