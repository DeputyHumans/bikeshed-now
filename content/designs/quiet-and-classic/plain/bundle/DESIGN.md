---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Plain
description: The reader's own system fonts on a barely tinted page, a quiet grey slate and hairline rules, with nothing to download. For the reports, notes and updates a team reads once and acts on.
colors:
  primary: "#4a5269"
  on-primary: "#ffffff"
  secondary: "#7e8791"
  on-secondary: "#191e24"
  tertiary: "#357d5d"
  neutral: "#747b83"
  surface: "#f5f7fa"
  on-surface: "#191e24"
  surface-variant: "#ebedf2"
  on-surface-variant: "#505963"
  outline: "#b8bec5"
  error: "#ac312c"
  band: "#ebedf2"
  on-band: "#191e24"
  dark:
    primary: "#abb7d5"
    on-primary: "#14171c"
    secondary: "#d0d5d9"
    on-secondary: "#14171c"
    tertiary: "#549d7c"
    neutral: "#7b8187"
    surface: "#15181d"
    on-surface: "#e5e8ec"
    surface-variant: "#1e2227"
    on-surface-variant: "#aab2ba"
    outline: "#383e45"
    error: "#f29891"
    band: "#1e2227"
    on-band: "#e5e8ec"
typography:
  display-lg:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 40px
    fontWeight: 650
    lineHeight: 1.1
    letterSpacing: -0.025em
  display-md:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 33px
    fontWeight: 650
    lineHeight: 1.12
    letterSpacing: -0.02em
  display-sm:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 27.5px
    fontWeight: 650
    lineHeight: 1.15
    letterSpacing: -0.015em
  headline-lg:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 27.5px
    fontWeight: 650
    lineHeight: 1.2
    letterSpacing: -0.014em
  headline-md:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 23px
    fontWeight: 650
    lineHeight: 1.25
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 19px
    fontWeight: 650
    lineHeight: 1.3
    letterSpacing: -0.005em
  title-lg:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 19px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0em
  title-md:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 13.5px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0em
  body-lg:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  label-lg:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0.04em
  label-md:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0.04em
  label-sm:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.05em
  code-md:
    fontFamily: ui-monospace, monospace
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
rounded:
  sm: 0px
  md: 0px
  lg: 0px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 40px
motion:
  fast:
    duration: 0ms
    timingFunction: linear
  normal:
    duration: 0ms
    timingFunction: linear
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 12px
    height: 40px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 12px
    height: 40px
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
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 16px
  table-header:
    backgroundColor: "{colors.surface}"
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
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: 4px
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

**Purpose.** For a team reading the week's work: an agent's report, meeting notes, an update, an invoice. It downloads nothing, so it opens at once anywhere, offline, years from now. In the first second the reader should feel nothing stands between them and the words.

**Temperament.** Density 2, tempo 1, motion 0. A page that holds a fair amount, even steps of size, and nothing that moves.

**Stance.** Quiet: one grey slate in links, the odd action and the line under a title, and every other mark on the page a grey hairline or the ink itself. Even a cover is paper.

**Calling card.** Hairline rules and nothing else: every division on the page is a 1 px rule on square-cut paper, with no shadow, no box and no tint to help it, carried by `--rule-weight` in the outline colour and by `--ornament`, a hairline over the slate line under a title.

Plain is the design that gets out of the way. It sets every word in the fonts already on the reader's device (San Francisco on Apple devices, Segoe UI on Windows, Roboto on Android), so a page renders before anything could load and looks the same next year. The page is a barely tinted white, the ink a near-black with the same cool lean, and the only colour is a grey slate with a blue lean, quiet enough to sit beside a status word without arguing with it.

What it borrows from is the plainest working paper there is: a ruled notebook page and a typed status sheet, cut square, where lines do the organising and nothing is decorated. Its covers are the same paper, a shade darker, with a slate hairline along the foot, so a report's title slide looks like the first sheet of the report and not like an advertisement for it. It is the default when the content matters and the look should not be noticed. When a document must carry a brand, use the company's own design; when it must look printed and personal, Classic.

What is real and what is a stand-in: there is no real material here beyond the reader's own system faces. The sample logo, a loose-leaf sheet with its punched holes and margin line, is a placeholder with no letters, and the sample words are a made-up team's.

## Colors

- **Primary, slate `#4a5269`:** links, the one action a page asks for and the hairline under a title or along a cover's foot. The only colour on the page.
- **On-primary, white:** text on primary.
- **Secondary, steel grey `#7e8791`:** a second button, and the lightest of the first three series in a chart.
- **On-secondary, the ink:** text on steel grey.
- **Tertiary, green `#357d5d`:** done, on track, a positive change, always with the word.
- **Neutral `#747b83`:** list markers, icons and chart axes.
- **Surface `#f5f7fa` and on-surface `#191e24`:** a page tinted a breath towards the slate, and a near-black ink with the same lean, softer than black on white on a bright screen.
- **Surface-variant `#ebedf2` and on-surface-variant `#505963`:** code, a badge's fill and the desk a sheet lies on; dates, owners, captions and other secondary text in the second.
- **Outline `#b8bec5`:** the hairline. Dark enough to read at 1 px on any screen.
- **Error `#ac312c`:** blocked, overdue, a failed check, a negative figure, always with a word.
- **Band `#ebedf2` and on-band, the ink:** a cover, a title slide or a masthead is the raised paper with the ink on it and a slate hairline along its foot. Never a slab of colour.

The dark scheme keeps every role: a near-black `#15181d` page, `#e5e8ec` ink, a lighter slate `#abb7d5` for links, and hairlines in `#383e45`. The band stays dark by night, a step lifted to `#1e2227`, with light words and the light slate hairline along its foot. Print uses the light scheme.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 15.6:1 | 14.5:1 |
| on-surface-variant on surface | 6.6:1 | 8.3:1 |
| primary on surface (links) | 7.2:1 | 8.9:1 |
| on-primary on primary | 7.8:1 | 8.9:1 |
| on-secondary on secondary | 4.6:1 | 12.2:1 |
| on-band on band | 14.3:1 | 13.0:1 |
| error on surface | 6.1:1 | 8.2:1 |

**Charts** take, in order: slate `#4a5269`, steel grey `#7e8791`, green `#357d5d`, then muted ink `#505963` and amber `#966626`, each at 3.4:1 or more on the page. The first three step in lightness as well as hue (slate darkest at OKLCH 0.44, green at 0.53, steel grey lightest at 0.62), so they stay apart as bars side by side and in a greyscale print; label each series where it ends. By night they are the light slate, a pale grey `#d0d5d9` and a mid green `#549d7c`. Quantities use a ramp of the slate from `#ebedf2` to `#31363c`.

## Typography

The reader's system sans for everything, and the system monospace for code. No file is shipped, so the type renders at once and never shifts when a font arrives. Every system face has its own bold and italic, so emphasis is never faked.

Scale ratio 1.2, from 16 px body text: 13.5, 16, 19, 23, 27.5, 33 and 40 px.

- **Display, 40, 33 and 27.5 px at 650:** a cover, or the single number that is the point of a page. Rare. Tracked in by −0.015 to −0.025 em, set at 1.1 to 1.15.
- **Headline, 27.5, 23 and 19 px at 650:** a document's title and its two levels of section heading.
- **Title, 19, 16 and 13.5 px at 600:** a table's caption, an action item, a card's heading.
- **Body, 19, 16 and 14 px at 400:** 16 px at 1.6 is the reading size, kept to about 70 characters a line; 14 px for notes, footnotes and dense tables. Body text is never tracked.
- **Label, 14, 13 and 12 px at 600:** table headers, badges, owners and dates, tracked out by 0.04 to 0.05 em so small bold type stays open.

System faces vary a little by platform, so nothing depends on a particular face's widths. Not every system face sets tabular figures by default, so every column of numbers and every total uses `font-variant-numeric: tabular-nums`, and a lone figure is set lining and proportional. In print, 16 px body is 10.5 pt.

## Layout

A 4-point base with five steps: xs 4 px, sm 8 px, md 16 px, lg 24 px, xl 40 px. sm inside list items and table cells, md between paragraphs, lg before a section heading, xl between the major parts of a report.

The grid is a single column of about 680 px for prose, tables allowed the full width, with md margins on a phone. Lead with what the reader needs: the outcome or the decision first, the evidence after. Group by space first and a hairline second; a box is the last resort. On a phone at 320 px, wide tables scroll inside their own box.

## Elevation & Depth

None. Nothing in Plain casts a shadow, floats or glows, and all three shadow depths are `none`. A card and a code block are each told apart by one hairline or by space, never by depth; a sheet or a slide lies on the slightly darker desk (`surface-variant`) and is told apart by tone alone. Nothing changes between the screen, a dark page and paper.

## Shapes

Square. Every corner is cut at 0: cards, buttons, callouts, code and inputs, as paper is cut, and only a status badge keeps full round ends so it reads as a tag and not as a button. Tables and rules stay square. Rules are 1 px, solid, in the outline colour; a heavier rule, twice that, closes a table's head or an invoice's total. The ornament is the same grey hairline: under a title it sits above the slate line, a ruled sheet's first two lines, and as a section break it is one line with space above and below.

## Motion & Micro-interaction

None. Both durations are 0 ms and nothing enters, fades or moves, on screen, in print or under any setting. A state shows by its words and colour changing together, at once.

## Voice & Content Strategy

Plain writes the way a good colleague reports back: the outcome first, then the evidence, then what is needed. `VOICE.md` has the detail:

- **Tone:** neutral, direct and specific. No hype, and no hedging that adds nothing.
- **Structure:** lead with the result; one idea per paragraph; lists for anything parallel.
- **Evidence:** link the command, the file or the source for every claim of done.
- **Capitalization:** sentence case everywhere.
- **Numbers and dates:** digits; 2026-11-24 in tables, November 24, 2026 in prose; times with a time zone.
- **Status words:** Done, In progress, Blocked, Not started, used the same way every time.

## Components

- **Buttons:** slate `button-primary` with white words and steel grey `button-secondary` with ink words, 40 px high, label-lg, square corners. Rare in a document.
- **Link:** slate, body size, always underlined, since the slate sits close to the ink.
- **Card:** the page colour inside one 1 px hairline, square, for a person, an option or a summary figure. No shadow and no second edge.
- **Callout:** the page colour inside a hairline, square, for a decision, a blocker or a note the reader must not miss; its first word says which.
- **Table:** `table-header` in label-md over a hairline, hairline `divider` rules between rows, numbers right-aligned in tabular figures.
- **Divider:** the outline, 1 px.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** a status in label-sm on surface-variant with full round ends, the one rounded shape.
- **Status done:** label-md in green, beside the word.
- **Icon:** neutral, text-sized, only where it adds something.
- **Error text:** body-size text in error, with the reason and the next step.
- **Code:** system monospace on surface-variant, square.

## Do's and Don'ts

- Do put the outcome or the decision in the first paragraph.
- Do link evidence for anything called done.
- Do separate with space first and a hairline second.
- Do use tabular figures in columns of numbers.
- Do keep a cover on paper: the raised paper, the ink and a slate hairline along its foot.
- Don't add a font file; this design's point is that it needs none.
- Don't add a shadow, a ring, a tint behind a card, a gradient or a pattern; the hairline is all the structure it has.
- Don't round a corner, except a status badge's.
- Don't use colour as the only signal of status.
- Don't use more than one saturated colour on a page.
- Don't call anything done that has not been checked.

## Decisions

- Waives D-21: the text face is the reader's own system font stack, because Plain downloads nothing, so a page opens at once and offline, which is its Purpose.
- The ground is tinted a breath towards the slate (`#f5f7fa`) and the ink leans the same way (`#191e24`), so the page does not glare like black on white while staying as plain as a page can be.
- The accent is a grey slate of low chroma (0.04) rather than a bright link blue, because the Stance is quiet and the Purpose is that nothing gets in the way of the words; links stay underlined, and it keeps 7.2:1 as link text. It also keeps Plain apart from Bikeshed's violet, Classic's navy and Accessible's deep blue.
- The calling card is the hairline, carried by `--rule-weight` at 1 px in a mid grey (`#b8bec5`), because a ruled working page is the most familiar and least noticeable structure a reader has, and it holds the same on a phone, a dark page and paper.
- `--ornament` is the hairline itself (`graphics/hairline.svg`, and a dark twin), because a page that opens on its paper puts its ornament over the slate line under the title: there it is a grey hairline over a slate one, a ruled sheet's first two lines, and over a Markdown rule it falls on the rule and adds nothing.
- `--shadow-1` and `--shadow-2` are `none`, so a card's edge is one hairline and never a hairline doubled by a ring, and a sheet lies on its desk told apart by tone, as Elevation says.
- Corners are square, 0 at every size but a badge's, because a status sheet is cut square and Plain's first screen should be told from every rounded neighbour with its name covered.
- `band` is the raised paper `#ebedf2` with the ink on it, and `--gradient-brand` and `--gradient-accent` draw it with a 1 px slate hairline along the foot, because a slab of graphite contradicted the Purpose: a cover in Plain is the report's first sheet. By night the band is `#1e2227`, a step above the page with light words, so a dark cover stays dark (D-17).
- The three logo properties name the slate mark for the page and the pale band, and the light slate one for the dark page and the dark band. The mark is a loose-leaf sheet, cut square, with its three punched holes and the margin line, because the ruled notebook page is the material Plain borrows from; the earlier rounded square is gone.
- The secondary moves from a graphite nearly as dark as the slate to a steel grey `#7e8791` with ink words, and the green to `#357d5d`, so slate, green and grey step in lightness as well as hue and can be told apart as bars side by side (D-19).
- No pattern and `--motion-enter: none`, because the calling card is the hairline and nothing else, and the Temperament's motion is 0.
- The scale ratio is 1.2 from 16 px, because tempo 1 wants small, even steps of size.
- Rejected: a dark-ground design in the system monospace, like a terminal log, because it reads as software, and most of a team's notes are not about software.
- Rejected: an editorial direction with a downloaded serif and a two-column page, because a font to download breaks the Purpose of opening anywhere at once.
