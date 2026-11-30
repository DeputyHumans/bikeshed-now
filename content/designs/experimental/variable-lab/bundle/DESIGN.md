---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Variable Lab
description: One variable typeface pulled two ways. Every heading is set in its casual, brush-drawn setting and every line of reading in its plain, linear one, on a lab-white page under lab-orange covers. For a type club's season of talks, membership renewals, workshop bookings and specimen sheets.
colors:
  primary: "#aa4429"
  on-primary: "#ffffff"
  secondary: "#16339f"
  on-secondary: "#ffffff"
  tertiary: "#9f800c"
  neutral: "#7d7570"
  surface: "#e2eff9"
  on-surface: "#1f1915"
  surface-variant: "#d9e6f1"
  on-surface-variant: "#4e4640"
  outline: "#c2d0dc"
  error: "#b4183c"
  band: "#f46c38"
  on-band: "#1a0f0a"
  dark:
    primary: "#f27d2a"
    on-primary: "#17110e"
    secondary: "#418ad1"
    on-secondary: "#17110e"
    tertiary: "#e9cf6e"
    neutral: "#8f857e"
    surface: "#17110e"
    on-surface: "#f2ebe6"
    surface-variant: "#231b17"
    on-surface-variant: "#c7bbb3"
    outline: "#3d342e"
    error: "#ff8f9e"
    band: "#3a1a0c"
    on-band: "#ffe6d8"
typography:
  display-lg:
    fontFamily: Bikeshed Variable Lab Display, Verdana, sans-serif
    fontSize: 61px
    fontWeight: 800
    lineHeight: 1.06
    letterSpacing: -0.025em
  display-md:
    fontFamily: Bikeshed Variable Lab Display, Verdana, sans-serif
    fontSize: 49px
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: -0.03em
  display-sm:
    fontFamily: Bikeshed Variable Lab Display, Verdana, sans-serif
    fontSize: 39px
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: -0.03em
  headline-lg:
    fontFamily: Bikeshed Variable Lab Display, Verdana, sans-serif
    fontSize: 31px
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: -0.03em
  headline-md:
    fontFamily: Bikeshed Variable Lab Display, Verdana, sans-serif
    fontSize: 25px
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: -0.005em
  headline-sm:
    fontFamily: Bikeshed Variable Lab Display, Verdana, sans-serif
    fontSize: 20px
    fontWeight: 800
    lineHeight: 1.3
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Variable Lab Display, Verdana, sans-serif
    fontSize: 20px
    fontWeight: 800
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Variable Lab Text, Verdana, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Variable Lab Text, Verdana, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Variable Lab Text, Verdana, sans-serif
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Variable Lab Text, Verdana, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Variable Lab Text, Verdana, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Variable Lab Text, Verdana, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.04em
  label-md:
    fontFamily: Bikeshed Variable Lab Text, Verdana, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.04em
  label-sm:
    fontFamily: Bikeshed Variable Lab Text, Verdana, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.06em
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
  sm: 4px
  md: 10px
  lg: 16px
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
    duration: 280ms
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
    textColor: "{colors.primary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: 4px
  status-booked:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
    typography: "{typography.label-md}"
  highlight:
    backgroundColor: "{colors.tertiary}"
    textColor: "{colors.on-surface}"
    typography: "{typography.label-md}"
    rounded: "{rounded.sm}"
    padding: 4px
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

**Purpose.** For the members of a type club and the people who run it: the season of talks, the membership renewal and its invoice, a weekend workshop's booking and the specimen sheet each member is sent. Its headings should look as though the letters are enjoying themselves, while the date, room and fee beside them stay plain enough to act on without a second look.

**Temperament.** Density 2, tempo 3, motion 1. A page holds an ordinary amount; the eye is moved hard, from a heavy casual heading to plain linear text at reading size; one short step into place as a heading arrives, and nothing after.

**Stance.** Bold: lab orange carries whole covers, title slides and mastheads, with near-black words on it; inside a document the same orange, taken down to a rust dark enough to read and still plainly orange beside the ink, marks links, one action and the figure that matters, on a cool lab-white page, with a proofreader's blue as its second.

**Calling card.** The casual axis itself. Every heading is set in Recursive's casual setting, brush-drawn and heavy, over reading text in its linear setting, carried by the display face that `display-*`, `headline-*` and `title-lg` name. On every cover `--pattern` shows the axis outright: a waterfall of one letter drawn in outline, growing from linear to casual in five steps, in the cover's top right corner. On every letterhead `--logo` is the full stop at both ends of the axis, a crisp square and a brushed dab seated on the waterfall's baseline, and the desk behind an invoice carries that baseline alone, drawn across it by `--gradient-surface`; the invoice itself carries the card in its casual headings.

Variable Lab is one typeface pulled two ways. Recursive is a variable family with an axis that runs from a plain, linear sans to a casual one that looks drawn with a brush, and this design takes both ends of it: the casual end, at a heavy 800, for everything a reader looks at first, and the linear end for everything they read. The contrast between them is the design. Nothing else on the page competes with it: no ornament, no rule under a heading, no glow.

Two families carry the two settings, because a document asks for type by family and weight, not by axis: Bikeshed Variable Lab Display is Recursive pinned at casual and 800, and Bikeshed Variable Lab Text is Recursive pinned at linear from 400 to 700, with a true italic drawn from the family's own slant and cursive axes. Recursive's monospace axis stays at 0 everywhere.

The sample logo is the full stop at both ends of the axis, seated on the waterfall's baseline: in the linear setting Recursive's full stop is a small square with sharp corners, half the height of the other; in the casual one it is a dab laid down with a brush, pressed flat on the line and lifting off at its top right in a short tail the dry brush splits into strands. The two stand a hair apart, as a kerned pair does. It has no letters, so it never contradicts the name a club gives itself; a club replaces it with its own.

## Colors

The palette is a lab bench with a proof on it: a cool white surface, a warm near-black ink, one hot orange that the covers are made of and that the links are taken from, and the blue of a proofreader's pencil as the second colour.

- **Band, lab orange `#f46c38`, and on-band `#1a0f0a`:** the ground of every cover, title slide and masthead, with near-black words at 6.3:1. By night the band goes deep, `#3a1a0c`, with cream words `#ffe6d8` at 13.2:1, and the waterfall on it is drawn in the day's orange.
- **Primary, rust `#aa4429`:** links, the main action, a total, a slide's figure. The band's orange is too light to read as text on white, so the primary is the same hue taken down only as far as reading needs, 5.0:1 on the page, and kept 3.0:1 apart from the ink, so a figure under a heading reads as colour, not as more ink. By night it is the orange itself, `#f27d2a`, at 6.9:1.
- **On-primary, white:** words on the primary at 5.9:1. By night the night ink `#17110e`.
- **Secondary, proof blue `#16339f`:** a second action, a booked seat, the second series of a chart: the colour a proof is marked up in. By night `#418ad1`.
- **Tertiary, ochre `#9f800c`:** a chart's third series and the ground of a small New or Last seats tag, with ink on it. Never text. By night `#e9cf6e`.
- **Neutral `#7d7570`:** list markers, chart axes and icons.
- **Surface `#e2eff9` and on-surface `#1f1915`:** by day a cool, faintly blue lab white and an ink warmed towards the orange; by night a warm near-black `#17110e` and a pale `#f2ebe6`, short of white.
- **Surface-variant `#d9e6f1` and on-surface-variant `#4e4640`:** table headers, code and quiet panels; captions, dates and secondary text. By night `#231b17` and `#c7bbb3`.
- **Outline `#c2d0dc`:** hairlines between rows and the edge of an input. By night `#3d342e`.
- **Error `#b4183c`:** a crimson apart from the blue and the band's orange, always with the word. By night `#ff8f9e`.

For charts, use the rust, the proof blue and the ochre, then the neutral and a dashed line for a fifth series. By day they sit at three lightnesses, the blue darkest, the rust between and the ochre lightest; by night the blue is lowest, the orange between and the ochre highest, so bars side by side part on a greyscale printout and without colour vision. A quantity is a ramp from the outline colour to the primary, through the band's orange.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 14.9:1 | 15.9:1 |
| on-surface-variant on surface | 7.9:1 | 10.0:1 |
| primary on surface (links) | 5.0:1 | 6.9:1 |
| on-primary on primary | 5.9:1 | 6.9:1 |
| on-band on band | 6.3:1 | 13.2:1 |
| on-secondary on secondary | 10.5:1 | 5.2:1 |
| error on surface | 5.7:1 | 8.6:1 |

Every stop of the cover's gradient keeps at least 5.5:1 with the near-black words on it: its darkest stop is `#ec5f2c`.

## Typography

Scale ratio 1.25, from a body size of 16 px: 13, 16, 20, 25, 31, 39, 49 and 61 px. A major third, with every heading at 800 in the casual setting and every line of text at 400 in the linear one, gives the tempo the Temperament asks for: the jump from a heading to its first line is a change of size, weight and drawing at once.

- **Display, 61, 49 and 39 px:** a cover's title, a season's one line, the amount due. Casual at 800, leading 1.06 to 1.1, tracked in by 0.025 to 0.03 em, because a heavy face set loose looks unfinished.
- **Headline, 31, 25 and 20 px at 800:** a section's or a slide's heading, casual, the largest tracked in by 0.03 em and the others a little.
- **Title, 20 px casual at 800, then 16 and 13 px linear at 700:** a talk's title, then a field name or a table's caption.
- **Body, 20, 16 and 14 px at 400:** 16 px at 1.6 is the reading size; 20 px for a slide's body and a lede; 14 px for notes, sources and dense tables. Untracked.
- **Label, 14 and 13 px linear at 600, tracked 0.04 to 0.06 em, the smallest at 13 px because the face is set at 93% of its size:** buttons, table headers and the small kicker above a heading ("Talk 3 of 8").
- **Code, 14 and 13 px:** the reader's own monospace, for the rare file name or command.

The linear setting is about a tenth wider than most text faces, so the text family is set at 93% of its size through its `@font-face` and its word space is narrowed from 0.3 to 0.25 em: 16 px reads as other designs' 16 px does, and a two-column slide's points keep to their lines. Recursive's figures are one width by default, so a column of fees lines up with nothing asked of it; a lone figure, the amount due on an invoice or a statistic on a slide, is set proportional by the template, so no gap opens after a 1, and the nought is an oval narrower than the letter O. The hyphen keeps its own width, so an id such as INV-2026-013 or (555) 010-0142 reads as one word. In print, body is 10.5 pt and the smallest label 8 pt.

## Layout

A 12-column grid, 1120 px wide with 24 px gutters; prose keeps to about 66 characters a line, eight columns, which in this face is about 40 rem. A sheet for paper is US Letter with 0.75 in margins, set in one pair of size properties beside its `@page` rule; a deck is 16:9, one idea a slide.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 48 px. A heading sits on its first line with sm between, a section opens with lg above it, and the cover's title stands on the band with xl of orange round it. On a phone at 320 px, margins fall to md and display sizes step down one level.

## Elevation & Depth

Depth is plain and from one light above: three shadows in the warm ink at low strength, the card's being a soft drop with no ring. By night a card is lifted by lightness onto the surface-variant and edged by a single faint line; nothing casts a black shadow on a dark page.

The desk behind a sheet or a deck is the surface-variant by day and the surface by night, with the waterfall's 2 px baseline drawn right across it 176 px down, in a tint of the ink, and nothing else on it: the sheet's own casual headings carry the card. The line shows in the margins beside an invoice and under the first slide of a deck. Print drops every shadow and the desk.

## Shapes

Soft corners, as the casual drawing is soft: sm 4 px for code and tags, md 10 px for buttons, callouts and inputs, lg 16 px for cards and slides, full only for badges. Rules are 1 px hairlines in the outline colour, and a table's head and total take a 2 px rule in the ink.

The **pattern** is the waterfall: one letter, the lower-case a, drawn as an outline taken from the typeface itself at five settings of the casual axis, from fully linear at 52 px to fully casual at 124 px, standing on a 2 px baseline in the top right corner of a 1600 by 1000 tile, all of it above 110 px so it clears a hero's figure card. Each letter is filled with a pale tint and edged by a 5 px outline, the outer edge of the letter only, so no line runs inside a letter and the waterfall still reads where a deck shows it at half strength on a small cover. Everything else in the tile is empty, so on a cover it sits beside the logo and above the words, never under them. Variable Lab has no **ornament**: the headings are the device, and a mark under them would only compete.

## Motion & Micro-interaction

Motion is one short step: a heading, card or slide arrives with `--motion-enter`, from 6 px below and transparent to its place in 280 ms, easing out. Nothing loops, nothing moves after it lands, and `--motion-ambient` is `none`.

Interface feedback uses the motion tokens: state changes in 120 ms, a surface entering in 280 ms, one leaving in 180 ms. Print shows the page at rest, and a reader who asks for reduced motion sees no entrance at all.

## Voice & Content Strategy

Variable Lab writes like the secretary of a club that loves letters: exact about dates, rooms and fees, cheerful about the subject, and funny only in the names of things. `VOICE.md` holds the detail:

- **Tone:** keen and exact. The enthusiasm is for the letters; the facts are plain.
- **Dates and fees:** October 1, 2026, 7 pm; $240.00; a room and a floor for every meeting.
- **Headings:** sentence case, short, never in capitals.
- **Names:** talks and workshops get names with a joke in them ("Curves that behave"); the fee beside them never does.

## Components

- **Buttons:** rust `button-primary` and proof-blue `button-secondary`, label-lg, md corners, 44 px high. One primary action a page.
- **Link:** rust in the body size, underlined. The band's orange by night.
- **Card:** the raised surface with `--shadow-2`, lg corners. Up to three in a row on a slide.
- **Callout:** surface-variant with md corners, for a room change, a deadline or what to bring.
- **Table:** `table-header` in label-md on surface-variant, hairline rows, fees right-aligned in the text face's one-width figures.
- **Divider:** the outline hairline between parts.
- **Caption:** body-sm in on-surface-variant, for a source or a specimen's settings.
- **Badge:** label-sm in rust on surface-variant, full corners, for a talk's number or a membership year.
- **Status booked:** label-md in proof blue, beside Booked or Paid.
- **Highlight:** label-md in ink on ochre, sm corners, for New or Last seats.
- **Icon:** neutral, line-drawn, at text size.
- **Error text:** crimson, with what went wrong and what to do.
- **Code:** the reader's monospace on surface-variant, sm corners inline.

## Do's and Don'ts

- Do set every heading in the display face and every line of reading in the text face; the contrast between them is the design.
- Do keep the waterfall to covers, title slides and posts, in the top right corner beside the logo.
- Do check a deck by night: the cover goes deep and the waterfall turns orange on it.
- Do give every talk a date, a time, a room and a fee in figures.
- Don't set running text in the display face, or a heading in the text face.
- Don't add a monospace setting, an ornament under a heading, or a glow; the headings already carry the card.
- Don't set headings in capitals: the casual lower case is what a reader remembers.
- Don't put words on the ochre other than a one-word tag, or use the ochre as text.
- Don't say "seamless", "revolutionary" or "unlock"; say what a member gets and when.

## Decisions

- Ground: a cool, faintly blue lab white `#e2eff9` with an ink warmed towards the orange, `#1f1915`. A club's papers are read at length by members at home, so the page stays quiet, and against a cool ground the orange of the covers reads hotter than it would on cream (Purpose).
- Type: one family, Recursive, pulled to its two ends, because the club exists for letters and the clearest thing a design can show a type club is a typeface doing two jobs: casual and heavy for what is looked at first, linear for what is read (Purpose, tempo 3). Neither Recursive setting is on the overused or seasonal lists (D-21, D-22).
- Two families for one typeface: a document asks for type by family and weight, not by axis, so each setting is its own subset, the casual pinned at 800 and the linear kept from 400 to 700 with an italic drawn from the family's own slant and cursive axes, so emphasis is never faked (D-20, D-29). Display at one weight keeps the three files to 141 KB (D-30).
- The text family at 93% of its size, through `size-adjust`, with its word space narrowed to 0.25 em in the subset: the linear setting is about a tenth wider than most text faces, and at full size a slide with two columns of points ran into its foot. Scaling the face, rather than the tokens, keeps every size on the stated scale (D-23, D-24).
- Monospace axis at 0, and code in the reader's own monospace: a type club's papers hold the odd file name and no code, and the monospace setting is a terminal's voice, not a club's (D-27).
- Figures: Recursive's are one width by default, so fees in a table align with nothing asked of them (D-28); the subset keeps proportional figures, so a lone total or a slide's statistic has no gap after a 1. The face has no tabular feature to widen its hyphen, so an invoice number keeps its shape.
- Band: lab orange `#f46c38` with near-black words, because orange is the colour of a lab's warnings and of a club that wants to be noticed on a noticeboard, and black on it holds 6.3:1 where white would fail (Purpose, Stance bold).
- Night band: a deep burnt orange `#3a1a0c` with cream words, so a cover by night is not a light slab on a dark page; the waterfall on it is drawn in the day's orange, so the card stays on the night cover (D-17).
- Primary: rust `#aa4429`, the band's own hue taken down only as far as reading on the page needs, so links, the total and a slide's figure belong to the covers and stand 3.0:1 apart from the ink: a statistic under a slide's heading, both in the casual face at 800, wins by colour (Temperament tempo 3). By night the band's orange itself, which reads on the dark page. One accent, kept to links, one action and the figure that matters (D-14).
- Slide titles, statements and quotes are tracked in by 0.03 em, because the face's average letter is close to the width of its nought, the deck's measure, and set loose they would take a line more than other faces need.
- Secondary: proof blue `#16339f`, the colour a proof is marked up in, for a second action and a booked seat: a type club marks up proofs, and a deep cool blue beside the warm rust keeps the two apart without colour vision.
- Chart colours: proof blue, rust and ochre by day, light blue, orange and pale ochre by night, sit at three lightnesses in each scheme, so a season's attendance chart reads in grey on a printout (D-19). The ochre is never text, only a fill with ink on it.
- Error is crimson `#b4183c`, apart from the blue and the band's orange, so a refused booking never reads as a link or a cover (D-71).
- Calling card: the casual axis, carried by the display face on every heading, because the casual drawing is the one thing this typeface does that no other in the catalogue does; it reaches every document through `display-*`, `headline-*` and `title-lg` without any effect at all (D-05).
- `--pattern` is the waterfall of one letter in outline, growing from linear to casual in the top right corner of a 1600 px tile, drawn from the font's own outlines at five settings: a waterfall is how a type specimen shows a face, and here it shows the axis the design is built on. Each letter is a pale fill inside an ink outline on the orange cover, and an orange fill inside a lighter orange outline on the night one, opaque, so it holds at the half strength a title slide gives it; and it keeps to the corner, never under words (D-51).
- `--logo`, `--logo-on-primary` and `--logo-dark` give the two full stops, ink and orange on the page, ink and white on the orange cover, pale and orange by night and on the night cover. The full stop is the one form the casual axis changes most plainly, from a sharp square to a round dab, so the mark is the axis drawn with no letter in it, from the club's own typeface (D-45).
- `--gradient-surface` draws only the waterfall's 2 px baseline across the desk, the line every specimen's letters stand on. The invoice carries the card in its casual headings, its title, the amount due and the total, set in the display face; shapes drawn large on the desk read as a row of interface buttons, so the desk keeps to the one line the waterfall and the mark share.
- `--gradient-brand` and `--gradient-accent` are lab orange's own range, a little lighter at one corner, and by night the deep burnt orange's; one hue each (D-15).
- `--shadow-1` to `--shadow-3` come from one light, in the warm ink, never coloured; by night a single faint line edges a card lifted by lightness (D-17, D-41).
- `--surface-raised` is the page by day and the surface-variant by night; there is no frost and no backdrop, since nothing sits over moving content.
- `--glow` is `none` and `--ornament` is `none`: the headings are the card, and a second device under them would make two (D-05).
- `--rule-weight` is 1 px solid, the catalogue's plain line, named as no card.
- `--display-case` is `none`: the casual lower case is what the reader should remember, and capitals would hide it.
- `--motion-enter` is one 280 ms step into place and `--motion-ambient` is `none`: motion 1, and a document cannot pause anything that moves (D-42, D-43).
- Rejected: a specimen-sheet serif on cream card, old-style figures and a wide-tracked capital kicker over every heading. It is how type is shown in a museum, quiet and correct, and it hides the one thing a variable family can do.
- Rejected: an immersed dark "type lab" screen, near-black ground with the letters morphing in several neon colours and the monospace setting for labels. Striking for a moment, loud after it, poor on paper, and its monospace belongs to the terminal's voice.
