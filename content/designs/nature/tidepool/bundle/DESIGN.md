---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Tidepool
description: A pink coral cover with a rock pool in its corner, round friendly headings over a warm sans, dulse plum for links and figures, on paper with the faintest tint of sea glass. For the walk bookings, species sheets and open-day letters a marine lab hands the public.
colors:
  primary: "#641b4e"
  on-primary: "#ecf9f5"
  secondary: "#d26d6e"
  on-secondary: "#14201f"
  tertiary: "#3f7a6b"
  on-tertiary: "#ecf9f5"
  neutral: "#788985"
  surface: "#ecf9f5"
  on-surface: "#1a2726"
  surface-variant: "#dfefe9"
  on-surface-variant: "#4a5c58"
  outline: "#cfe0da"
  error: "#a52a26"
  band: "#e68485"
  on-band: "#1a2726"
  dark:
    primary: "#f9bcd9"
    on-primary: "#0a1f1d"
    secondary: "#ef9a97"
    on-secondary: "#0a1f1d"
    tertiary: "#8fc4b5"
    on-tertiary: "#0a1f1d"
    neutral: "#7d8c89"
    surface: "#0a1f1d"
    on-surface: "#e6eeeb"
    surface-variant: "#142a27"
    on-surface-variant: "#aebdb9"
    outline: "#2a403c"
    error: "#ff9b8f"
    band: "#123c35"
    on-band: "#e6eeeb"
typography:
  display-lg:
    fontFamily: Bikeshed Tidepool Display, Helvetica Neue, Arial, sans-serif
    fontSize: 52px
    fontWeight: 500
    lineHeight: 1.08
    letterSpacing: -0.015em
  display-md:
    fontFamily: Bikeshed Tidepool Display, Helvetica Neue, Arial, sans-serif
    fontSize: 41.5px
    fontWeight: 500
    lineHeight: 1.1
    letterSpacing: -0.012em
  display-sm:
    fontFamily: Bikeshed Tidepool Display, Helvetica Neue, Arial, sans-serif
    fontSize: 33px
    fontWeight: 500
    lineHeight: 1.12
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Tidepool Display, Helvetica Neue, Arial, sans-serif
    fontSize: 26.5px
    fontWeight: 500
    lineHeight: 1.18
    letterSpacing: -0.005em
  headline-md:
    fontFamily: Bikeshed Tidepool Display, Helvetica Neue, Arial, sans-serif
    fontSize: 21.25px
    fontWeight: 500
    lineHeight: 1.25
    letterSpacing: 0em
  headline-sm:
    fontFamily: Bikeshed Tidepool Display, Helvetica Neue, Arial, sans-serif
    fontSize: 17px
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: 0.005em
  title-lg:
    fontFamily: Bikeshed Tidepool Display, Helvetica Neue, Arial, sans-serif
    fontSize: 21.25px
    fontWeight: 500
    lineHeight: 1.25
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Tidepool Text, Helvetica Neue, Arial, sans-serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Tidepool Text, Helvetica Neue, Arial, sans-serif
    fontSize: 13.6px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Tidepool Text, Helvetica Neue, Arial, sans-serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Tidepool Text, Helvetica Neue, Arial, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Tidepool Text, Helvetica Neue, Arial, sans-serif
    fontSize: 14.5px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Tidepool Text, Helvetica Neue, Arial, sans-serif
    fontSize: 14.5px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.02em
  label-md:
    fontFamily: Bikeshed Tidepool Text, Helvetica Neue, Arial, sans-serif
    fontSize: 13.5px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.03em
  label-sm:
    fontFamily: Bikeshed Tidepool Text, Helvetica Neue, Arial, sans-serif
    fontSize: 12px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.04em
  code-md:
    fontFamily: ui-monospace, monospace
    fontSize: 14.5px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
rounded:
  sm: 4px
  md: 10px
  lg: 16px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 40px
motion:
  fast:
    duration: 160ms
    timingFunction: cubic-bezier(0.2, 0.8, 0.3, 1)
  normal:
    duration: 320ms
    timingFunction: cubic-bezier(0.2, 0.8, 0.3, 1)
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
    rounded: "{rounded.full}"
    padding: 4px
  status-done:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.tertiary}"
    typography: "{typography.label-md}"
  chart-third:
    backgroundColor: "{colors.tertiary}"
    textColor: "{colors.on-tertiary}"
    typography: "{typography.label-sm}"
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

**Purpose.** For the papers a marine lab hands the public: a rock-pool walk's booking and its invoice, the species sheet a family carries onto the shore, and the open-day letter. Whoever opens one should feel what it is to crouch over a clear pool at low tide and see something move in it.

**Temperament.** Density 2, tempo 2, motion 1. A booking holds a date, a tide time and a short list; round headings step the eye along at a walker's pace; a sheet surfaces once as it opens and then keeps still.

**Stance.** Marked: pink coral fills a cover, a title slide and a booking's due panel; dulse plum carries links and figures; everything else is sea-glass-white paper and deep sea ink.

**Calling card.** The rock pool seen from above, cut by the top-right corner of every cover, title slide, social card and the page's first screen: clear sea-glass water in a rim of wet rock, a beadlet anemone open in it, two fronds of sea lettuce and two pebbles of sea glass, carried by `--pattern`. Under every sheet and slide the desk is the same shore, shallow water at the top fading into coral sand at the foot, with the pool cut by the corner in a lip of wet rock, carried by `--gradient-surface`. Small, as the mark, a frond of bladder wrack, carried by `--logo`.

Tidepool is the lab's public side: the paper a family is handed at the slipway, the booking that arrives by email, the letter that invites a town in for a day. It takes its look from what they find when the tide goes out: the pink of a beadlet anemone, the deep red-purple of dulse, the frosted green of sea glass, wet rock, sand, and water clear enough to read through.

Two faces share the page. Bikeshed Tidepool Display, a renamed subset of Fredoka at a single medium weight, sets titles, headings and lone figures: round, open and easy for a child to read over a parent's shoulder. Bikeshed Tidepool Text, a renamed subset of Livvic, sets everything read, with its true italic for species names and a bold for times and prices.

Use it for a walk booking and its invoice, a species identification sheet, a tide timetable for walks, an open-day letter or a volunteer's briefing. A lab's research reports and its funders' papers want a plainer design than this one.

What is real and what is a stand-in: nothing here is a lab's own material. The wrack mark, the rock pool and the pebbles are placeholders a lab replaces with its own logo and its own photographs of the shore; Saltmarsh Marine Lab, its walks and its prices are made up.

## Colors

The shore at low tide: coral pink and dulse on the rocks, frosted sea-glass teal in the water, sand underfoot.

- **Primary, dulse plum `#641b4e`:** links, the figure that matters, the first series of a chart, the primary button. The colour of dulse, the red seaweed of the lower shore, and of a beadlet anemone's column; dark enough for small type, plainly a colour beside the ink.
- **On-primary, sea-glass white `#ecf9f5`:** words on a plum button.
- **Secondary, coral `#d26d6e`:** the third series of a chart and a secondary button, with deep sea ink `#14201f` on it.
- **Tertiary, sea-glass teal `#3f7a6b`:** the second series of a chart, the mark on paper, and a quiet marker such as a paid booking. A frosted, greyed teal rather than an emerald, so plum and coral are the only saturated colours on a page.
- **Neutral `#788985`:** list markers and icons, at 3.4:1 on the paper.
- **Surface `#ecf9f5` and on-surface `#1a2726`:** paper with the faintest tint of sea glass, as if read through clear water, and a deep sea ink.
- **Surface-variant `#dfefe9` and on-surface-variant `#4a5c58`:** a deeper sea-glass for a table head, a callout or a booking line; captions, dates and footers.
- **Outline `#cfe0da`:** rules between rows and sections.
- **Error `#a52a26`:** a red darker than the coral, always with a word beside it.
- **Band, beadlet coral `#e68485`, and on-band `#1a2726`:** the ground of a cover, a title slide and the due panel on a phone, with deep sea ink on it.

In the dark scheme the paper becomes the water of a pool at dusk, `#0a1f1d`, the ink `#e6eeeb`, the plum lightens to a dulse pink `#f9bcd9` so links stay legible, and a sheet or a card is lifted to `#142a27` rather than shadowed. The band turns to the pool itself, deep green `#123c35` with light ink, because a pale coral slab would be the brightest thing in a dim room; the pool in its corner keeps the coral anemone, so a cover is still Tidepool by night. Printing always uses the light scheme.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 14.3:1 | 14.5:1 |
| on-surface-variant on surface | 6.6:1 | 8.8:1 |
| primary on surface (links) | 10.8:1 | 10.8:1 |
| primary on surface-variant | 9.8:1 | 9.5:1 |
| on-primary on primary | 10.8:1 | 10.8:1 |
| on-secondary on secondary | 4.9:1 | 7.9:1 |
| error on surface | 6.6:1 | 8.4:1 |
| on-band on band | 5.9:1 | 10.3:1 |

**Charts** take, in order: dulse plum `#641b4e`, sea-glass teal `#3f7a6b`, coral `#d26d6e`, then the grey `#4a5c58`, each at 3.1:1 or more on the paper. Plum, teal and coral differ in lightness as well as hue (OKLCH 0.36, 0.54 and 0.65), so they stay apart as bars side by side and in a black-and-white print; label each series directly. By night they run dulse pink `#f9bcd9`, light sea-glass teal `#8fc4b5` and light coral `#ef9a97`. Quantities use a ramp of the plum from `#f3dce8` to `#641b4e`.

## Typography

Scale ratio 1.25, from 17 px body text: 13.6, 17, 21.25, 26.5, 33, 41.5 and 52 px. In print the sizes are set in points: 17 px body is 11.25 pt, 14.5 px is 9.5 pt, and a 41.5 px figure is 27.5 pt.

- **Display, 52, 41.5 and 33 px, Fredoka at 500:** a cover's title, a lone figure such as a walk's price, an open-day headline. Once per page. Tracked in by −0.01 to −0.015 em and set at 1.08 to 1.12.
- **Headline, 26.5, 21.25 and 17 px, Fredoka at 500:** a document's title and its sections, such as "What to bring" or "Where we meet".
- **Title, 21.25 px Fredoka at 500, 17 px and 13.6 px Livvic at 700:** a species' common name, a line of a booking, a sub-group.
- **Body, 19, 17 and 14.5 px at 400:** 17 px at 1.55 for reading on a phone on the shore, kept under 75 characters a line; 14.5 px for notes and footers; 19 px for a letter's opening paragraph.
- **Label, 14.5, 13.5 and 12 px, Livvic at 700, tracked 0.02 to 0.04 em:** table heads, a due date, the line under a figure. In sentence case, not capitals.

Fredoka is used at 500 and no heavier, so its round letters read as friendly rather than as a toy; a figure in dulse plum at 1.3 times the slide heading beside it is plainly the thing to look at. Its figures are lining and proportional, so a lone 1 leaves no gap and a 0 never reads as an O. Livvic's figures are lining and tabular by default, so prices and tide times line up in a column without help. Use the italic for Latin species names: *Actinia equina*, beadlet anemone. Fredoka and Livvic's bold draw the hyphen as wide as a short dash, so their subsets leave it out and Helvetica Neue, or Arial, draws it: INV-2026-013 reads as one id at every weight.

## Layout

A sheet is a US Letter page whose padding is its margin, 0.6 in or more on every side. The grid is one text column with an optional side column a third as wide for times and prices, a lg gutter between them, the same on every sheet. A species sheet may use two equal columns of entries, each a common name, its Latin name in italic, and two lines on where to look. A booking keeps the date, the tide time and the meeting place together at the top, where a walker checks them on the way to the shore.

Spacing: xs 4 px between a name and its Latin name, sm 8 px between lines of an entry, md 16 px between entries and paragraphs, lg 24 px before a section heading, xl 40 px between a cover's title and what follows. At 320 px the side column folds under the main one, and every price stays on the line of its item.

## Elevation & Depth

By day a sheet lies on the shore like a card on wet sand: a soft shade below it from one light above, tinted with the deep sea ink (`--shadow-2`), and that shade is the card's only edge. `--shadow-1` is a faint contact shade; `--shadow-3` lifts the one thing that floats. By night nothing casts a shadow: a sheet or a card is lifted to `#142a27` and edged with one line of the outline colour. Print drops them all, and the sheet is the page.

## Shapes

Corners are rounded the way a pebble is: sm 4 px, md 10 px for buttons and callouts, lg 16 px for cards and the due panel, and full only for a small badge. Rules are 1 px in the outline colour.

There is no **ornament**: under a title the cover keeps its coral and the pool in its corner, and a section slide keeps its heading alone. The one large shape is the **rock pool** (`--pattern`), cut by the top edge of a 1600 by 1000 tile at its right: mid sea-glass water in an irregular rim of dark wet rock about 30 px deep, a beadlet anemone open in it, two fronds of sea lettuce rooted on the rim and two pebbles of sea glass, all at x 1264 or more and no lower than y 86 above the figure card, so it never sits under a word. Its strokes are opaque and dark against light, so the pool still reads at the half strength a deck gives it. Small, as the mark, a frond of bladder wrack with two of its air bladders: another thing from the same shore, never the pool itself.

## Motion & Micro-interaction

Motion 1: a sheet or a slide surfaces once as it opens, rising 8 px into place and fading in over 360 ms (`--motion-enter`), like something seen as the water clears. Buttons change colour in 160 ms. Nothing moves after that, and nothing moves at all for a reader who asks for reduced motion, or on paper.

## Voice & Content Strategy

Tidepool writes as a guide talks on the shore: warm, plain and exact about times, tides and money. `VOICE.md` holds the detail:

- **Tone:** friendly and practical. Children are among the readers, so sentences are short and words are everyday ones.
- **Times and tides:** a time and the tide it belongs to, every time: "Low tide is at 9:40; we meet at 9:15."
- **Names of animals:** the common name first, the Latin one after it in italic, once.
- **Care:** say how to look after what they find, as an instruction, never a lecture.
- **Capitalization:** sentence case for headings.
- **Money and dates:** US style, $22.00 and June 13.

## Components

- **Buttons:** dulse plum `button-primary` with sea-glass-white words, coral `button-secondary` with deep ink, label-lg, md corners, 44 px tall so a wet thumb can hit them.
- **Link:** plum in the body size, underlined. In print, write the address out in full.
- **Card:** paper with lg corners and one edge: the soft shade by day, a fine outline on the lifted card by night.
- **Callout:** the deeper sea-glass with md corners, for "Bring boots that can get wet" or a tide warning.
- **Table:** `table-header` in label-md on the deeper sea-glass, 1 px `divider` rules, tabular figures. A booking's lines, a tide table, a species list.
- **Divider:** the outline at 1 px between sections.
- **Caption:** body-sm in on-surface-variant, for photo credits and notes.
- **Badge:** label-sm in plum on the deeper sea-glass with full corners, for a status such as Booked or Two places left.
- **Status done:** label-md in sea-glass teal, for a paid booking, always with the word.
- **Chart third:** the sea-glass teal, for the second series of a chart, with its label beside it.
- **Icon:** neutral, small, beside a meeting place or a phone number at most.
- **Error text:** error, on screen only, with a word that says what went wrong.
- **Code:** monospace on the deeper sea-glass, sm corners, for a booking reference if it must be typed.

## Do's and Don'ts

- Do put the date, the low-tide time and the meeting place at the top of every booking.
- Do give each animal its common name first and its Latin name in italic after it.
- Do keep the rock pool in its corner and out from under every word.
- Do keep the coral for covers, title slides and the due panel; type and rules are ink and plum.
- Do check every booking on a phone at 390 px, where most of them are read.
- Don't set Fredoka heavier than 500, or set running text in it.
- Don't draw waves, ripples or starfish; the pool is seen from above and is still.
- Don't put a pattern or a photograph behind a price or a paragraph.
- Don't use colour alone for a status; write Booked, Paid or Cancelled beside it.
- Don't set body text below 14.5 px, or a label below 12 px.

## Decisions

- The band is beadlet coral `#e68485`, a pink coral rather than an orange one, because the Purpose's first sight is an anemone on wet rock, and a pink coral stands apart from every orange and red cover in the catalogue (D-08).
- By night the band is the pool's deep green `#123c35` with light ink, because a pale coral cover at night is the brightest thing in the room (D-17), and the pool's coral anemone in the corner still names the design.
- The primary is dulse plum `#641b4e`, because links, figures and the first bar of a chart need a colour that holds far more than 4.5:1 on pale paper and still reads as a colour beside the ink, and dulse, the red seaweed every rock-pool walk turns up, belongs to the same shore as the coral; plum and coral together are one family of reds from the rocks, and the catalogue's greens and bright reds are already taken (D-08). By night it lightens to a dulse pink `#f9bcd9`.
- The ground is sea-glass white `#ecf9f5`, paper with the faintest green tint, and the ink a deep sea ink `#1a2726`, both tinted toward the water rather than toward the plum, because the Purpose's pool is clear water, and a booking printed at home still reads as plain paper (D-13).
- The display face is Fredoka, renamed Bikeshed Tidepool Display, at a single weight of 500, because the readers include children reading over a parent's shoulder and its round, open letters are friendly without shouting; 500 and no heavier keeps it apart from the catalogue's heavy rounded faces, and one weight keeps the download small (D-20, D-30).
- The text face is Livvic, renamed Bikeshed Tidepool Text, with its true italic, bold and bold italic, because its soft humanist shapes match Fredoka's roundness while staying clear at 14.5 px on a phone, its figures line up for prices and tide times, and the italic carries Latin species names (D-20, D-28). The pair is new in the catalogue (D-08).
- The calling card is the rock pool seen from above, because a pool at low tide is the one thing every one of the lab's public papers is about, and seen from above it can sit in a corner without a single line running under a word (D-51). `--pattern` (`graphics/rock-pool.svg`) draws it cut by the top edge of a 1600 by 1000 tile at its right: sea-glass water from `#97d4c0` darkening to `#5fb39b` at the rim, so it stays water at half strength, in an irregular rim of dark wet rock `#4f3f3b`, about 30 px deep, with a sunlit lip `#8a7670`, a beadlet anemone with tentacles in `#d43f57` round a plum disc `#6a1640`, two fronds of sea lettuce in `#2e6b34` and `#3f7d38` rooted on the rim, and pebbles of sea glass in deep bottle green `#0f5a40` and frosted white `#e8f7f2`. Every part is opaque and set dark against light or light against dark, because a deck shows the pattern at half strength and mid tones over a mid band vanish there. Everything sits at x 1264 or more and no lower than y 86 above the figure card, so it stays clear of the first screen's card and of every title.
- `--pattern` by night (`graphics/rock-pool-dark.svg`) draws the same pool lighter than the deep green band, so it still reads at half strength there: rim `#8aa39d` and lip `#b4c8c2`, water `#45937e` to `#5aa892`, the anemone in `#f0899a` round `#b23a62`, sea lettuce in `#1f5a3e` and `#2a6b48`, pebbles `#0f3f30` and `#d8f2ea`, so the cover's device carries the design by night.
- `--gradient-surface`, the desk under every sheet and slide, is the shore: shallow sea-glass water `#d9eee5` at the top fading through `#e8f1e9` into coral sand `#f4dcd2` at the foot, with the pool cut by the top-right corner, its water `#cdece1` deepening to `#aedbcb` at the edge, held by a lip of wet rock `#b3a097` drawn as a second, offset ellipse, so the lip runs from about 6 px at its upper end to 26 px at its foot like a real rock edge rather than a ring. It sits in the invoice's first screen, beside the sheet's top-right corner, so the card reaches the invoice without touching the sheet, and it holds nothing else: no dots or discs. By night the water is `#122a26` fading into dark wet sand `#1f1918`, with the pool `#1d4c44` in a lip of `#3a4d49`.
- `--gradient-brand` is the coral band lit from the top left, `#ec918f` to `#dd7a7e`, one hue's own range, so a cover has the sheen of wet rock without a second hue under its title (D-15); the deep ink on it holds 5.3:1 at its darkest stop. By night it is the pool's green, `#17483f` to `#0e322c`.
- `--gradient-accent`, a social card's ground, is the shallow water: sea-glass `#b7e2d3` fading into coral sand `#f1cdc3`, both under 0.08 in chroma, so a card shared alone is the shore the walks are on, with the pool in its corner; by night the same water in deep green.
- `--ornament` is `none`, because the pool already carries the card on every cover, and a device under each title would be one more underline in a catalogue full of them; covers carry the band, the pattern and the logo, and nothing else.
- `--shadow-1` to `--shadow-3` are soft shades tinted with the deep sea ink, from one light above, on screen by day only (D-41); by night they are a fine line of the outline colour, because a shadow on a dark ground is a smear (D-17).
- `--surface-raised` is the page colour by day and `#142a27` by night, so a card is lifted by lightness in the dark scheme.
- `--motion-enter` is `bs-surface`, 360 ms, opacity and an 8 px rise ending at rest, because the Temperament allows motion 1 and a sheet surfacing as the water clears is the one movement the shore suggests (D-42, D-44).
- The sample logo is a frond of bladder wrack, forked twice, with two of its air bladders as lighter swellings on the stem and a branch, because wrack is what a walker's boots slip on and what a child lifts first, and nothing in the catalogue draws it (D-45); it is a different thing from the pool the pattern draws, so a cover never shows one motif twice. The bladders sit apart, never side by side, so the frond never reads as a face. `--logo` draws it in sea-glass teal `#3f7a6b` on paper, `--logo-on-primary` in deep sea ink for the coral band by day and in light sea-glass teal `#8fc4b5` for the deep green band by night, and `--logo-dark` in the same light teal for the dark page.
- The secondary is coral `#d26d6e`, light enough to carry deep ink and dark enough to hold 3.1:1 as a bar, and the tertiary a frosted sea-glass teal `#3f7a6b` rather than an emerald, so a letterhead has one saturated colour in its type (the plum) and the band's coral, and nothing else competes; plum, teal and coral step through lightness 0.36, 0.54 and 0.65 and stay apart in a chart and in grey (D-19).
- The hyphen is left out of the Fredoka subset and of Livvic's bold and bold italic, which draw it 0.42 and 0.44 em wide, so an invoice number or a phone number in a heading or a bold total never reads as words joined by dashes; both stacks go on to Helvetica Neue and then Arial, whose hyphens are short, before the generic sans (D-28, D-30).
- The scale ratio is 1.25 from 17 px, because tempo 2 wants a clear step from a heading to the text, and 17 px body reads on a phone held at arm's length on a bright shore (D-23, D-24).
- Rejected: an immersed deep-water design, a night-blue ground with glowing creatures, because the readers are families on a sunny shore and at home with a printer, and a dark ground prints as a slab of toner (D-18).
- Rejected: a naturalist's field-guide plate, an all-serif page on ivory with engraved species and a ruled grid, because a species sheet for children needs large round type rather than a book's, and a ruled survey book belongs to the field notebook, not the lab's public side.
