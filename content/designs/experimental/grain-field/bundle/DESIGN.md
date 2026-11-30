---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Grain Field
description: A narrow, quiet serif over a calm grotesque, dusk violet on paper warmed by the last of the light, and every cover a grey-mauve dusk with one copper glow low in its corner and film grain in the other. For the bookings, take sheets, edit notes and invoices a voice studio sends the people who record in it.
colors:
  primary: "#54356a"
  on-primary: "#fdf8f5"
  secondary: "#b2755d"
  on-secondary: "#1a1620"
  tertiary: "#456a89"
  on-tertiary: "#fdf8f5"
  neutral: "#87848e"
  surface: "#fdf4ef"
  on-surface: "#1e1b24"
  surface-variant: "#f3e8e5"
  on-surface-variant: "#5c5865"
  outline: "#ded1ce"
  error: "#a43c33"
  band: "#705991"
  on-band: "#fdf8f5"
  dark:
    primary: "#bc93d6"
    on-primary: "#16121b"
    secondary: "#eaae93"
    on-secondary: "#16121b"
    tertiary: "#6b89a9"
    on-tertiary: "#16121b"
    neutral: "#817e88"
    surface: "#16121b"
    on-surface: "#eae6ee"
    surface-variant: "#201c27"
    on-surface-variant: "#b8b1c1"
    outline: "#312b38"
    error: "#eba297"
    band: "#3b2f4b"
    on-band: "#f4eef5"
typography:
  display-lg:
    fontFamily: Bikeshed Grain Field Display, Georgia, serif
    fontSize: 52px
    fontWeight: 400
    lineHeight: 1.06
    letterSpacing: -0.012em
  display-md:
    fontFamily: Bikeshed Grain Field Display, Georgia, serif
    fontSize: 41.5px
    fontWeight: 600
    lineHeight: 1.08
    letterSpacing: -0.012em
  display-sm:
    fontFamily: Bikeshed Grain Field Display, Georgia, serif
    fontSize: 33px
    fontWeight: 500
    lineHeight: 1.1
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Grain Field Display, Georgia, serif
    fontSize: 33px
    fontWeight: 400
    lineHeight: 1.12
    letterSpacing: -0.006em
  headline-md:
    fontFamily: Bikeshed Grain Field Display, Georgia, serif
    fontSize: 26.5px
    fontWeight: 400
    lineHeight: 1.18
    letterSpacing: -0.003em
  headline-sm:
    fontFamily: Bikeshed Grain Field Display, Georgia, serif
    fontSize: 21.25px
    fontWeight: 400
    lineHeight: 1.25
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Grain Field Text, Helvetica Neue, Arial, sans-serif
    fontSize: 21.25px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Grain Field Text, Helvetica Neue, Arial, sans-serif
    fontSize: 17px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Grain Field Text, Helvetica Neue, Arial, sans-serif
    fontSize: 13.5px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Grain Field Text, Helvetica Neue, Arial, sans-serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Grain Field Text, Helvetica Neue, Arial, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Grain Field Text, Helvetica Neue, Arial, sans-serif
    fontSize: 14.5px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Grain Field Text, Helvetica Neue, Arial, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.04em
  label-md:
    fontFamily: Bikeshed Grain Field Text, Helvetica Neue, Arial, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.05em
  label-sm:
    fontFamily: Bikeshed Grain Field Text, Helvetica Neue, Arial, sans-serif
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
  md: 4px
  lg: 6px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 32px
  xl: 56px
motion:
  fast:
    duration: 160ms
    timingFunction: cubic-bezier(0.25, 1, 0.5, 1)
  normal:
    duration: 420ms
    timingFunction: cubic-bezier(0.25, 1, 0.5, 1)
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
    padding: 32px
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

**Purpose.** For podcasters, voice actors and audiobook narrators who book a quiet room by the hour, and for the engineer who sends them its papers: the session booking, the take sheet, the edit notes and the studio invoice. The first thing a reader should feel is the hush of an evening session, a room gone dim and still, with every booked hour and every take accounted for.

**Temperament.** Density 1, tempo 2, motion 1. Few things to a page and plenty of air round them; one large, narrow serif against small, steady sans, so the eye goes from a title to its figure and stops there; one fade as a page arrives, and nothing after it.

**Stance.** Marked: colour in a few blocks, the dusk on every cover, title slide and the page's first screen, and the session total; inside a document, dusk violet only in links, figures and the first series of a chart, on paper warmed by the last of the light.

**Calling card.** The dusk: every cover, title slide, closing slide and the page's first screen is a grey-mauve evening sky, deeper overhead, with one copper glow low in its bottom right where the sun has just gone down, carried by `--gradient-brand`, and by `--gradient-accent` on a social card; the same evening lies on the desk under every sheet, lavender at its head and a peach sunset rising beside the sheet's right edge a screen down, carried by `--gradient-surface`, so an invoice or a take sheet sits in the same light from its first screen. Film grain, mostly dark, gathers in the cover's top-right corner as its supporting detail, carried by `--pattern`.

Grain Field is the papers of a voice studio that works late. Its look comes from the hour it is busiest: after six, when the street outside has gone quiet, the sky through the control-room window has gone grey-mauve with one copper patch where the sun went down, and a session's waveforms sit on a dim screen. The covers are that sky, photographed on fast film, the paper is the warm white of the last light, and the one ink is a dusk violet, used as sparingly as a talkback button.

Two faces share the page. Bikeshed Grain Field Display, a renamed subset of Noto Serif Display at its narrowest width, is tall, sharp and quiet, and sets titles, headings, figures, a pulled line and a price: 400 for words, 500 for a price or a quote, 600 for the figures and the closing line of a slide. Its 1 has a flag and a foot and its 0 is narrower than an O, so a figure is never misread. Bikeshed Grain Field Text, a renamed subset of Host Grotesk, sets everything read at 400 and the labels, small titles and an invoice's total due at 600, with a true italic and figures that line up in a column by default.

Use it for a session booking, a take sheet, an engineer's edit notes, a studio invoice, a rate card for voice work, or the deck a studio shows a publisher. For dense technical material, Technical suits better; for a CV, Classic.

What is real and what is a stand-in: nothing here is a person's own material. The sample logo, one take drawn as an audio editor draws it, is a placeholder for a studio's own mark; Quiet Hours Sound Studio, its rooms, rates and dates are made up.

## Colors

Colour is the light of an evening session: the dusk on covers, and on paper one violet ink with a warm white under it.

- **Primary, dusk violet `#54356a`:** links, the figure that matters, a chart's first series. Nothing else on a page of running text.
- **On-primary `#fdf8f5`:** words on dusk violet, which here means a button.
- **Secondary, glow clay `#b2755d`:** the glow at the foot of a cover, thinned for paper: a secondary button, and a chart's second series.
- **Tertiary, evening blue `#456a89`:** the sky on the far side from the sunset, between the other two in lightness: a status such as Delivered, and a chart's third series.
- **Neutral `#87848e`:** list markers and the dots between a time and a room.
- **Surface `#fdf4ef` and on-surface `#1e1b24`:** paper with the warmth of the last light in it, and a near-black ink with a little violet.
- **Surface-variant `#f3e8e5` and on-surface-variant `#5c5865`:** a pale panel for an aside or a table head; times, rooms, captions and footers.
- **Outline `#ded1ce`:** the 1 px rules between rows and sections.
- **Error `#a43c33`:** an error on screen, and a clipped take on a take sheet, always with the word beside it.
- **Band, mauve `#705991`, and on-band `#fdf8f5`:** the ground of every cover, drawn by `--gradient-brand` as the dusk: a grey-mauve sky at chroma 0.06 or less, `#413754` overhead through `#70597b` to `#7f5d73` at the foot, and one copper glow `#aa5830` rising from the bottom right, the only saturated colour on a cover.

In the dark scheme the paper becomes `#16121b`, a violet night, the ink `#eae6ee`, and the violet lightens to a lilac `#bc93d6` so links stay legible; a sheet or a card is lifted to `#201c27` and edged with one line instead of throwing a shadow. The band deepens to `#3b2f4b`, the same sky an hour on, its glow an ember of copper `#7b4125` in the same corner, so a cover is never the brightest thing in a dim room. Printing always uses the light scheme.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 15.6:1 | 15.0:1 |
| on-surface-variant on surface | 6.4:1 | 8.9:1 |
| primary on surface (links) | 9.3:1 | 7.3:1 |
| primary on surface-variant | 8.4:1 | 6.6:1 |
| on-primary on primary | 9.5:1 | 7.3:1 |
| on-secondary on secondary | 4.7:1 | 9.7:1 |
| error on surface | 5.9:1 | 8.9:1 |
| on-band on band | 5.7:1 | 10.9:1 |
| on-band on the cover's brightest stop, the copper glow `#aa5830` (dark: `#7b4125`) | 4.8:1 | 7.0:1 |

**Charts** take, in order: dusk violet `#54356a`, glow clay `#b2755d`, evening blue `#456a89`, then the grey `#5c5865` and a muted olive `#807d4b`, each at 3.4:1 or more on the paper. The first three step in lightness as well as in hue (OKLCH 0.39, 0.62 and 0.51), so they stay apart as bars side by side and on a black-and-white printer; label each series directly. By night the order holds and the steps turn round the lilac: `#bc93d6`, `#eaae93`, `#6b89a9`. Quantities use a ramp of the violet from `#ece4f3` to `#54356a`.

## Typography

Scale ratio 1.25, from 17 px body text: 13.5, 17, 21.25, 26.5, 33, 41.5 and 52 px. In print the sizes are set in points: 17 px body is 11.25 pt, 14.5 px is 9.5 pt, and a 33 px heading is 21.75 pt.

- **Display, 52, 41.5 and 33 px, serif:** a cover's title and a section's number at 400 (52 px); a slide's figures, its closing line and its ask at 600 (41.5 px), so a figure wins by weight as well as colour; a pulled line, a price or the figure on a booking's first screen at 500 (33 px). Tracked in by −0.01 to −0.012 em and set at 1.06 to 1.1. Its figures are lining and proportional by default, so a lone "$1,140.00" sets with no gap after the 1; tabular figures stay in the font for a column.
- **Headline, 33, 26.5 and 21.25 px, serif at 400:** a document's title, every slide's title, section headings and the amount due in an invoice's corner, always in sentence case.
- **Title, 21.25, 17 and 13.5 px, sans at 600:** the total due on an invoice, a studio's name over a letterhead, a session or a chapter name, then a room or a take group beneath it.
- **Body, 19, 17 and 14.5 px at 400:** 17 px at 1.6 is the reading size of a booking letter or edit notes, kept under 70 characters a line; 14.5 px for times, take numbers and footers; 19 px for the opening of a letter.
- **Label, 14, 13 and 12 px sans at 600, tracked 0.04 to 0.06 em:** column heads on a take sheet, the small words over a figure, a time and a room.

The serif is never set below 21 px: it is a display cut, and its fine hairlines thin out at reading sizes. It is never set bolder than 600, and 600 is kept for figures and a slide's last line, so a figure that matters wins by weight as well as by dusk violet. Its 1 carries a flag and a foot serif, and its 0 is a narrow oval beside a round O, so "01", "INV-2026-013" and "$1,200.00" read right in every role that sets them. Its italic has two jobs: the names under a newsletter's sign-off, which a template sets in the serif's italic, and emphasis inside a serif heading, a quote or a closing line. It ships from 400 to 600, so neither is ever a slanted copy of the roman. Use the sans's true italic for a script's title, a character's name in a cast list and a foreign word. Host Grotesk's figures share one width by default, so timecodes, take numbers, rates and totals line up in a column with no help. Its own hyphen is drawn nearly half an em long, so an id such as INV-2026-013 or a number such as (555) 010-0142 would read as if joined by dashes; the subset leaves the hyphen out, and the hyphen comes from the next face in the stack, Helvetica Neue or Arial, short and close in weight.

## Layout

Every page meant for paper is a US Letter sheet whose padding is its margin, 0.75 in on every side, so it looks the same whatever the print dialog's setting; the sheet's size lives in one pair of custom properties beside its `@page` size, so changing both makes it A4. The grid is one text column of at most 70 characters with a side column a third as wide, for times, rooms and take numbers, set with an lg gutter and the same on every sheet. A take sheet runs its table the full width of the sheet, one row per take, and repeats its header row on every page. A document of more than one sheet numbers each in its footer, "2 / 3".

Spacing comes in five steps: xs 4 px between a take and its timecode, sm 8 px between lines of an entry, md 16 px between rows and paragraphs, lg 32 px before a section heading, and xl 56 px between a letterhead and the body of a letter. Density 1 means the gaps run larger than the type would ask for, because the room is quiet. On screen, below the sheet's width, the sheets become full-width pages, and at 320 px the side column folds under the main one.

## Elevation & Depth

On paper, none: a shadow costs toner and reads as a template in a reader's hand. On screen by day, a sheet lies on the dusk-lit desk lit from one lamp above: `--shadow-2` is a 1 px contact shade and a soft fall, ink-tinted, and it is a card's only edge. `--shadow-1` is the faintest contact shade, for a panel; `--shadow-3` lifts the one thing that floats. By night all three become one line in the outline colour, the third with a short dark fall, and a sheet or a card is lifted by lightness instead, `#201c27` on a desk the colour of the night. Print drops them all.

## Shapes

Corners are close to square, as a printed take sheet's are: sm 2 px, md 4 px, lg 6 px, and full only for a small status pill. Rules are 1 px in the outline colour between rows and sections, and the total of an invoice sits over a 1 px rule in the ink.

There is no **ornament**: the dusk carries a cover, and a heading inside a document needs nothing under it but space. The one drawn texture is the **grain**, gathered in the top-right corner of a cover (`--pattern`): a fine, seeded noise, one grain to a pixel, mostly dark grains with fewer light ones among them, densest in the corner and thinning along the top edge, gone before it reaches a word.

## Motion & Micro-interaction

One fade: a page, a sheet or a slide comes in from nothing to full in 420 ms, easing out, the way a dimmed room comes back up (`--motion-enter`). Nothing moves after that, nothing loops, and a reader who asks for reduced motion and every printed page get no motion at all. Fast changes on screen, such as a button's state, take 160 ms.

## Voice & Content Strategy

Grain Field writes as a studio engineer talks to a narrator through the talkback: low, calm, exact, and brief. `VOICE.md` holds the detail:

- **Tone:** calm and specific. Times, rooms, rates and take numbers stated plainly, nothing hurried, nothing hyped.
- **Bookings:** the day, the date, the room, the hours and who is in it, then what to bring.
- **Take sheets:** a take number, a timecode, the line, and a short note in the engineer's words: "breath on 'still'", "clean", "pickup from 'after the rain'".
- **Capitalisation:** sentence case for headings; capitals only in a short label.
- **Numbers and times:** digits for every time, rate and take; 12-hour times with am and pm; dates in the reader's order, March 12 for a US client.
- **Spelling:** the reader's own: British for a UK client, American for a US one, never mixed.

## Components

- **Buttons:** dusk violet `button-primary` and glow clay `button-secondary`, label-lg, md corners, 44 px tall so a thumb finds them. A printed page has none.
- **Link:** dusk violet in the body size, underlined. In print, write the address out in full, since a reader cannot click paper.
- **Card:** paper with lg corners and one edge: the soft paper shadow by day, one line on the lifted sheet by night. For a session or a room on screen.
- **Callout:** the pale panel with md corners, for an aside such as "Bring the marked-up script". Prints as plain text inside a 1 px rule.
- **Table:** `table-header` in label-md on the pale panel, 1 px `divider` rules, figures in a column that line up on their own. The take sheet is a table: take, timecode, line, note.
- **Divider:** the outline at 1 px between rows and sections.
- **Caption:** body-sm in on-surface-variant, for times, rooms and notes.
- **Badge:** label-sm in dusk violet on the pale panel with full corners, for a status such as Booked, always with its word.
- **Status done:** label-md in evening blue, for Delivered.
- **Icon:** neutral, small, beside a time or a room at most.
- **Error text:** error, on screen and on a take sheet's clipped takes, always with the word Clipped.
- **Code:** monospace on the pale panel, sm corners, for a file name or a delivery path.

## Do's and Don'ts

- Do put the dusk on every cover and title slide, and leave it off the sheets inside a document.
- Do keep the serif at 21 px and above, for titles, headings, figures, a pulled line and a price, and the sans for everything read.
- Do let the figure that matters be the one thing in dusk violet on its page.
- Do give every time, rate and take as digits, and every status as a word.
- Do check every sheet on US Letter and on A4 before sending it.
- Don't set the serif bold or in capitals; it has neither, and the studio does not raise its voice.
- Don't put the grain anywhere but a cover's top-right corner, and never under a word.
- Don't use colour as the only way to tell a clipped take from a clean one; write the word.
- Don't add a second accent, a glow round a figure, or a shadow in print.
- Don't animate anything after the page has faded in.

## Decisions

- The ground is paper warmed by the last of the light, `#fdf4ef`, and the ink a near-black with a little violet, `#1e1b24`, because the Purpose is the hour after six and a take sheet is read on paper as often as on screen; a warm white does not glare in a dim control room and prints as plain white (D-13).
- The display face is Noto Serif Display at its narrowest width, 62.5, renamed Bikeshed Grain Field Display, because the studio's voice is low and unhurried and a tall, narrow, sharp serif says that before a word is read, and because a narrator's take numbers and timecodes have to be read right first time: its 1 has a flag and a foot and its 0 is narrower than its O, so "01" or "INV-2026-013" in a title never reads as Ol or 0l3 (D-28). It ships 400 to 600, so a figure can win by weight. The text face is Host Grotesk, renamed Bikeshed Grain Field Text, a calm grotesque with a true italic and figures that share one width, because take sheets, rates and invoices are columns of numbers; it sets the title roles, labels and an invoice's total due at 600, so the most-read line of an invoice has weight (D-20, D-21). The pair is new in the catalogue (D-08). Its italic ships at the same weights, because a newsletter sets its sign-off names in the serif's italic and an author may emphasise a word in a heading, and a slanted roman is a synthesised italic (D-29).
- `display-md`, which a deck uses for a slide's figures, its closing line and its ask, is the serif at 600 in dusk violet, so a figure is plainly what its slide is about, by weight and by colour, against headings at 400 and labels in the sans, and its flagged and footed 1 is never misread; `display-sm`, a price or a pulled line, is the serif at 500. Three weights of the serif in all: 400, 500 and 600 (D-20, D-28).
- The text subset leaves out the hyphen (U+002D), and the text stack runs on to Helvetica Neue, Arial and the system sans, so every hyphen is drawn by a face whose hyphen is about a third of an em: Host Grotesk draws its own nearly half an em long, and a take sheet, an invoice and a booking are full of ids, phone numbers and timecodes that would read as joined by dashes. The same two faces are close to Host Grotesk in width and weight, so they also stand in for anything the subset leaves out (D-28, D-30). The display face's hyphen is short and stays.
- The accent is dusk violet, `#54356a` (OKLCH hue 310), and by night a lilac `#bc93d6` of the same hue, because it is the sky overhead at the hour the studio works, dark enough for links at 9.3:1, and used only for links, figures and the first series of a chart (D-14). The experimental family has no accent hue left that clears D-08 on this paper, so it shares the violet range with Moiré (290) and Holo Foil (328), sitting about 20° from each; the three read apart at a glance by device, face and band: a grey-mauve dusk with film grain and a narrow serif here, interference rings on mint in Moiré, a shifting foil on opal in Holo Foil (D-08).
- The calling card is the dusk, because the evening is when a voice studio is quietest and busiest: `--gradient-brand` lays a grey-mauve sky, `#413754` overhead to `#7f5d73` at the foot, every stop at chroma 0.06 or less, under one radial copper glow, `#aa5830` (OKLCH 0.55 0.12 45), centred at 80% across and on the bottom edge, where no template sets words. It is one material, the sky after sunset, and the glow is its only saturated colour, so the gradient has one saturated hue and no second to clash with (D-15). The glow is copper, neither yellow nor magenta, so the cover reads as a dusk and not as a heat map, and at its brightest it still holds the cover's light ink at 4.8:1, so a slide number over it stays legible (D-67).
- `--gradient-accent`, a social card's ground, is the same sky with the glow wider and higher up the taller frame, because a card shared on its own should still read as this studio's evening.
- `--gradient-surface`, the desk under every sheet and slide, is the same evening: a lavender `#e4dcee` at its head warming through `#f3ded6` to a pale peach `#f6e8e1`, and a peach sunset `#eeb28e` rising from beyond the right edge about 620 px down, 460 by 340 px, so it glows beside the sheet in an invoice's first screen. The invoice and the take sheet carry no cover, so the desk is where the card has to reach them, and nothing on the sheet itself changes. The sunset is the only saturated stop (D-15). By night the desk is the night itself, `#120f18` to `#21161d`, with the sunset an ember `#5a3024` in the same place.
- `--pattern` is film grain gathered in the cover's top-right corner of a 1600 by 1000 tile: a seeded fractal noise, one grain to a pixel, split into dark grains `#0b0612` and a few soft light grains `#d9c6c6`, faded out by an elliptical mask that lies along the top edge (by night, `graphics/grain-dark.svg` dims the light grains to `#6a5b72`, so a deep sky shows grain and not stars), because a dusk photographed on fast film carries grain in its sky, and the grain is what makes the gradient read as a photograph of an evening rather than a fill. The dark grains cover about five times the area of the light ones, so the corner reads as film grain in shadow and never as a scatter of stars (D-10). Grains a pixel wide read as film rather than as specks of toner or flecks in a glaze, and the file is a few lines, not thousands of drawn dots. It lies right of x 1180 and above y 170, and is thin by y 110, so it stays above the first screen's figure card and clear of every word (D-51). It supports the dusk and is never the card.
- `band` is mauve `#705991`, the sky's middle tone a shade more saturated, so a cover reads as this studio's colour from across a gallery and stays clear of the slate and violet bands beside it (D-08), and by night `#3b2f4b`, the same sky an hour later, because a band at lightness 0.51 would be the brightest thing on a dark page (D-17); the night cover keeps its copper ember in the same corner, so the dusk still shows.
- `--shadow-1` to `--shadow-3` are ink-tinted paper shadows from one lamp above, on screen by day only, because a sheet on a desk is the picture of a booking letter; by night each becomes one line in the outline colour and a sheet is lifted to `#201c27`, because a soft shadow on a dark ground reads as a smear (D-17, D-41).
- `--surface-raised` is the paper by day and the lifted `#201c27` by night, so a card or a sheet is separated in exactly one way in each scheme (D-35).
- `--glow` is `none`, because a glow round a figure is the kind of shine the Temperament rules out, and the figure already comes forward in violet (D-16).
- `--rule-weight` is 1 px and `--rule-style` solid, the catalogue's quiet default, because the card is the dusk and a take sheet's rows should be felt rather than seen.
- `--display-case` is `none`, because the serif is set in sentence case everywhere; capitals would raise the studio's voice.
- `--ornament` is `none`, because the dusk carries every cover and a mark under a heading would be a second device competing with it (D-05).
- `--initial-letter` is `normal`: a take sheet or a booking opens with a time and a room, not a drop cap.
- `--motion-enter` is one fade of 420 ms, easing out, opacity only, because the Temperament's motion is 1 and a page should come up the way a dimmed room does; `--motion-ambient` is `none` (D-42, D-43).
- The sample logo is one take as an audio editor draws it: a waveform mirrored about its centre line, a sharp attack and three syllables that swell and fall, then the thin flat line of the room's quiet, one filled shape with a jagged edge, because a voice studio's day is takes on a screen and the quiet after them; it reads as a clip, not as the bars of a volume icon or the spike of a pulse line, and it is a different object from the cover's grain (D-45). The three logo properties name it in dusk violet for the paper, in near-white for the dusk band in either scheme, and in pale lilac `#cda6dc` for the night page.
- The secondary is glow clay `#b2755d` and the tertiary evening blue `#456a89`, so the chart's first three series step in lightness (0.39, 0.62, 0.51) as well as in hue, and survive a black-and-white printer (D-19).
- The scale ratio is 1.25 from 17 px, because tempo 2 wants one large title and a clear step to the figure, and a narrow serif leads by size, keeping its heavier weights for figures; body is 17 px so a printed booking reads at 11.25 pt.
- Rejected: a dark control room, a near-black ground with a red recording lamp and monospace labels, because near-black covers are already taken, monospace says software to a narrator, and a take sheet is read on paper.
- Rejected: a warm room of wood and felt, browns and cream with a heavy slab serif, because that is a workshop's warmth rather than the hush of an evening, it would bring a loud face to a quiet studio, and the warm browns are crowded in the catalogue.
