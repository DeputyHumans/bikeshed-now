---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Sunday Supplement
description: A weekend food magazine on warm white paper. A big high-contrast headline and a drop cap in a bright ink blue open every feature, and a corner of the back page's crossword marks every cover. For recipe features, market reports, recipe letters and the subscription paperwork that goes with them.
colors:
  primary: "#1f5bc4"
  on-primary: "#ffffff"
  secondary: "#bb7d18"
  on-secondary: "#1c1e27"
  tertiary: "#1f4434"
  neutral: "#8a8478"
  surface: "#fbf6ee"
  on-surface: "#1c1e27"
  surface-variant: "#f3ecdf"
  on-surface-variant: "#575563"
  outline: "#ddd3c3"
  error: "#b3261e"
  band: "#16306e"
  on-band: "#fbf6ee"
  dark:
    primary: "#76a0f4"
    on-primary: "#1a1611"
    secondary: "#f3d08a"
    on-secondary: "#1a1611"
    tertiary: "#4f9a78"
    neutral: "#8d8678"
    surface: "#1a1611"
    on-surface: "#ece6da"
    surface-variant: "#25201a"
    on-surface-variant: "#b3aea3"
    outline: "#3d362c"
    error: "#f2a197"
    band: "#16306e"
    on-band: "#f3ede1"
typography:
  display-lg:
    fontFamily: Bikeshed Sunday Supplement Display, Georgia, serif
    fontSize: 51px
    fontWeight: 400
    lineHeight: 1.06
    letterSpacing: -0.022em
    fontFeature: '"lnum", "pnum"'
  display-md:
    fontFamily: Bikeshed Sunday Supplement Display, Georgia, serif
    fontSize: 42.5px
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: -0.018em
    fontFeature: '"lnum", "pnum"'
  display-sm:
    fontFamily: Bikeshed Sunday Supplement Display, Georgia, serif
    fontSize: 35px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.015em
    fontFeature: '"lnum", "pnum"'
  headline-lg:
    fontFamily: Bikeshed Sunday Supplement Display, Georgia, serif
    fontSize: 29.5px
    fontWeight: 400
    lineHeight: 1.14
    letterSpacing: -0.012em
    fontFeature: '"lnum", "pnum"'
  headline-md:
    fontFamily: Bikeshed Sunday Supplement Display, Georgia, serif
    fontSize: 24.5px
    fontWeight: 400
    lineHeight: 1.18
    letterSpacing: -0.008em
  headline-sm:
    fontFamily: Bikeshed Sunday Supplement Display, Georgia, serif
    fontSize: 20.5px
    fontWeight: 400
    lineHeight: 1.24
    letterSpacing: -0.004em
  title-lg:
    fontFamily: Bikeshed Sunday Supplement Text, Georgia, serif
    fontSize: 20.5px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: -0.004em
  title-md:
    fontFamily: Bikeshed Sunday Supplement Text, Georgia, serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Sunday Supplement Text, Georgia, serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Sunday Supplement Text, Georgia, serif
    fontSize: 20.5px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Sunday Supplement Text, Georgia, serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Sunday Supplement Text, Georgia, serif
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Sunday Supplement Text, Georgia, serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.03em
  label-md:
    fontFamily: Bikeshed Sunday Supplement Text, Georgia, serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.04em
  label-sm:
    fontFamily: Bikeshed Sunday Supplement Text, Georgia, serif
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.06em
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
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 48px
motion:
  state-change:
    duration: 120ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 320ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 14px
    height: 44px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 14px
    height: 44px
  link:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.body-md}"
  drop-cap:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.display-lg}"
  pull-quote:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.headline-md}"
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
    rounded: "{rounded.sm}"
    padding: 4px
  status-done:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.tertiary}"
    typography: "{typography.label-md}"
  highlight:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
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

**Purpose.** For home cooks reading a long recipe feature, a market report or a weekly recipe letter over a late breakfast, on a tablet propped against the bread bin or printed and splashed at the hob, and for the small food publishers who send them, with the subscription letters and invoices that go with them. It reads as if the weekend has begun: one headline three times the size of the column under it, a drop cap in ink blue, warm paper and nothing in a hurry.

**Temperament.** Density 2, tempo 2, motion 1. A page holds one feature with air around it; the eye drops hard from a headline three times the column's size to a calm, generous column, a drop cap and a wide pull quote break the long read, and a section settles into place once as it arrives.

**Stance.** Quiet: a page is warm paper, and the ink blue lives in type and rules: the drop cap, links, a pull quote, the hairline under a headline. A cover is the one solid of colour, the ink-blue band, by day and by night, with a corner of the back page's crossword at its top right.

**Calling card.** A drop cap opening every feature, carried by `--initial-letter: 2`: the first letter of the opening paragraph sunk two lines deep, cut from the headline face, Gloock (`--font-headline`), in the primary ink blue. It opens the lead on the design's first screen, the paragraph under a Markdown document's title and the design's printed page, and an HTML template draws it with `initial-letter: var(--initial-letter)` on its opening paragraph.

Sunday Supplement is the food magazine that comes folded inside the weekend paper: a feature that opens with a headline far bigger than anything on a weekday, a drop cap two lines deep, a pull quote that runs wider than the column, a recipe boxed in a pale tint, and a cover in solid ink blue with a corner of the crossword from its back page. The paper is a warm white, the ink a blue-black, and the one accent a bright royal ink blue, the colour of a fountain pen's ink on a cheque.

Two faces share the page. Bikeshed Sunday Supplement Display, a renamed subset of Gloock, sets headlines, pull quotes, a stat and the drop cap: a high-contrast display serif with hairline joins and heavy stems, built for size, so it is never used under 20 px. Bikeshed Sunday Supplement Text, a renamed subset of Source Serif 4 at its text optical size, sets everything that is read, with a true italic for book titles and ingredients' Latin names and a bold for a recipe's steps.

What is real and what is a stand-in: nothing here is anyone's own material. The sample logo, a corner of a crossword with its first square lit, is a placeholder that a publisher replaces with its masthead; The Weekend Pantry, its prices and its dates are made up.

## Colors

The palette is a printed magazine's: warm stock, a blue-black for the words, one bright ink for what matters and a turmeric from the recipe pages.

- **Primary, royal ink blue `#1f5bc4`:** links, the drop cap, a pull quote, a stat's figure, the hairline under a headline, the main action. By night `#76a0f4`.
- **On-primary, white:** text on a primary button. By night the night paper `#1a1611`.
- **Secondary, turmeric `#bb7d18`:** a highlight such as New this week, a chart's second series, a second action with ink on it. By night `#f3d08a`.
- **Tertiary, herb green `#1f4434`:** a third series in a chart, a recipe marked Tested. By night `#4f9a78`.
- **Neutral `#8a8478`:** list markers, rules in a chart, icons.
- **Surface `#fbf6ee` and on-surface `#1c1e27`:** a warm white page and a blue-black ink. By night a warm brown-black `#1a1611`, the same stock with the lamp off, and a warm `#ece6da`, kept short of white.
- **Surface-variant `#f3ecdf` and on-surface-variant `#575563`:** a recipe box, a table header, the page behind a sheet; standfirsts, captions, bylines and dates. By night `#25201a` and `#b3aea3`.
- **Outline `#ddd3c3`:** hairlines between rows and around a box. By night `#3d362c`. An input's border is drawn in on-surface-variant, which keeps 3:1 or more.
- **Error `#b3261e`:** an error on screen, always with the word. By night `#f2a197`.
- **Band `#16306e` and on-band `#fbf6ee`:** the cover. A solid ink blue a good deal deeper than the accent, so the bright blue of a link or a drop cap still stands out from it; by night the band stays the same deep blue, with warm white type, and never turns pale.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 15.4:1 | 14.5:1 |
| on-surface-variant on surface | 6.8:1 | 8.1:1 |
| primary on surface (links) | 5.8:1 | 7.0:1 |
| on-primary on primary | 6.3:1 | 7.0:1 |
| on-band on band | 11.6:1 | 10.7:1 |
| on-secondary on secondary | 4.8:1 | 12.2:1 |
| error on surface | 6.1:1 | 8.9:1 |

**Charts** take, in order: ink blue `#1f5bc4`, turmeric `#bb7d18`, herb green `#1f4434` and warm grey `#8a8478`, each at 3.2:1 or more on the paper. The first three sit far apart in lightness (herb green darkest, ink blue in the middle, turmeric lightest), so they stay apart as bars side by side and in a black-and-white print; the fourth is drawn dashed, and every series is labelled directly. A quantity is a ramp of the ink blue from `#e4e9f5` to `#1f5bc4`.

## Typography

Scale ratio 1.2, from a body size of 17 px: 14, 17, 20.5, 24.5, 29.5, 35, 42.5 and 51 px. Six steps separate the body from the largest headline, three times its size, which is what lets a feature's headline stand three times the column's size while the column under it stays calm; tempo 2 spends that jump once a page, never on every heading. The largest size stops at 51 px so a ten-letter word in Gloock still fits a phone's column whole.

- **Display, 51, 42.5 and 35 px, Gloock at 400:** a feature's or a cover's headline (51), a deck's statement and its figures (42.5), a stat or the amount due (35), and the drop cap, which takes the display face two lines deep. Leading 1.06 to 1.1, tracked in by 0.015 to 0.022 em, because a high-contrast face set loose at size looks unfinished. Figures are lining and proportional (`"lnum", "pnum"`), so a lone 1 leaves no gap and a 0 is never an O.
- **Headline, 29.5, 24.5 and 20.5 px, Gloock at 400:** a section's heading, the pull quote (24.5 px, wider than the column) and a recipe's name. Gloock has one weight; it needs no other.
- **Title, 20.5 and 17 px in the text face at 700, 14 px at 600:** a recipe's step heading, a box's title, a table's caption.
- **Body, 20.5, 17 and 15 px at 400:** 17 px at 1.55 is the reading size, about 66 characters a line; 20.5 px at 1.5 for the standfirst under a headline; 15 px for captions, credits and a dense table.
- **Label, 14, 13 and 12 px at 600, tracked 0.03 to 0.06 em:** a byline, a kicker such as Market report, a button, a table's column head.
- **Code, 14 px:** the reader's own monospace, for the rare conversion table set as code.

The text face's figures are tabular by default, so a price list and an invoice's column line up; Gloock's are proportional, so a stat on a slide sits tight. On paper, body is 11.25 pt and the smallest label 8 pt.

## Layout

A 12-column grid, 1120 px wide with 24 px gutters. A feature's column is six columns, about 66 characters; a pull quote breaks out to nine, and a recipe box takes four beside the column or the full six below it. A feature opens on the paper: headline, the primary hairline, standfirst, byline, then lg before the first paragraph and its drop cap. A cover is full width on the band: headline, standfirst and the mark, nothing under the headline, and the crossword corner at its top right. Decks are 16:9, one idea a slide. A sheet for paper is US Letter with 0.75 in margins, set in one pair of size properties beside its `@page` rule.

Spacing is a magazine's: xs 4 px, sm 8 px, md 16 px, lg 24 px, xl 48 px. The air is in the margins and around the pull quote, not between an invoice's columns, which keep a street address on one line. A headline sits sm above its standfirst and lg above the column; paragraphs are md apart; a pull quote takes xl above and below, so it reads as a pause. On a phone at 320 px the margins fall to md, the pull quote returns to the column's width, and a feature's headline steps down to 42.5 px.

## Elevation & Depth

Paper on a kitchen table, in morning light. A card or a sheet on screen casts a soft, ink-tinted shadow from one light above (`--shadow-2`); the faintest contact shade (`--shadow-1`) marks a slide's edge; `--shadow-3` lifts the one thing that floats. By night nothing casts a shadow: a raised card is the surface-variant, a step lighter than the page, with one faint warm edge. Print drops every shadow, and a box keeps its tint.

## Shapes

Corners are nearly square, as cut paper is: sm 2 px for badges and code, md 3 px for buttons, inputs and boxes, lg 4 px for cards and slides, full only for an avatar. Rules are 1 px hairlines, solid: in the outline colour between rows and around a box, and in the primary under a feature's headline, where a magazine runs its one rule.

There is no ornament: the drop cap is the one flourish a page needs. The **pattern** is a corner of the back page's crossword: five squares along the top and one fewer on each row down, open squares warm white, three blacked out in ink blue and one lit in turmeric, ruled in ink blue with a heavier frame along the two outer edges. It sits at the top right of a 1600 px tile and nowhere else, so a cover shows it in its corner, beside the mark and never under a headline, and on a phone it keeps to the corner beside the mark. By night its squares are faint and ruled in warm white, so it is never the brightest thing on a dark page.

## Motion & Micro-interaction

Motion is one settle. A section, card or slide arrives with `--motion-enter`: from 8 px below and transparent to its place in 320 ms, decelerating, and then nothing moves (`--motion-ambient` is `none`). Interface feedback takes 120 ms. Print shows the page at rest, and a reader who asks for reduced motion sees no entrance.

## Voice & Content Strategy

Sunday Supplement writes like a good weekend food writer: unhurried, specific, and fond of the reader's own kitchen. `VOICE.md` holds the detail:

- **Tone:** warm and exact. The pleasure is in the detail: what the tomato cost, how long the sauce takes.
- **Headlines:** sentence case, short, with a turn in them; never a question.
- **Standfirsts:** one sentence that says what the piece is and who it is for.
- **Recipes:** quantities in cups and grams, oven heat in °F and °C, steps that start with a verb.
- **Dates and money:** Saturday, March 14; $4.50 a pound.

## Components

- **Drop cap:** the first paragraph of a feature opens with its first letter in the display face (`--font-headline`), in the primary, two lines deep: `p.lede::first-letter { font-family: var(--font-headline); color: var(--color-primary); initial-letter: var(--initial-letter); margin-inline-end: var(--spacing-xs); }`. Where `initial-letter` is not supported, the letter floats at twice the body leading. Once per feature, never on a recipe's steps, and only on a letter of the Latin alphabet: a paragraph that opens with a figure, a quotation mark or another script has none.
- **Pull quote:** headline-md in the display face, in the primary, the full measure of the feature or wider, with a primary hairline above it. A line from the piece, never attributed to a reader.
- **Buttons:** ink-blue `button-primary` and turmeric `button-secondary` with ink on it, label-lg, md corners, 44 px high. One primary action a page.
- **Link:** ink blue in the body size, underlined. In print, the address is written out.
- **Card:** paper with lg corners and the paper shadow on screen; a hairline edge by night.
- **Callout:** the recipe box: surface-variant with md corners, a title-md heading, ingredients as a list and steps as a numbered list.
- **Table:** `table-header` in label-md on surface-variant, hairline rows, prices right-aligned in tabular figures.
- **Divider:** the outline hairline between parts; the primary hairline only under a feature's headline.
- **Caption:** body-sm in on-surface-variant, under a photograph, with the photographer's credit.
- **Badge:** label-sm in ink blue on surface-variant, sm corners, for Vegetarian or 30 minutes.
- **Status done:** label-md in herb green, beside Tested.
- **Highlight:** label-md in ink on turmeric, for New this week. Once a page.
- **Icon:** neutral, line-drawn, at text size.
- **Error text:** error colour with what failed and what to do.
- **Code:** monospace on surface-variant, sm corners.

## Do's and Don'ts

- Do open every feature with the two-line drop cap in the display face, and only a feature.
- Do give each page one big headline, three times the column's size; everything else steps down the scale.
- Do run a pull quote wider than the column, once or twice in a long read.
- Do keep the cover band a solid ink blue, by day and by night, with the crossword corner at its top right.
- Do set prices and quantities in the text face's tabular figures, and a stat in Gloock's proportional ones.
- Don't set Gloock under 20 px; its hairlines vanish and a small label in it looks broken.
- Don't put a drop cap on every paragraph, on a list or on a recipe's steps.
- Don't use the turmeric for text on the warm page; it is for highlights, a second action and charts.
- Don't set headlines in capitals or ask a question in one.
- Don't move the crossword corner from a cover's top right, and don't add a gradient across hues or a shadow by night.

## Decisions

- Waives D-83: the warm white is the stock of a printed weekend supplement, the paper the Purpose props against the bread bin and splashes at the hob, so its warmth is the paper's; the blue-black ink and the accent keep their own hues.
- The calling card is the drop cap, carried by `--initial-letter`, because the Purpose is a long weekend read and a drop cap is the oldest sign that one has begun. It is cut from the headline face, so the Gloock that sets a feature's headline also opens its first paragraph, in the primary ink blue. `--display-case` stays `none`, because a weekend magazine's headlines are in sentence case.
- The drop cap is two lines deep, not three, because the paragraph under a document's title runs two lines on a desk in most documents (a launch plan, a decision record, a weekly letter, an announcement), and a cap three lines deep would leave a hole under the last of them; on a phone the same paragraph runs four lines or more, and a two-line cap still sits cleanly in it.
- The Stance is quiet, so the page opens on warm paper with one big headline and the drop cap under it, which is the first second the Purpose asks for; ink blue lives in type and rules, and the one solid of colour is a cover's band, as in a magazine whose features are printed on uncoated stock and only its cover is a solid.
- Gloock, renamed Bikeshed Sunday Supplement Display, for headlines, pull quotes and the drop cap: its contrast between hairline and stem is what makes a headline read as a magazine's at 51 px, and its one weight keeps the display voice single (Temperament tempo 2: one big jump a page).
- Source Serif 4, renamed Bikeshed Sunday Supplement Text, at an optical size of 18, which suits the 17 to 20.5 px reading sizes, with its true italic and bold, for everything read: a serif with sturdy serifs and open counters reads for twenty minutes on a tablet or folded on paper, which a feature asks of its reader (Purpose); its tabular figures line up a price list (D-28). "Source" is a Reserved Font Name, so the family carries none of it.
- The paper is a warm white (`#fbf6ee`) and the ink a blue-black (`#1c1e27`), tinted toward the accent, so the page looks like magazine stock and never glares on a tablet at breakfast (D-13).
- The accent is a bright royal ink blue (`#1f5bc4`), lighter and more vivid than a navy, because the Purpose's first second is ink on warm paper and a navy would read as a bank's; it keeps the design clear of every other design's primary and ground by day (D-08).
- By night the paper is a warm brown-black (`#1a1611`), the same stock with the lamp off, rather than a blue-black, and the ink blue lifts to `#76a0f4`, about a fifth less saturated than by day, so a link and the drop cap still read as ink at 6.9:1 (D-17); the warm night also keeps the design clear of every other design's night (D-08).
- The band is a deep ink blue (`#16306e`), set apart from the primary so a cover is a solid of ink and a link's bright blue still shows against it; by night it stays deep with warm white type, so a cover is never the brightest thing in a dim room (D-17).
- Turmeric (`#bb7d18`) is the second colour, a food colour for a highlight, a second action and a chart's second series, with the ink on it at 4.8:1; herb green is the third. Each sits apart in lightness, so the three tell apart as bars in greyscale (D-19).
- The type scale is 1.2 from 17 px, because tempo 2 wants a big headline and an even column, and six steps give both. Body is 17 px with a 24 px gutter (lg), which reads for twenty minutes on a tablet and keeps an invoice's address and details on one line each, and the largest display stops at 51 px, under the 64 px cap, so a ten-letter word in Gloock fits a phone's column whole (D-23, D-24, D-64).
- `--gradient-brand` is a flat ink blue a shade deeper at its foot, one hue's range, the look of a heavy solid on cover stock (D-15); `--gradient-accent` is the brighter royal ink for a social post, still deep enough for warm white type at 7:1.
- `--gradient-surface` is the surface-variant, the warm tint a sheet sits on, and by night a step darker than the page.
- `--shadow-1` to `--shadow-3` are ink-tinted paper shadows from one light above by day, and a single faint edge by night, where depth is lightness (D-17, D-41).
- `--surface-raised` is the page by day and the surface-variant by night, so a card lifts by lightness after dark.
- `--ornament` is `none`: the drop cap is the one flourish a feature needs, a headline on paper takes a primary hairline under it, and a cover carries its band, its headline, the mark and the crossword corner.
- `--pattern` is a corner of the back page's crossword, the mark's own motif grown to a cover's corner, because a weekend supplement's cover is a solid of ink and its puzzle page is the one other thing every reader knows it by. All of its art sits in the tile's top right (x 1440 to 1600, y 0 to 160), so it never runs under a headline or a standfirst (D-51); by night it has its own file, faint squares ruled in warm white, so a dark cover keeps its corner without a bright block in it.
- The three logo properties give the crossword corner in deep ink blue on the page, and as a lit tile, open squares light and blacked-out squares deep blue, on the cover band (which stays deep in both schemes) and on the dark page, so the grid always reads as a crossword, never as its negative. The mark is drawn from the supplement's own back page (D-45).
- `--motion-enter` is one 320 ms settle from 8 px below, within the motion 1 of the Temperament, and `--motion-ambient` is `none` (D-42, D-43).
- Rejected: a newspaper-grey broadsheet, condensed sans headlines in black over many narrow columns, because it reads as Monday's news, not Saturday's, and its density fights a twenty-minute read.
- Rejected: a dark, glossy food magazine, cream type on near-black with full-bleed photographs, because it prints as slabs of toner, hides a recipe's quantities in dim light and is the look of a restaurant's menu rather than a reader's kitchen.
