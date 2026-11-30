---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Plain
description: The reader's own system fonts on a barely tinted page cut square, a grey slate, and every rule a dotted line like the perforation of a tear-off pad, with nothing to download. For the reports, notes and updates a team reads once and acts on.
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
  band: "#596378"
  on-band: "#ffffff"
  dark:
    primary: "#8d99b4"
    on-primary: "#14171c"
    secondary: "#d0d5d9"
    on-secondary: "#14171c"
    tertiary: "#7ecaa9"
    neutral: "#7b8187"
    surface: "#15181d"
    on-surface: "#e5e8ec"
    surface-variant: "#1e2227"
    on-surface-variant: "#aab2ba"
    outline: "#383e45"
    error: "#f29891"
    band: "#3e4862"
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

**Stance.** Quiet: one grey slate in links, the odd action and the line under a title, and every other mark on the page a dotted grey rule or the ink itself. Covers are the slate of the pad's backing board.

**Calling card.** The perforation of a tear-off pad: every rule on the page is a 1 px dotted line, carried by `--rule-style: dotted` at a `--rule-weight` of 1 px, and under a title or at a section break it is the perforation itself, a 240 px row of 4 px holes in the slate, carried by `--ornament`. The rows of a table, the edge of a card, the head and total of an invoice, a slide's tables, a section title and the foot of a cover all tear along it.

Plain is the design that gets out of the way. It sets every word in the fonts already on the reader's device (San Francisco on Apple devices, Segoe UI on Windows, Roboto on Android), so a page renders before anything could load and looks the same next year. The page is a barely tinted white, the ink a near-black with the same cool lean, and the only colour is a grey slate with a blue lean, quiet enough to sit beside a status word without arguing with it.

What it borrows from is the plainest working paper there is: the tear-off pad on a desk, its sheets cut square and perforated across the top, its backing board a dull slate. A report in Plain is a sheet torn off that pad: square corners, dotted rules where the pad is perforated, and nothing printed on it but the words. Its covers are the backing board, slate with one row of perforations across the foot. It is the default when the content matters and the look should not be noticed. When a document must carry a brand, use the company's own design; when it must look printed and personal, Classic.

What is real and what is a stand-in: there is no real material here beyond the reader's own system faces. The sample logo, a sheet torn from a pad with the tabs of its perforation along its top edge, is a placeholder with no letters, and the sample words are a made-up team's.

## Colors

- **Primary, slate `#4a5269`:** links, the one action a page asks for and the perforation under a title. The only colour on the page.
- **On-primary, white:** text on primary.
- **Secondary, steel grey `#7e8791`:** a second button, and the lightest of the first three series in a chart.
- **On-secondary, the ink:** text on steel grey.
- **Tertiary, green `#357d5d`:** done, on track, a positive change, always with the word.
- **Neutral `#747b83`:** list markers, icons and chart axes.
- **Surface `#f5f7fa` and on-surface `#191e24`:** a page tinted a breath towards the slate, and a near-black ink with the same lean, softer than black on white on a bright screen.
- **Surface-variant `#ebedf2` and on-surface-variant `#505963`:** code, a badge's fill and the desk a sheet lies on; dates, owners, captions and other secondary text in the second.
- **Outline `#b8bec5`:** the dotted rule. Dark enough that its dots read at 1 px on any screen.
- **Error `#ac312c`:** blocked, overdue, a failed check, a negative figure, always with a word.
- **Band, slate `#596378`, and on-band, white:** a cover, a title slide or a masthead is the pad's backing board, with white words at 6.0:1 and a row of white 4 px perforations on an 8 px pitch, 8 px above its foot.

The dark scheme keeps every role: a near-black `#15181d` page, `#e5e8ec` ink, a mid slate `#8d99b4` for links and hairlines in `#383e45`. The backing board stays a board by night, a deep slate `#3e4862` with light words, so a cover is never a pale slab on a dark page. Print uses the light scheme.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 15.6:1 | 14.5:1 |
| on-surface-variant on surface | 6.6:1 | 8.3:1 |
| primary on surface (links) | 7.2:1 | 6.2:1 |
| on-primary on primary | 7.8:1 | 6.3:1 |
| on-secondary on secondary | 4.6:1 | 12.2:1 |
| on-band on band | 6.0:1 | 7.4:1 |
| error on surface | 6.1:1 | 8.2:1 |

**Charts** take, in order: slate `#4a5269`, steel grey `#7e8791`, green `#357d5d`, then muted ink `#505963` and amber `#966626`, each at 3.4:1 or more on the page. The first three step in lightness as well as hue (slate darkest at OKLCH 0.44, green at 0.53, steel grey lightest at 0.62), so they stay apart as bars side by side and in a greyscale print; label each series where it ends. By night they are the mid slate, a pale grey `#d0d5d9` and a light green `#7ecaa9`, again a step apart in lightness. Quantities use a ramp of the slate from `#ebedf2` to `#31363c`.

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

The grid is a single column of about 680 px for prose, tables allowed the full width, with md margins on a phone. Lead with what the reader needs: the outcome or the decision first, the evidence after. Group by space first and a dotted rule second; a box is the last resort. On a phone at 320 px, wide tables scroll inside their own box.

## Elevation & Depth

None. Nothing in Plain casts a shadow, floats or glows, and all three shadow depths are `none`. A card and a code block are each told apart by one dotted edge or by space, never by depth; a sheet or a slide lies on the slightly darker desk (`surface-variant`) and is told apart by tone alone. Nothing changes between the screen, a dark page and paper.

## Shapes

Square. Every corner is cut at 0: cards, buttons, callouts, code and inputs, as a sheet torn from a pad is cut, and only a status badge keeps full round ends so it reads as a tag and not as a button. Every rule is 1 px dotted, in the outline colour between rows and round a card, and in the ink where a template doubles it to close a table's head or an invoice's total. The **ornament** is the perforation drawn larger: thirty 4 px holes on an 8 px pitch, 240 px long, in the slate, under a title and lying on the middle of a section break's dotted rule.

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
- **Card:** the page colour inside one dotted edge, square, for a person, an option or a summary figure. No shadow and no second edge.
- **Callout:** the page colour inside a dotted edge, square, for a decision, a blocker or a note the reader must not miss; its first word says which.
- **Table:** `table-header` in label-md over a dotted rule, dotted `divider` rules between rows, numbers right-aligned in tabular figures.
- **Divider:** the outline, 1 px dotted.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** a status in label-sm on surface-variant with full round ends, the one rounded shape.
- **Status done:** label-md in green, beside the word.
- **Icon:** neutral, text-sized, only where it adds something.
- **Error text:** body-size text in error, with the reason and the next step.
- **Code:** system monospace on surface-variant, square.

## Do's and Don'ts

- Do put the outcome or the decision in the first paragraph.
- Do link evidence for anything called done.
- Do separate with space first and a dotted rule second.
- Do use tabular figures in columns of numbers.
- Do keep a cover on the slate board, with its perforated foot.
- Don't add a font file; this design's point is that it needs none.
- Don't add a shadow, a ring, a tint behind a card or a pattern; the perforation is all the structure it has.
- Don't draw a solid rule; every rule is dotted.
- Don't round a corner, except a status badge's.
- Don't use colour as the only signal of status.
- Don't call anything done that has not been checked.

## Decisions

- Waives D-21: the text face is the reader's own system font stack, because Plain downloads nothing, so a page opens at once and offline, which is its Purpose.
- The ground is tinted a breath towards the slate (`#f5f7fa`) and the ink leans the same way (`#191e24`), so the page does not glare like black on white while staying as plain as a page can be.
- The accent is a grey slate of low chroma (0.04) rather than a bright link blue, because the Stance is quiet and the Purpose is that nothing gets in the way of the words; links stay underlined, and it keeps 7.2:1 as link text.
- The calling card is the perforation, `--rule-style: dotted` at a `--rule-weight` of 1 px, because a tear-off pad is the plainest working paper a team writes its week on, and a dotted rule is the one line in the catalogue nobody else draws. Every template reads the two properties, so it reaches the line under a title, a table's rows, a card's edge, an invoice's head and total, and a printed page, where a dotted line still prints as a line.
- `--ornament` is the perforation drawn larger, thirty 4 px holes on an 8 px pitch, 240 px long, in the slate (`graphics/perforation.svg`, and a mid-slate twin by night), because a 1 px dotted rule under a title reads as a faint grey line at a glance; holes the size of a pad's read as torn paper, on the first screen, under every section title of a deck and in the middle of a Markdown rule.
- `band` is the slate of the pad's backing board, `#596378` with white words at 6.0:1, and `--gradient-brand` and `--gradient-accent` draw a row of white 4 px perforations on an 8 px pitch 8 px above its foot, large enough to survive a 400 px thumbnail, so a title slide, a landing page and a social post each read as the board a report was torn from. By night the board is a deep slate `#3e4862` with light words (D-17).
- By night the primary is a mid slate `#8d99b4` on the near-black page, so links still read at 6.2:1 and Plain's night page is told apart from the other quiet designs' paler blues.
- `--shadow-1` and `--shadow-2` are `none`, so a card's edge is one dotted line and a sheet lies on its desk told apart by tone, as Elevation says.
- Corners are square, 0 at every size but a badge's, because a sheet torn from a pad is cut square.
- The three logo properties name a sheet torn from a pad, square-on, with the tabs of its perforation along its top edge, in slate for the page, in light slate for the dark page and in white for the slate board in either scheme, because the pad is the material Plain borrows from.
- The secondary is a steel grey `#7e8791` with ink words and the green `#357d5d`, so slate, green and grey step in lightness as well as hue and can be told apart as bars side by side (D-19).
- No pattern and `--motion-enter: none`, because the calling card is the perforation and nothing else, and the Temperament's motion is 0.
- The scale ratio is 1.2 from 16 px, because tempo 1 wants small, even steps of size.
- Rejected: a dark-ground design in the system monospace, like a terminal log, because it reads as software, and most of a team's notes are not about software.
- Rejected: an editorial direction with a downloaded serif and a two-column page, because a font to download breaks the Purpose of opening anywhere at once.
