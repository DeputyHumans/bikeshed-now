---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Airmail
description: A pen-pal club's letters and dues. Covers are thin onionskin blue edged top and bottom with the airmail border, red and blue bars slanted with paper between, the same border runs along the top of the desk under every sheet, friendly upright headings and a written serif. For a letter-writing club's newsletter, match letters, dues and meetings.
colors:
  primary: "#c2123f"
  on-primary: "#ffffff"
  secondary: "#24489b"
  on-secondary: "#ffffff"
  tertiary: "#9a7424"
  neutral: "#69758a"
  surface: "#e6edf6"
  on-surface: "#1a2029"
  surface-variant: "#dde5ef"
  on-surface-variant: "#44516a"
  outline: "#bcc8d8"
  error: "#a3260f"
  band: "#a9cbe2"
  on-band: "#13233d"
  dark:
    primary: "#d46b74"
    on-primary: "#131922"
    secondary: "#93abea"
    on-secondary: "#131922"
    tertiary: "#d8b56c"
    neutral: "#7d889b"
    surface: "#131922"
    on-surface: "#e6ecf4"
    surface-variant: "#1b2330"
    on-surface-variant: "#a9b5c7"
    outline: "#2e394a"
    error: "#ff9b8c"
    band: "#1c2b44"
    on-band: "#eef3f9"
typography:
  display-lg:
    fontFamily: Bikeshed Airmail Display, Georgia, serif
    fontSize: 54px
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: -0.02em
  display-md:
    fontFamily: Bikeshed Airmail Display, Georgia, serif
    fontSize: 45px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.035em
  display-sm:
    fontFamily: Bikeshed Airmail Display, Georgia, serif
    fontSize: 37px
    fontWeight: 400
    lineHeight: 1.12
    letterSpacing: -0.04em
  headline-lg:
    fontFamily: Bikeshed Airmail Display, Georgia, serif
    fontSize: 31px
    fontWeight: 400
    lineHeight: 1.18
    letterSpacing: -0.05em
  headline-md:
    fontFamily: Bikeshed Airmail Display, Georgia, serif
    fontSize: 26px
    fontWeight: 400
    lineHeight: 1.22
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Bikeshed Airmail Display, Georgia, serif
    fontSize: 22px
    fontWeight: 400
    lineHeight: 1.27
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Airmail Text, Georgia, serif
    fontSize: 22px
    fontWeight: 700
    lineHeight: 1.27
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Airmail Text, Georgia, serif
    fontSize: 18px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Airmail Text, Georgia, serif
    fontSize: 15px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Airmail Text, Georgia, serif
    fontSize: 21px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Airmail Text, Georgia, serif
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0.005em
  body-sm:
    fontFamily: Bikeshed Airmail Text, Georgia, serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Airmail Text, Georgia, serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.01em
  label-md:
    fontFamily: Bikeshed Airmail Text, Georgia, serif
    fontSize: 15px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.01em
  label-sm:
    fontFamily: Bikeshed Airmail Text, Georgia, serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.04em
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
    duration: 140ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 320ms
    timingFunction: cubic-bezier(0.2, 0.8, 0.2, 1)
  surface-exit:
    duration: 200ms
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
  match-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.headline-sm}"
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

**Purpose.** For the members of a letter-writing club and the volunteer secretary who keeps it going: the monthly newsletter, the letter that introduces a member to a new pen pal, the yearly dues invoice and the deck shown at the spring meeting. A thin blue envelope on the doormat, addressed by hand from a long way off: that small lift is what every page should give, and the dates and the dues should still be found in a second.

**Temperament.** Density 2, tempo 2, motion 1. A newsletter holds a month of club news without crowding, headings step up clearly from the letter-like text, and a sheet slides in once, as a letter leaves its envelope.

**Stance.** Marked: covers, title slides and mastheads are onionskin blue edged with the airmail border; inside a document colour stays in a few blocks: the red of a link or a figure, the border along the desk, a match card's rule.

**Calling card.** The airmail border, carried by --gradient-brand and --gradient-surface: red and blue bars slanted at 45 degrees with a few pixels of paper between them, along the top and bottom edges of every cover, title slide and post, and along the top edge of the desk under every sheet and slide, so an invoice arrives with the edge of an airmail envelope above it.

Airmail is a club's post, kept the way a careful secretary keeps it. The page is the pale blue of onionskin writing paper, the ink a deep navy, and the one accent is the red of the border. The border itself is two flat inks and paper, red, paper, blue, paper, at 45 degrees, in a strip a few per cent deep, so it reads as the edge of an envelope and never as a barber's pole, a hazard tape or a sale sign.

Two faces share the work. Bikeshed Airmail Display, a renamed subset of Bree Serif, sets the titles, every heading, the figures and a slide's statement: friendly, upright letters with a written lilt and lining figures. Bikeshed Airmail Text, a renamed subset of Alegreya, sets everything read: a calligraphic serif made for long texts, with a true italic for a quoted line from a letter, a bold, and tabular figures for the dues.

The sample logo is an airmail envelope seen face on, tipped as a letter is held up to the post box, its edge the red and blue border and two lines of address on its face. It carries no letters, so it never contradicts the name a club gives itself; a club replaces it with its own mark.

## Colors

The palette is a writing desk: onionskin blue for the paper and the covers, navy for the ink, the airmail red for what matters and the airmail blue for the second voice. By night the desk is lit by a lamp: the cover turns to a deep envelope navy, the border keeps its red and blue, and the colours lift to their own light forms.

- **Primary, airmail red `#c2123f`:** links, the main action, a figure and the first series of a chart. By night a softened red `#d46b74`.
- **On-primary, white:** text on primary. By night the dark ground `#131922`.
- **Band, onionskin blue `#a9cbe2`, and on-band `#13233d`:** the ground of every cover, title slide and masthead by day, with navy words at 9.2:1. By night the band is a deep navy `#1c2b44` with paper words `#eef3f9` at 12.7:1, and the border along its edges keeps the day's red and blue on a paper dimmed a little.
- **Secondary, airmail blue `#24489b`:** a second action, a chart's second series, a country's name in a match list. By night `#93abea`.
- **Tertiary, postmark ochre `#9a7424`:** a chart's third series and nothing else, never text. By night `#d8b56c`.
- **Neutral `#69758a`:** list markers, chart axes and icons.
- **Surface `#e6edf6` and on-surface `#1a2029`:** the pale blue of onionskin and a blue-black ink. By night `#131922` and `#e6ecf4`, kept short of white.
- **Surface-variant `#dde5ef` and on-surface-variant `#44516a`:** table heads, callouts, notes and captions. By night `#1b2330` and `#a9b5c7`.
- **Outline `#bcc8d8`:** rules and the edge of a field. By night `#2e394a`.
- **Error `#a3260f`:** errors, always with the word. By night `#ff9b8c`.

For charts, use the red, the blue and the ochre, then the neutral: by day they sit at lightnesses of 0.52, 0.42 and 0.58 with three far-apart hues, and the blue and the red differ in grey by a clear step; by night 0.65, 0.75 and 0.79. Each keeps 3:1 or more on the page. A quantity is a ramp of blue from the outline to the airmail blue.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 13.9:1 | 14.8:1 |
| on-surface-variant on surface | 6.8:1 | 8.5:1 |
| primary on surface (links) | 5.2:1 | 5.2:1 |
| primary on surface-variant | 4.8:1 | 4.6:1 |
| on-primary on primary | 6.1:1 | 5.2:1 |
| on-band on band | 9.2:1 | 12.7:1 |
| on-secondary on secondary | 8.5:1 | 7.8:1 |
| error on surface | 6.3:1 | 8.7:1 |

The border sits in a strip 3.6 per cent of a cover's height at its top and at its foot, behind a crisp edge of plain band. A cover's words begin well inside that strip on every carrier, from the design page's phone card to a slide, so navy words only ever sit on plain onionskin.

## Typography

Scale ratio 1.2, from a body size of 18 px: 15, 18, 22, 26, 31, 37, 45 and 54 px. A minor third keeps the steps friendly rather than grand, as a club's newsletter is; the deck sets its own sizes on top of it. Alegreya is small on its body, so 18 px reads as most text faces do at 16 or 17.

- **Display, 54, 45 and 37 px:** a newsletter's masthead, a figure, a cover. Bree Serif's one weight is sturdy enough that a figure in red is plainly the focal point, tracked in by 0.015 to 0.04 em, leading 1.08 to 1.12; 45 and 37 px, which set a slide's statement and quote, take the most.
- **Headline, 31, 26 and 22 px:** a slide's heading, a section of the newsletter, a pen pal's name on a match letter, an invoice's number. Also Bree Serif, so every heading has the same upright, written voice. Bree's letters are broad for its zero, the unit a slide's measure is set in, so the largest headline is tracked in by 0.05 em and the face's word space is widened a little to keep words apart; a slide's title then takes the two lines other designs' titles take.
- **Title, 22, 18 and 15 px in the text face at 700:** a member's name, a column's head, a country.
- **Body, 21, 18 and 16 px at 400:** 18 px at 1.55 for reading; 21 px for a slide and the lede; 16 px for notes and dense tables.
- **Label, 16, 15 and 13 px at 700:** buttons, table heads, a member number. The smallest is tracked 0.04 em.

In print, body is 12 pt and the smallest label 8 pt. Bree Serif's figures are lining, and its zero is narrower than its O, so a lone figure such as $36.00 never reads with an O in it. Alegreya's own figures are old-style; its subset is built with lining figures as the default (the old-style ones stay available for running text that asks for them), so ids, telephone numbers and dues line up on their baseline, and its tabular figures line up a column of dues.

## Layout

A 12-column grid, 1120 px wide with 24 px gutters; prose keeps to about 66 characters (eight columns), as a letter is written. A newsletter runs in one column with the month's matches as a table: member, country, language and the date matched. A match letter is a Letter sheet with the pen pal's card set apart in a ruled box. A deck is 16:9 with one idea a slide. A printed sheet is US Letter with 0.75 in margins, set in one pair of size properties beside its `@page` rule.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 48 px. A member's name sits xs above their country; entries are separated by md; sections by xl. On a phone at 320 px margins fall to md, tables scroll within their own box, and display sizes step down one level.

## Elevation & Depth

By day a sheet is thin paper on a writing desk: a low, soft shadow from one light above, tinted by the navy ink. By night it is lifted by lightness and edged by a hairline. Print drops every shadow and the desk; covers print as drawn.

The **desk** behind every sheet and slide is the writing desk, carried by `--gradient-surface`: the surface-variant blue, with the airmail border running 14 px deep along its top edge, above the sheet's own margin, so the first thing above an invoice is the edge of an envelope. By night the border keeps its inks on a dimmed paper, above the dark ground.

## Shapes

Small, paper-like corners: sm 3 px for badges and code, md 6 px for buttons and callouts, lg 10 px for cards and slides. Rules are 1 px of the outline colour.

There is no **pattern** and no **ornament**: the border is the card, drawn in the cover's own ground and the desk's, and a cover carries no device under its title.

## Motion & Micro-interaction

A sheet, card or slide slides in once with `--motion-enter`: from 6 px below and transparent to its place in 320 ms, as a letter is drawn out of its envelope. Nothing loops, drifts or moves after that (`--motion-ambient` is `none`).

Interface feedback uses the motion tokens: state changes in 140 ms, a surface entering in 320 ms, one leaving in 200 ms. Print shows the page at rest, and a reader who asks for reduced motion sees no entrance at all.

## Voice & Content Strategy

Airmail writes like a club secretary who enjoys the post: warm, exact about dates and addresses, and fond of the club's small ceremonies. `VOICE.md` holds the detail:

- **Tone:** friendly and orderly. The member, the country and the date come first.
- **Humour:** in the club's ceremonies and names, such as the prize for the slowest letter of the month; never in the dues, an address or a deadline.
- **Headings:** sentence case: "November matches are in the post".
- **Money:** dollars and cents for dues and postage, with what each covers.
- **Dates:** "post by December 5"; a match is dated the day it was made.

## Components

- **Buttons:** red `button-primary` and blue `button-secondary`, label-lg, md corners, 44 px high. One primary action a sheet: pay the dues, accept a match.
- **Link:** red, underlined, in the body size.
- **Card:** the onionskin surface with `--shadow-2`, lg corners; at most three on a slide.
- **Match card:** a pen pal's first name, town, country and language on a match letter: headline-sm on the surface, sm corners and a 1 px rule, set apart like an address label.
- **Callout:** surface-variant with md corners, for a change of address or a postal strike.
- **Table:** `table-header` in label-md on surface-variant, 1 px rows, dues and dates right-aligned in tabular figures.
- **Divider:** the outline rule between members or months.
- **Caption:** body-sm in on-surface-variant, for where a letter came from and how long it took.
- **Badge:** label-sm in red on surface-variant, full corners, for New member or Matched.
- **Icon:** neutral, line-drawn, at text size.
- **Error text:** the error colour with what went wrong and what to do.

## Do's and Don'ts

- Do keep the border to a strip along a cover's top and foot and the desk's top edge, never under a word.
- Do keep its bars at 45 degrees with paper between: red, paper, blue, paper.
- Do give every match a first name, a town, a country, a language and the date it was made.
- Do check a newsletter in both schemes and in print: members pin it up as often as they read it on a screen.
- Don't add a perforated edge, a postmark, a rubber stamp or wavy cancellation lines; the border is the card.
- Don't draw the border in more than its two inks, or let the bars touch without paper between them.
- Don't use red for more than links, one action and a figure on a page.
- Don't joke about the dues, an address or a date.
- Don't animate anything that is not arriving, and never loop.

## Decisions

- Onionskin blue `#a9cbe2` as the band, with navy words, because a letter club's own material is airmail paper and the envelope it travels in (Purpose); a pale band needs dark words, which it gets at 9.2:1.
- By night the band turns to a deep envelope navy `#1c2b44` with paper words, so a newsletter opened late is not a pale slab, and its border keeps the day's red and blue on a dimmed paper, so by night it is still an airmail edge (Purpose, D-17).
- The calling card is the airmail border, in `--gradient-brand` and `--gradient-surface`: red and blue bars slanted at 45 degrees with paper between, the envelope's own flat inks (D-15 does not apply: a hard-stopped pattern of two inks, not a blend). It runs along a cover's top and foot rather than all four sides, because the gradients a design may use cannot carve a frame without arithmetic the grammar does not allow, and along those two edges it reads as an airmail envelope at a glance.
- On every carrier the border sits in a strip 3.6 per cent deep, behind a crisp edge of plain band, so the title, the lede, the byline and the design page's phone card sit on plain onionskin (D-51). A post's strip is 3 per cent, as a post is taller than it is wide.
- On the invoice the card is the desk: the border runs along its top edge, above the sheet, as the edge of the envelope the invoice came in.
- Bree Serif for the display and every heading: friendly, upright letters with a written lilt, lining figures and a zero narrower than its O, so a figure in red is the focal point of a slide (D-32) and a club's headings sound like a person writing. It has lower case, so a statement stays in sentence case. A slide's title in Alegreya's bold took more lines than in Bree, as Alegreya's zero is small, so Bree keeps the headings, tracked in and with a wider word space.
- Waives D-25: `headline-lg` is tracked in by 0.05 em, past the 0.04 em the rule gives display sizes, because Bree's letters are broad for its zero and at 0.04 em a slide's title takes three lines where other designs take two; the face's word space is widened to 0.22 em so words stay apart at that tracking.
- Alegreya for the text: a calligraphic serif made for long reading, with a true italic, a bold and tabular figures, so a quoted line from a letter is set in a real italic and the dues line up (D-20, D-28). Its figures are old-style upstream; the subset makes lining figures the default, so an id or a telephone number sits on its baseline.
- Airmail red `#c2123f` as the one accent: the border's own red, dark enough for links at 5.2:1 on the paper. Bureaucracy Deluxe's crimson accent sits 12 degrees of hue away in the same family; every other red and blue was tried and none sits farther from the catalogue, so Airmail shares the red, and the two read apart at a glance by their bands, pale onionskin against indigo carbon, and by their devices. The blue is the second voice and the ochre the third, at three distinct hues (D-14, D-19).
- `--shadow-1` to `--shadow-3` come from one light, soft and low by day; by night a card is lifted by lightness with a hairline edge (D-17, D-41).
- `--surface-raised` is the onionskin by day and the raised night surface by night; `--glow` is `none`, as nothing on a writing desk glows (D-16).
- `--pattern` and `--ornament` are `none`: the border is drawn in the cover's ground and the desk, and a second device, a postmark or a stamp, would compete with it and borrow from other designs.
- `--gradient-accent` lays the same border along a social post's top and foot.
- `--logo`, `--logo-dark` and `--logo-on-primary` give the envelope with its border: navy-edged paper on the page and the band, and a paper-edged form for the night page and the night band. Face on, with no flap and no stamp, and with two lines of address, it reads as a letter going by air and not as the stock mail icon (D-45).
- `--motion-enter` is one slide of 320 ms (motion 1); `--motion-ambient` is `none` (D-43).
- Rejected: cream laid paper with a wax seal and a copperplate script. Romantic, but a script makes a match letter hard to read on a phone, and a seal is a ring on the desk, which another design owns.
- Rejected: a kraft-brown parcel ground with string and customs labels. Cheerful, but it is a parcel, not a letter, and a brown ground prints muddy.
