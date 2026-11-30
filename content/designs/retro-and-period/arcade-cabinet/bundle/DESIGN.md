---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Arcade Cabinet
description: An arcade cabinet's violet marquee for covers, a pixel title, and pale printout paper lying on the cabinet's glass, fine scanlines on the desk behind every page. For the leaderboards, brackets, notices and invoices of an arcade corner.
colors:
  primary: "#a3129a"
  on-primary: "#ffffff"
  secondary: "#0b92a9"
  on-secondary: "#1b1822"
  tertiary: "#3d1a8c"
  neutral: "#8a8299"
  surface: "#f3effa"
  on-surface: "#1b1822"
  surface-variant: "#e9e3f3"
  on-surface-variant: "#574d6b"
  outline: "#d2c9e0"
  error: "#b42318"
  band: "#360d6f"
  on-band: "#f4efff"
  dark:
    primary: "#f07fe0"
    on-primary: "#170e27"
    secondary: "#86e2ee"
    on-secondary: "#170e27"
    tertiary: "#8a6ee6"
    neutral: "#7d7490"
    surface: "#170e27"
    on-surface: "#ece6f5"
    surface-variant: "#241a35"
    on-surface-variant: "#b8afc9"
    outline: "#3b3150"
    error: "#ff8f80"
    band: "#360d6f"
    on-band: "#f4efff"
typography:
  display-lg:
    fontFamily: Bikeshed Arcade Cabinet Display, sans-serif
    fontSize: 40px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.01em
  display-md:
    fontFamily: Bikeshed Arcade Cabinet Display, sans-serif
    fontSize: 33.2px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.01em
  display-sm:
    fontFamily: Bikeshed Arcade Cabinet Display, sans-serif
    fontSize: 27.6px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Arcade Cabinet Text, sans-serif
    fontSize: 23px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Bikeshed Arcade Cabinet Text, sans-serif
    fontSize: 19px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: 0em
  headline-sm:
    fontFamily: Bikeshed Arcade Cabinet Text, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Arcade Cabinet Text, sans-serif
    fontSize: 19px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Arcade Cabinet Text, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Arcade Cabinet Text, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Arcade Cabinet Text, sans-serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Arcade Cabinet Text, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Arcade Cabinet Text, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Arcade Cabinet Mono, ui-monospace, monospace
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.04em
  label-md:
    fontFamily: Bikeshed Arcade Cabinet Mono, ui-monospace, monospace
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.06em
  label-sm:
    fontFamily: Bikeshed Arcade Cabinet Mono, ui-monospace, monospace
    fontSize: 12px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.06em
  code-md:
    fontFamily: Bikeshed Arcade Cabinet Mono, ui-monospace, monospace
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
rounded:
  sm: 0px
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
  fast:
    duration: 160ms
    timingFunction: cubic-bezier(0.2, 0.8, 0.2, 1)
  normal:
    duration: 280ms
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
    backgroundColor: "{colors.tertiary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.sm}"
    padding: 4px
  score:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.display-sm}"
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

**Purpose.** For the players and regulars of an arcade corner, and whoever runs it: the leaderboard pinned up by the change machine, a tournament bracket, the notice on a cabinet that is out of order, and the invoice for a private tournament night. It should feel like a cabinet switching on.

**Temperament.** Density 2, tempo 3, motion 1. A page holds a full bracket or a forty-row leaderboard without crowding; the rhythm jumps, from a pixel title to plain text to a big score in one look; and a sheet arrives once, like a tube warming up, then stays still.

**Stance.** Immersed: covers, title slides and the page's first screen are the marquee's backlit violet, and by night the whole page is the cabinet in a dark room. By day a sheet is pale printout paper lying on the glass, with colour only in the title, the links and the leader's row, so it prints.

**Calling card.** The cabinet's screen. Every sheet and slide lies on its glass: fine dark scanlines every 3 px across the desk behind it, carried by `--gradient-surface`, pale lavender by day and lit violet by night, so an invoice or a bracket looks laid on a screen. On a cover, where lines across the whole ground would run under the words, the screen sits in the top right corner instead, small, with a lavender bezel: its high-score table ranked in bars that shorten row by row, crossed by the same scanlines, on every cover, title slide and social card, carried by `--pattern`.

Arcade Cabinet takes its look from the machine itself: the marquee lit from behind across the top, the bezel, the screen with its fine horizontal lines, the high-score table it shows between games, and the instruction card in square, plain letters beside the joystick. It is for the paper that collects round a few cabinets in a public room, where people read standing up and a line is either clear from a step away or ignored.

Three faces share the work, each with one job. Bikeshed Arcade Cabinet Display, a renamed subset of Jersey 10, is the cabinet's screen: a title built of square pixels, ten to a capital, narrow and heavy as the letters on a lit sign, and every score, price and closing line that is the point of a slide, as a cabinet shows them between games; nothing longer than a few lines. Bikeshed Arcade Cabinet Text, a renamed subset of Chakra Petch, sets everything read: headings, paragraphs, the parties on an invoice, the points on a slide, with a true italic and bold, in squared letters with their corners cut, like the labels on a cabinet's control panel. Bikeshed Arcade Cabinet Mono, a renamed subset of Space Mono, is the instruction card: labels, ids, dates in a column, and code.

The light scheme is paper first. A leaderboard, a notice or an invoice prints on a pale lavender ground with ink close to black and colour in a few strokes; the violet slab belongs to covers, decks and social cards, and to the dark scheme on screen. Use it for anything handed round a games room: a leaderboard, a bracket, house rules, an out-of-order notice, a tournament night's booking and its invoice, a season's results deck.

What is real and what is a stand-in: nothing here is a business's own material. The sample logo, an odd sock drawn as a game sprite, is a placeholder for a venue's own mark, and the high-score table on a cover's screen is decoration with no names or scores in it. High Score Laundromat, its prices and its tournament nights are made up.

## Colors

Colour is the marquee and a few strokes of neon on paper. A printed sheet still reads in black and white.

- **Primary, neon magenta `#a3129a`:** the cabinet's magenta, darkened until it holds 6:1 on the paper: links, the leader's row, the amount due, a chart's first series and every figure on a slide. Nothing else.
- **On-primary, white:** a label on a magenta button.
- **Secondary, screen cyan `#0b92a9`:** the cabinet's cyan, kept light enough that dark ink reads on it: a second button, a second series in a chart.
- **Tertiary, marquee violet `#3d1a8c`:** a badge such as Champion or Seed 1, and a third series.
- **Neutral `#8a8299`:** list markers and the dots between a name and a score.
- **Surface `#f3effa` and on-surface `#1b1822`:** printout paper with a faint violet tint, and an ink of the same hue, short of black.
- **Surface-variant `#e9e3f3` and on-surface-variant `#574d6b`:** a pale panel for an aside, a table's head; dates, captions and footers.
- **Outline `#d2c9e0`:** the rules between rows.
- **Error `#b42318`:** an error on screen, a red well apart from the magenta.
- **Band, marquee violet `#360d6f`, and on-band `#f4efff`:** the ground of every cover, title slide and the first screen, drawn from a lit `#4c1797` near the top left to `#2b0a5a` at its foot, all one violet, with a pale lavender that reads at 12.9:1.

By night the page is the cabinet in a dark room, `#170e27`, a violet so deep it reads as black beside the marquee, with ink at `#ece6f5`. The magenta lightens to `#f07fe0` and loses about a quarter of its strength, the cyan to `#86e2ee`, and a sheet is lifted to `#1e1730` with a faint lavender ring rather than a shadow. The band stays the same violet with the same pale words, so a cover is never the brightest thing in the room. Printing always uses the light scheme.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 15.4:1 | 15.2:1 |
| on-surface-variant on surface | 6.9:1 | 8.9:1 |
| primary on surface (links) | 6.0:1 | 7.8:1 |
| on-primary on primary | 6.8:1 | 7.8:1 |
| on-secondary on secondary | 4.8:1 | 12.5:1 |
| error on surface | 5.8:1 | 8.4:1 |
| on-band on band | 12.9:1 | 12.9:1 |

**Charts** take, in order: magenta `#a3129a`, cyan `#0b92a9`, violet `#3d1a8c`, then the grey `#574d6b`, each at 3.2:1 or more on the paper. They step in lightness as well as in hue (OKLCH 0.50, 0.61 and 0.35), so the three stay apart as bars side by side and in a black-and-white print; label each series directly. By night they step again: violet `#8a6ee6`, magenta `#f07fe0`, cyan `#86e2ee` (0.62, 0.75 and 0.86). Quantities use a ramp of the magenta from `#e9e3f3` to `#a3129a`.

## Typography

Scale ratio 1.2, from 16 px body text: 13, 16, 19, 23, 27.6, 33.2 and 40 px. In print the sizes are set in points: 16 px body is 10.5 pt and a 40 px title 26.25 pt.

- **Display, 40 px, the pixel face at 400:** the marquee. A cover's title, a document's name, a section number, a lone score on a slide. The face's glyphs are enlarged by 140 % within its em, so at 40 px its capitals stand as tall as a text face's would at 56 px and each of its pixels is exactly 3 px. Tracked in by 0.01 em, set at 1.1, and kept to a line or two.
- **Display, 33.2 and 27.6 px, the pixel face at 400:** a score, an amount due, a price, a slide's closing line or a short quote, standing as tall as 46 and 39 px of a text face. A figure wins by its heavy pixels and the magenta, and the face's own figures are proportional, so a 1 leaves no gap and its 0, 5 and 2 never read as O, S and Z.
- **Headline, 23, 19 and 16 px, the text face at 700:** a document's sections and a slide's title, tracked in a little at 23 px.
- **Title, 19, 16 and 13 px, the text face at 700:** a round, a heat, a player's name in a bracket; a small group inside them, and a party's name on a printed invoice.
- **Body, 19, 16 and 14 px at 400:** 16 px at 1.6 is the reading size of a notice or an invoice, kept under 75 characters a line; 14 px for rules in small print and footers; 19 px for a slide's points and a letter's opening paragraph.
- **Label, 14, 13 and 12 px, the mono at 700, tracked 0.04 to 0.06 em:** column heads, dates, ids, a table's ranks.

The text face's figures are proportional and it has no tabular set, so a column of money lines up on its right edge and its decimal point, every amount to two decimals; the mono's figures are tabular by construction. Lone figures in display sizes are set lining and proportional. Use the text face's true italic for a game's title and a foreign word. The text face draws its parentheses as square brackets, so they are left out of it and come from the reader's own sans, round, as a phone number's area code expects. Never set a paragraph in the pixel face, and never set it below 27.6 px on a page.

## Layout

Pages are US Letter sheets whose padding is the margin, 0.6 in or more on every side, on screen as on paper. The grid is one text column of up to 68 characters, or two equal columns with a lg gutter for a bracket's halves or an invoice's parties, the same on every sheet; a leaderboard is one table the full width of the column. A document longer than a sheet numbers each one in its footer, "2 / 3". Switching to A4 is one pair of properties in the document, as its `AGENTS.md` says.

Spacing is on a 4 px grid, as pixels are: xs 4 px between a name and its score, sm 8 px inside a row, md 16 px between rows of a bracket and between paragraphs, lg 24 px before a section, xl 40 px between a cover's title and its first section. Below the sheet's width the sheets become full-width pages; at 320 px a bracket's two halves stack.

## Elevation & Depth

By day a sheet lies on the glass with a soft shadow from one light above, tinted by the violet-black ink (`--shadow-2`), and that shadow is a card's only edge; `--shadow-1` is the faintest contact shade, `--shadow-3` lifts the one thing that floats. By night nothing casts a shadow: a sheet or a card is lifted to `#1e1730` and edged with a faint lavender ring, because a soft shadow on a dark ground is only a smear. Print drops them all, and the sheet is the page.

## Shapes

Corners are square or nearly, as pixels are: sm 0 px, md 2 px, lg 4 px, and full only for a small round marker. Rules are 1 px in the outline colour between rows, doubled under a table's head. There is no ornament: under a title on paper the page draws its own rule, and on a cover nothing sits under the title. Two shapes are drawn, each its own object: the mark, an odd sock on a grid of square pixels with its cuff, heel and toe in cyan; and the cover's small screen, a 4 px-cornered panel of marquee violet with a lavender bezel and its ranked table.

## Motion & Micro-interaction

One movement: a sheet, a card or a slide arrives in 280 ms, from a shade too bright and a hair short of its height to its own style, the way a tube warms up (`--motion-enter`, `bs-power-on`). It ends at full opacity with no transform and no filter, and nothing moves after it. Hover darkens a button by a step. With reduced motion and in print, everything stands still.

## Voice & Content Strategy

Arcade Cabinet writes as the person behind the change machine writes on a card taped to a cabinet: short, dry and exact about the facts. `VOICE.md` holds the detail:

- **Tone:** deadpan and friendly. The joke is in a name or a turn of phrase, never in a price, a date or a rule.
- **Game words where they are the right words:** player, round, bracket, high score, continue, out of order. Never "epic" or "level up" for things that are not games.
- **Capitalisation:** sentence case for headings and buttons. The pixel face may set a title in its own capitals; prose never shouts.
- **Figures:** digits always; scores with a thousands comma; money as $640.00; times as 7:00 pm.
- **Notices:** what is wrong, what still works, and when it will be fixed, in that order.

## Components

- **Buttons:** magenta `button-primary` with white words and cyan `button-secondary` with dark words, label-lg in the mono, md corners, 44 px tall.
- **Link:** magenta in the body size, underlined. In print, write the address out in full.
- **Card:** paper with lg corners and one edge, the soft shadow by day and the lavender ring by night, for a match result or a booking on screen.
- **Callout:** the pale panel with md corners, for house rules or a notice inside a longer page.
- **Table:** `table-header` in the mono at label-md on the pale panel, 1 px rows, figures right-aligned to the same number of decimals; the leader's row may take the magenta. Use one for every leaderboard.
- **Score:** display-sm in the pixel face, magenta, lining and proportional, for the one figure a card is about.
- **Divider:** the outline at 1 px.
- **Caption:** body-sm in on-surface-variant, for dates, places and small print.
- **Badge:** label-sm in white on the marquee violet, square corners, for a status such as Champion, Seed 1 or Out of order, always a word.
- **Icon:** neutral and small, beside a line at most.
- **Error text:** error, on screen only.
- **Code:** the mono on the pale panel, sm corners.

## Do's and Don'ts

- Do keep the pixel face to titles, names, section numbers, scores and a closing line, a few lines at most.
- Do put every column of figures in a table, right-aligned, so the scores and the money line up.
- Do let the violet slab live on covers, title slides and social cards; a page meant for paper stays on paper.
- Do write a notice as what is wrong, what still works and when it will be fixed.
- Do check a long name in a bracket and a forty-row leaderboard before sending a sheet.
- Don't set a paragraph in the pixel face, or the pixel face below 27.6 px on a page.
- Don't put a glow, a halo or a gradient behind a figure: neon is in the colour, not round it.
- Don't run the high-score table or the scanlines under words.
- Don't use colour as the only way to mark the leader or an out-of-order cabinet; give it a word or a badge.
- Don't joke about a price, a date or a rule.

## Decisions

- The ground by day is printout paper with a faint violet tint (`#f3effa`) and an ink of the same hue (`#1b1822`), because the Purpose's leaderboards, notices and invoices are printed and pinned up, and an immersed slab costs toner and breaks on paper (D-18); the slab is kept for covers, decks and the dark scheme.
- The band is marquee violet `#360d6f`, not black, because a cabinet's marquee is lit from behind and glows its colour in a dim room; it is the first thing a player sees from across the floor. `--gradient-brand` lights it from `#4c1797` near the top left, where the title sits, to `#2b0a5a` at its foot, every stop the same violet hue, so it is one colour's own range (D-15).
- `--gradient-accent`, a social card's ground, is the same marquee lit from the other side, so a card shared on its own still reads as the cabinet it came from.
- The accent is neon magenta, darkened to `#a3129a` to hold 6:1 on the paper, because magenta and cyan are the two colours a cabinet's screen is drawn in, and the one that leads is the one that marks the leader's row and the amount due.
- The secondary is screen cyan `#0b92a9` and the tertiary marquee violet `#3d1a8c`, at OKLCH lightness 0.61 and 0.35 beside the magenta's 0.50, so a chart's three series stay apart as bars side by side and in grey (D-19); the cyan carries dark words, because it is too light for white ones.
- The calling card is the cabinet's screen, because a games room's papers are read beside the screens they are about. `--gradient-surface` lays a 1 px line of violet at 10 % every 3 px over the pale desk, with the glass darkening a little towards its edges, so every invoice, bracket and slide lies on the glass and no word sits on a line; by night the same lines cross the marquee's violet spilling down from the top of a dark desk. The lines are fine and close, as a screen's are, and never broad bars or ruled groups.
- On covers the screen shrinks to the top right corner, because lines across a whole cover would run under its title (D-51). `--pattern` (`graphics/marquee.svg`) draws it as a small screen at x 1236 to 1580 and y 16 to 104 of a 1600 by 1000 tile, as far below the band's top edge as it sits in from its right: a panel of deep marquee violet `#2b0a5a` with 4 px corners and a 2 px lavender bezel, four rows ranked from the top, each a cyan rank, three blocks for initials and the score as a bar that shortens row by row so the rows read as a ranking, the leader's row in magenta, and dark scanlines every 3 px across the panel and nowhere else. It sits beside the logo, above the line where the page's figure card begins, and repeats without a seam. Nothing in it is a letter or a figure, so no words are baked into an image (D-77). It is opaque, bright on deep violet, so it holds at the half strength a title slide gives a pattern and on a 400 px thumbnail. The sock is the mark and never appears in the pattern, so a cover shows two objects from the cabinet's world, not one shape twice.
- The display face is Jersey 10, renamed Bikeshed Arcade Cabinet Display, at 40 px for a title and 33.2 and 27.6 px for scores and closing lines, because a title and a score built of square pixels are what tell a reader in one look which room the paper came from, and a score in the screen's own letters is how a cabinet shows one. It is narrow and heavy, as the letters on a lit sign are, so a tournament night's title of forty letters keeps to two lines on a slide. Its O and 0, S and 5, Z and 2 stay distinct, its figures are proportional, and it has a real lower case, so a closing line is never capitals by default.
- The display face's glyphs are enlarged by 140 % within its em, set in the font itself, because its capitals as drawn fill only about half the em: at any size a slide sets, a closing line or a quote would stand smaller than the words around it and wrap early inside measures counted in its narrow zero. Enlarged, its capitals fill the em as a text face's do, and a score stands taller than the heading above it. Its zero is also widened by half a pixel, from 525 to 560 of its units, because its zero is narrower than its own lower case, and a measure counted in zeros would otherwise hold fewer of its letters than of any text face's, breaking a closing line such as a booking's deadline one word early, with the date alone on the last line. Its hyphen is narrowed from six of its pixels to four, centred in an advance of 375 units, because as drawn it was nearly as wide as its n and an invoice number or a date range set in the pixel face, on a cover or a score line, read with dashes.
- The text face is Chakra Petch, renamed Bikeshed Arcade Cabinet Text, because everything else has to be read standing up, by the change machine or across a games room: its squared letters with cut corners are the lettering of a cabinet's control-panel labels, it has a true italic and bold, and it is narrow enough that a slide's points and title fit the slide and an invoice's addresses keep to one line. Market Stall's text face is its cousin from the same drawing office, but that one is the soft, open cut chosen for prices read from an aisle beside a chalkboard, and this one is the squared, chamfered cut set between pixel titles and a violet marquee, so the two never share a page's voice.
- The text face's parentheses are left out of its subset, so the reader's own sans draws them, because this face draws them as square brackets, and on a notice or an invoice "(555) 010-0142" has to read as a telephone number, not as a placeholder in brackets. Its zero keeps its own shape: it has no slashed or dotted form, and a zero borrowed from the mono or the pixel face would put a figure of another style in the middle of an id; it is narrower than its O, and in an id it sits among figures.
- Waives D-28: Chakra Petch has no tabular figures, so a column of amounts or scores lines up on its right edge and its decimal point, every amount to two decimals, rather than digit by digit; its squared, cut-corner figures are what make a price on a booking or a score on a leaderboard look like the cabinet's own lettering, which the Purpose ranks above a ledger's alignment, and a lone score or an amount due is set in the pixel face, whose figures are proportional by design.
- The mono is Space Mono, renamed Bikeshed Arcade Cabinet Mono, for labels, ids, dates in a column and code, because the small print on a cabinet's instruction card is set that way, which is the deliberate technical voice D-27 allows; it never sets a paragraph. Three families, each with one job (D-20).
- The scale ratio is 1.2 from 16 px, because the jump tempo 3 wants comes from the change of face, from a 23 px heading in plain text to scores and titles in pixels at 27.6 to 40 px that stand as tall as 39 to 56 px; the text sizes below step evenly, so a notice's headings read in order at a glance, and the largest size stays under 64 px for a one-page notice.
- `--shadow-1` to `--shadow-3` are soft and tinted by the ink, from one light above, on screen by day only, because a sheet on the glass is the picture the Purpose wants; print drops them.
- By night `--shadow-1` and `--shadow-2` are a faint lavender ring, `--shadow-3` the ring with a short dark fall, and `--surface-raised` is `#1e1730`, because a soft shadow on a dark ground reads as a smear and a raised sheet should be lighter than its desk (D-17).
- By night the band stays marquee violet with its pale words and the high-score table in its corner, because a cover that turns pale at night is the brightest thing in a dim room (D-17), and the cabinet is at its best in the dark.
- `--glow` is `none`, because neon on paper is a colour, not a halo, a halo halves the contrast of the words beside it and muddies in print (D-16).
- `--ornament` is `none`, because the screen is the calling card and a mark under every title would only be one more underline; on paper the page draws a 1 px rule under a title, and a cover carries the band, the pattern and the logo.
- `--rule-weight` is 1 px solid in the outline colour, the plain rule, because a leaderboard needs rows a reader can follow across and nothing more; it is not part of the calling card.
- `--display-case` is `none`, because the pixel face has its own lower case, mixed case reads faster at a distance than capitals, and a blanket uppercase breaks German and Turkish (D-65).
- `--motion-enter` is `bs-power-on`, 280 ms, opacity, a 3 % stretch and a brightness that settle to the element's own style, because motion 1 allows one arrival and a tube warming up is the cabinet's own; `--motion-ambient` is `none`, and nothing flickers or loops (D-43).
- The sample logo is an odd sock drawn as a game sprite on a grid of square pixels, its cuff, heel and toe in cyan, with a one-pixel ink outline on paper, because the lost sock is every laundromat's own and a sprite is every cabinet's; at 16 px and in a deck's footer it reads as a sock with a coloured cuff, not as an icon, and it shares no motif with another built-in (D-45). The three logo properties name it in magenta and cyan with an ink outline for the paper, in pale lavender and cyan for the violet band and the magenta, and in night magenta and pale cyan for the dark page.
- Corners are square or nearly (0, 2 and 4 px), because pixels are square and a cabinet's paperwork is cut straight.
- Rejected: a black cabinet with neon glowing round every heading and scanlines across every cover, because a near-black cover belongs to designs whose Purpose needs it, lines under a title run under its words, and a glow round text reads as generated and halves its contrast.
- Rejected: an all-pixel page, the pixel face for every heading and a monospace for every paragraph, because a monospace paragraph is too wide for a slide's points or an invoice's address column, and a page set entirely like a game is hard to read for long enough to settle a booking.
