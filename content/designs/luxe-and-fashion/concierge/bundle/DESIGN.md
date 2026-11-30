---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Concierge
description: The front desk of a grand hotel. Every cover is a plate of brushed brass with the lift's floor dial engraved in its corner, the type is navy ink on cream card, and the desk under every sheet has a brass rail along its top and a brass kick plate along its foot. For welcome letters, guest folios, group-booking confirmations and the concierge's itinerary for a guest's day.
colors:
  primary: "#14224a"
  on-primary: "#f8f4ea"
  secondary: "#85642a"
  on-secondary: "#f8f4ea"
  tertiary: "#2e5a4c"
  on-tertiary: "#f8f4ea"
  neutral: "#8a8578"
  surface: "#f8f4ea"
  on-surface: "#1c1e27"
  surface-variant: "#efe9db"
  on-surface-variant: "#5a5648"
  outline: "#d9d1bf"
  error: "#a1281f"
  band: "#a9873e"
  on-band: "#101a33"
  dark:
    primary: "#c9b27a"
    on-primary: "#10162a"
    secondary: "#7489c4"
    on-secondary: "#10162a"
    tertiary: "#b9e0cf"
    on-tertiary: "#10162a"
    neutral: "#8b8a86"
    surface: "#10162a"
    on-surface: "#ece6d8"
    surface-variant: "#182039"
    on-surface-variant: "#b6b0a2"
    outline: "#2c3550"
    error: "#f0948a"
    band: "#172856"
    on-band: "#efe6cf"
typography:
  display-lg:
    fontFamily: Bikeshed Concierge Display, Georgia, serif
    fontSize: 61px
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: -0.012em
  display-md:
    fontFamily: Bikeshed Concierge Text, Georgia, serif
    fontSize: 51px
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: -0.02em
  display-sm:
    fontFamily: Bikeshed Concierge Text, Georgia, serif
    fontSize: 42px
    fontWeight: 600
    lineHeight: 1.12
    letterSpacing: -0.018em
  headline-lg:
    fontFamily: Bikeshed Concierge Display, Georgia, serif
    fontSize: 35px
    fontWeight: 400
    lineHeight: 1.15
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Bikeshed Concierge Text, Georgia, serif
    fontSize: 29px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Bikeshed Concierge Text, Georgia, serif
    fontSize: 24px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: -0.006em
  title-lg:
    fontFamily: Bikeshed Concierge Text, Georgia, serif
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Concierge Text, Georgia, serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Concierge Text, Georgia, serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Concierge Text, Georgia, serif
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Concierge Text, Georgia, serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Concierge Text, Georgia, serif
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Concierge Text, Georgia, serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.04em
  label-md:
    fontFamily: Bikeshed Concierge Text, Georgia, serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.05em
  label-sm:
    fontFamily: Bikeshed Concierge Text, Georgia, serif
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.08em
rounded:
  sm: 2px
  md: 4px
  lg: 8px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 32px
  xl: 56px
motion:
  state-change:
    duration: 120ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 240ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 160ms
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
    rounded: "{rounded.sm}"
    padding: 4px
  status-confirmed:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.tertiary}"
    typography: "{typography.label-md}"
  tag-tertiary:
    backgroundColor: "{colors.tertiary}"
    textColor: "{colors.on-tertiary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.sm}"
    padding: 4px
  plate:
    backgroundColor: "{colors.band}"
    textColor: "{colors.on-band}"
    typography: "{typography.headline-md}"
    rounded: "{rounded.lg}"
    padding: 32px
  icon:
    textColor: "{colors.neutral}"
  error-text:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
    typography: "{typography.body-md}"
---

## Overview

**Purpose.** For the guests of a grand hotel and the staff who look after them, reading what the front desk hands across the counter: the welcome letter waiting in the room, the guest folio at checkout, the confirmation for a wedding party's block of rooms, and the concierge's itinerary for a guest's day, on a phone in the lift or printed on the desk's cream card. The first second should feel like stepping up to the front desk: the brass is polished, someone has already looked up, and everything is in hand.

**Temperament.** Density 2, tempo 1, motion 0. A folio holds a dozen lines and an itinerary a whole day, so the page carries a fair amount; the eye moves slowly, from a name set large to the reading size in one calm step; nothing moves.

**Stance.** Marked: colour sits in a few blocks, the brass plate of a cover, a title slide or a masthead, and the brass rail and kick plate of the desk; inside a document the colour is navy ink in type and one action.

**Calling card.** The front desk's brass: a plate of brushed brass `#a9873e` on every cover, title slide and masthead, carried by `--gradient-brand`, with the lift's floor dial engraved in its top right corner, carried by `--pattern`; and the desk under every sheet and slide, with a brass rail along its top and a brass kick plate along its foot, carried by `--gradient-surface`. By night the cover is lacquered navy with the dial in brass and the brass plate along its foot.

Concierge is the stationery of the desk itself, not of the dining room or the ballroom. Its documents are the ones a guest is handed: a letter that says the room is ready, a folio that says what the stay cost, a confirmation that says forty rooms are held, an itinerary that says where the car will be at nine. They have to be read quickly, believed at once and kept, so the type is a working Caslon on cream and the luxury lives in one material, brass, used where a hotel uses it: on the plate by the door, on the dial over the lift and on the kick plate at the foot of the desk.

Two faces share the work. Bikeshed Concierge Display, a renamed subset of Forum, sets names and titles: a face drawn from Roman inscriptional capitals, with a lower case that keeps their calm, set in mixed case and never shouted. Bikeshed Concierge Text, a renamed subset of Libre Caslon Text, sets everything read, with a true italic for the guest's own name in a letter and a semibold and a bold that carry every figure that matters.

The sample logo is the hotel's brass bell cart seen side on: a crowned arch between two posts, a brass ball on each post, a case on its deck and two small wheels. It carries no letters, so it never contradicts the name a document gives its hotel; a hotel replaces it with its own mark.

## Colors

The palette is the desk: navy ink, cream card and brass, with a deep lobby green as the rare third colour. By night the lobby lights go down: the page turns navy, the ink turns to cream, and the brass becomes the colour of links and figures.

- **Primary, navy ink `#14224a`:** links, the one action, a figure that matters, the first series of a chart. By night it becomes brass `#c9b27a`, which reads as light on the navy page.
- **On-primary, cream `#f8f4ea`:** text on navy. By night the brass primary carries the night navy `#10162a`.
- **Band, brass `#a9873e`, and on-band navy `#101a33`:** the plate every cover, title slide and masthead is drawn on, 5.1:1 for the navy type. By night the band is navy lacquer `#172856` with cream type at 11.5:1, and the brass moves to the dial and the plate along its foot.
- **Secondary, bronze `#85642a`:** a second action, a badge, the second series of a chart. By night a lobby blue `#7489c4`.
- **Tertiary, lobby green `#2e5a4c`:** a confirmed booking, the third series of a chart. Once or twice a page. By night a pale green `#b9e0cf`.
- **Neutral `#8a8578`:** list markers, chart axes and icons.
- **Surface `#f8f4ea` and on-surface `#1c1e27`:** cream card, tinted toward the brass, and an ink tinted toward the navy. By night the navy `#10162a` and a cream `#ece6d8`, kept short of white.
- **Surface-variant `#efe9db` and on-surface-variant `#5a5648`:** table heads, callouts and the desk; captions, times and the small print of a folio. By night `#182039` and `#b6b0a2`.
- **Outline `#d9d1bf`:** hairlines between the lines of a folio. By night `#2c3550`.
- **Error `#a1281f`:** a booking that failed or a card that was declined, always with the words. By night `#f0948a`.

For charts, use navy, green, bronze and the neutral, then a dashed line for a fifth series, each at least 3:1 on the page. By day the three colours sit at three lightnesses, navy darkest, green between and bronze lightest; by night blue lowest, brass between and the pale green highest. So a chart of occupancy by floor still tells its bars apart without colour vision and on a greyscale printout, and a chart of twelve months in navy alone reads as one ink. A quantity is a ramp of navy from the outline colour to the primary.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 15.1:1 | 14.4:1 |
| on-surface-variant on surface | 6.7:1 | 8.3:1 |
| primary on surface (links) | 14.1:1 | 8.7:1 |
| on-primary on primary | 14.1:1 | 8.7:1 |
| on-band on band | 5.1:1 | 11.5:1 |
| on-secondary on secondary | 5.0:1 | 5.2:1 |
| error on surface | 6.7:1 | 8.0:1 |

The sheen across a brass cover only lightens the plate and its darker streaks barely touch it: the darkest point of the plate, `#a1803a`, keeps the navy type at 4.65:1.

## Typography

Scale ratio 1.2, from a body size of 17 px: 14, 17, 20, 24, 29, 35, 42, 51 and 61 px. A minor third keeps the steps calm, as tempo 1 asks: a hotel's name set large, then the reading size, with no jump that makes a folio feel like a poster.

- **Display, 61 px in the display face:** a hotel's name, a deck's title, a section's number. Forum at its one weight, 400, tracked in by 0.012 em, in mixed case.
- **Display, 51 and 42 px in the text face at 600:** the figures that matter, the number of rooms held and a stay's total, and a deck's statement, quote and closing line. Caslon semibold, tracked in by 0.02 em, lining and proportional, so a figure is plainly heavier than every word beside it and a 1 leaves no gap. At 600 Caslon's average letter is 0.87 of its zero, where at 700 it is 0.90, so a slide's statement and quote, measured in zeros, keep their full lines.
- **Headline, 35 px in the display face:** a slide's or a page's title, sentence case, a single line where it can be.
- **Headline, 29 and 24 px in the text face at 700:** a section's heading, and the amount due on a folio or a phone, so the figure a guest looks for is never the lightest type in its box.
- **Title, 20, 17 and 14 px in the text face at 700:** the hotel's name in a letterhead, a guest's name, a day in an itinerary, the line of a folio that says what is due.
- **Body, 20, 17 and 15 px at 400:** 17 px at 1.6 is the reading size, untracked; 20 px for a letter's opening line and a slide's body; 15 px for the small print of a folio.
- **Label, 14, 13 and 12 px at 600, tracked 0.04 to 0.08 em:** buttons, table heads, field names, a room number.

In print, body is 11.25 pt and the smallest label 8 pt. The text face's figures are lining by default and tabular on request, with its commas, points and signs kept to their own widths, so a folio's column of amounts lines up and a date such as 11/14 stays close. Its own hyphen is left out, and the fallback serif draws it, so an id such as INV-2026-013 is joined by hyphens, not dashes.

Forum has one weight, so its figures are kept to where size wins: the number in a document's title, a section's number on a slide and a lone figure set at a slide's full height. Every figure that has to win beside words of the same size, the amount due, a deck's figures and a folio's total, is set in Caslon at 600 or 700.

## Layout

A 12-column grid, 1120 px wide with 24 px gutters; prose keeps to about 66 characters a line (eight columns). A letter is one column, an itinerary two: the time in a narrow column and the plan beside it. A deck is 16:9, one idea a slide. A sheet for paper is US Letter with 0.7 in margins, its size in one pair of properties beside its `@page` rule.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 56 px. A section opens with its heading and lg before its content; the lines of a folio are separated by sm and a hairline; a day in an itinerary by lg. On a phone at 320 px, margins fall to md, two columns stack and the display sizes step down one level.

## Elevation & Depth

By day the light comes from the chandelier above: a sheet lies on the desk with a contact shade and a soft fall of navy ink beneath it, a card with a lighter one, and nothing is lit in colour. By night nothing casts a shadow: a raised panel is a step lighter than the navy page, with a hairline of cream at its edge.

The **desk** under every sheet and slide is the front desk itself: the surface-variant by day, with a round brass rail 26 px deep along its top, lit from above and casting a soft shade on the desk, the counter's edge a guest leans on; and along its foot a kick plate of brushed brass 132 px deep with a darker edge, the way a hotel protects the foot of its desk. So the first screen of an invoice shows brass above its sheet, and its last screen shows brass below it. By night the desk is the navy page, and its rail and plate are dulled brass. Print drops the desk, every shadow, the rail and the plate; covers print as drawn.

## Shapes

Card corners, barely rounded: sm 2 px for badges and code, md 4 px for buttons, callouts and inputs, lg 8 px for cards, slides and plates. Full only for an avatar. Rules are 1 px hairlines of the outline colour, and the head and the total of a folio take 2 px of ink.

The **pattern** is the floor dial over the lift: a half-round of brass with a tick and a small lozenge for each floor, a pointer on its pivot and the two arrows that say which way the car is going, engraved as an opaque dark cut with a light edge, drawn heavy enough to read at the half strength a deck lays it over a title slide. It sits in the top right corner of every cover, clear of the words, and by night it is drawn in brass on the navy. There is no **ornament**: a cover carries its plate, its dial and its mark, and a heading carries nothing under it.

## Motion & Micro-interaction

None. A front desk does not perform: `--motion-enter` and `--motion-ambient` are `none`, and a document arrives at rest. Interface feedback uses the motion tokens, a state change in 120 ms, a surface entering in 240 ms and leaving in 160 ms, and a reader who asks for reduced motion sees every duration at zero.

## Voice & Content Strategy

Concierge writes the way a good front desk speaks: courteous, exact and a step ahead. `VOICE.md` holds the detail:

- **Tone:** warm and composed. The courtesy is in what has been arranged, never in adjectives.
- **Facts first:** a room number, a time, a name. "Your car is at the door at 9:00 a.m." before anything else.
- **Headings:** sentence case, one idea.
- **Times and dates:** 7:30 a.m., Thursday, March 12; a stay as March 12 to 15.
- **Names:** the guest's name as the guest gives it, and the hotel's staff by first name and role.

## Components

- **Buttons:** navy `button-primary` and bronze `button-secondary`, label-lg, md corners, 44 px high. One primary action a page.
- **Link:** navy in the body size, underlined. Brass by night.
- **Card:** the raised surface with `--shadow-2`, lg corners, for a booking's summary or a day's plan.
- **Plate:** the brass band with navy type, lg corners, for a cover's masthead or a welcome letter's head; at most one a page.
- **Callout:** surface-variant with md corners, for a note from the concierge.
- **Table:** `table-header` in label-md on surface-variant, hairline rows, amounts right-aligned in tabular figures, the total under a 2 px rule.
- **Divider:** the outline hairline between parts.
- **Caption:** body-sm in on-surface-variant, for a time, a source or a note.
- **Badge:** label-sm in bronze on surface-variant, sm corners, for a room type or a rate.
- **Status confirmed:** label-md in lobby green beside the word Confirmed; `tag-tertiary` for a confirmed block in a list.
- **Icon:** neutral, line-drawn, at text size.
- **Error text:** error colour with what failed and what the desk will do.

## Do's and Don'ts

- Do keep the brass to the plate, the dial, the rail and the kick plate: a cover, a title slide, a masthead and the top and foot of the desk.
- Do put the facts of a stay first: the room, the dates, the time, the amount.
- Do set every figure that matters in the text face at 600 or 700, and every column of amounts in tabular figures.
- Do check a cover in both schemes: brass by day, navy lacquer with brass by night.
- Don't put body text on the brass; a name, a heading or a short line at most.
- Don't add a gold frame, a rope, a double rule or an ornament under a heading.
- Don't set Forum in capitals for a sentence, and never smaller than a title at 35 px.
- Don't use the lobby green for more than one or two marks a page.
- Don't say "luxurious", "world-class", "seamless" or "elevate".

## Decisions

- Purpose first: the front desk's own documents, the welcome letter, the folio, the group confirmation and the concierge's itinerary, so the design is for facts handed over a counter, not for a menu, an invitation or a dining room.
- The cover is a plate of brushed brass, `#a9873e`, because brass is what a guest touches and remembers at a grand hotel: the plate by the door, the dial over the lift, the rail of the desk. Its streaks and its sheen are one hue's own range, brass from `#a1803a` to `#c4a55f`, the look of a real metal (D-15).
- The brass plate's type is navy `#101a33` at 5.1:1, because brass is a mid tone and white on it would fail; the darker streaks are faint, so the darkest point of the plate keeps the type at 4.65:1 (D-67).
- By night the band is navy lacquer `#172856` with cream type, not the brass, because a light plate on a dark page would be the brightest thing in the room (D-17); the dial is redrawn in brass on it and a plate of brass runs along its foot, so the night cover still carries the card.
- Navy ink `#14224a` as the one accent, kept to links, one action and a figure, because navy and brass are the livery of a hotel's front desk; it is drawn deeper than a corporate navy so it stays apart from the catalogue's other blues.
- By night the primary becomes brass `#c9b27a`, because on a navy page the hotel's light comes from its brass, and a pale blue link would read as another design's.
- Cream card `#f8f4ea` with an ink tinted toward navy (D-13), because the Purpose names the desk's printed card; a folio prints on it with colour only in type and rules, never a slab of brass (D-18).
- Navy, green and bronze sit at three lightnesses by day and blue, brass and pale green by night, because an occupancy chart is printed in grey and read without colour vision (D-19).
- Forum over Libre Caslon Text: Forum's inscriptional letters give a hotel's name its gravity without capitals, and Caslon is a working text face with a true italic and bold (D-20, D-29) and figures that are lining by default and tabular on request (D-28).
- Forum in mixed case only: a sentence in capitals is shouting at a guest, and the deck sets every slide title in `headline-lg`, so its lower case is what keeps a title readable.
- Figures and section headings in Caslon at 600 and 700 (`display-md` and `display-sm` at 600, `headline-md` and `headline-sm` at 700): Forum has one light weight, so the amount due on a folio, which the invoice sets in `headline-md`, or the number of rooms held on a slide wins by weight beside a title in Forum (D-28). Forum keeps the names and titles, `display-lg` and `headline-lg`, where its letters are large enough to carry their weight.
- The text face's punctuation and signs are taken out of its tabular figures, because its tabular comma and point are as wide as a figure and spread "$4,862.40" apart; the figures still line up in a column.
- The text face's hyphen is left out of its subset and drawn by the fallback serif, because Caslon draws it 0.46 em wide and a room number, a phone number or an invoice id would read as joined by dashes; its en dash and minus stay.
- Forum's figures only where size wins: Forum has one light weight, so it sets a figure only in a title, a section's number or a figure filling a slide, and every figure read beside words of its own size is in Caslon at 600 or 700 (D-28).
- `display-md` and `display-sm` at 600, not 700: the deck measures a statement, a quote and a closing line in zeros, and Caslon's bold letters run 0.90 of its zero, which leaves a word alone on a slide's last line; at 600 they run 0.87, and a figure set in them is still the heaviest thing on its slide.
- `--gradient-brand` is the brushed plate: fine streaks across a brass ground with one soft sheen; by night, navy lacquer with brushed lines and a brass plate along its foot.
- `--gradient-accent` is the same brass with its sheen at the other side, for a social post, and the same navy by night, so a post in a feed carries the plate as a cover does.
- `--gradient-surface` is the desk with a brass rail along its top and a brass kick plate along its foot, because the invoice and the deck read the desk: the rail puts brass on an invoice's first screen above its sheet, and the plate below its last, where no cover is drawn.
- `--pattern` is the floor dial in a cover's top right corner, engraved by day and brass by night, because the dial over the lift is the brass a guest watches while waiting; it is drawn in the corner, clear of every word (D-51), and has no numerals, so no word is baked into an image (D-77).
- `--ornament` is `none`: a heading carries nothing under it, and a cover carries its plate, its dial and its mark.
- `--shadow-1` to `--shadow-3` come from one light above, in navy ink at low opacity by day, and are hairlines by night, lifting by lightness, never a drop shadow on the navy (D-17, D-41).
- `--rule-weight` is 1 px solid: hairlines between the lines of a folio, doubled to 2 px by the templates for its head and total; no dashed, dotted or double rule.
- `--logo`, `--logo-dark` and `--logo-on-primary` give the bell cart in navy with a brass case and brass balls on cream, all navy on the brass plate, and in brass and cream on the navy page and the night cover, because the brass cart that takes a guest's cases up is the front desk's own object, and it carries no letters (D-45). Its crowned arch and the balls on its posts are what make it a grand hotel's bell cart rather than a luggage pictogram, so the arch is drawn large and the deck holds one case.
- `--motion-enter` and `--motion-ambient` are `none` (motion 0): a front desk does not perform.
- Rejected: a navy cover with a gold monogram in a round seal. It is the look of every crested letterhead, and the round seal is another design's mark.
- Rejected: an ivory page with a hairline gold frame round every card and capitals tracked wide. It reads as a dinner invitation, not a folio, and the frame belongs to another design.
