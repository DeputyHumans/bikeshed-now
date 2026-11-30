---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Bingo
description: Bingo night at the community hall. Covers are dabber green with translucent ink blots dabbed across them and a corner of a ticket in the top right, the called number is set big and heavy, and the same blots sit in the corner of the desk under every sheet. For session cards, prize lists, the caller's sheet and the hall-hire invoice.
colors:
  primary: "#4b14a8"
  on-primary: "#ffffff"
  secondary: "#1d8139"
  on-secondary: "#ffffff"
  tertiary: "#ce7600"
  neutral: "#6d746e"
  surface: "#f8fcf2"
  on-surface: "#141b13"
  surface-variant: "#ecf3e8"
  on-surface-variant: "#46534a"
  outline: "#c3cfbf"
  error: "#b3261e"
  band: "#2bd04f"
  on-band: "#0b1f10"
  dark:
    primary: "#b489ff"
    on-primary: "#120d1a"
    secondary: "#58df4d"
    on-secondary: "#0d1209"
    tertiary: "#f3df7e"
    neutral: "#7d8a7a"
    surface: "#131710"
    on-surface: "#e8efe4"
    surface-variant: "#1c2218"
    on-surface-variant: "#adbaa8"
    outline: "#323c2d"
    error: "#ff8f86"
    band: "#022f18"
    on-band: "#e8f5ea"
typography:
  display-lg:
    fontFamily: Bikeshed Bingo Display, Arial, sans-serif
    fontSize: 61px
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: -0.012em
  display-md:
    fontFamily: Bikeshed Bingo Display, Arial, sans-serif
    fontSize: 49px
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: -0.012em
  display-sm:
    fontFamily: Bikeshed Bingo Display, Arial, sans-serif
    fontSize: 39px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Bingo Display, Arial, sans-serif
    fontSize: 31px
    fontWeight: 400
    lineHeight: 1.15
    letterSpacing: -0.005em
  headline-md:
    fontFamily: Bikeshed Bingo Display, Arial, sans-serif
    fontSize: 25px
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: 0em
  headline-sm:
    fontFamily: Bikeshed Bingo Text, Arial, sans-serif
    fontSize: 20px
    fontWeight: 800
    lineHeight: 1.3
    letterSpacing: -0.005em
  title-lg:
    fontFamily: Bikeshed Bingo Text, Arial, sans-serif
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Bingo Text, Arial, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Bingo Text, Arial, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Bingo Text, Arial, sans-serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Bingo Text, Arial, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Bingo Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Bingo Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.01em
  label-md:
    fontFamily: Bikeshed Bingo Text, Arial, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.01em
  label-sm:
    fontFamily: Bikeshed Bingo Text, Arial, sans-serif
    fontSize: 12px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.06em
rounded:
  sm: 4px
  md: 10px
  lg: 18px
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
    duration: 260ms
    timingFunction: cubic-bezier(0.2, 0.9, 0.3, 1)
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
  called-number:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.display-md}"
  icon:
    textColor: "{colors.neutral}"
  error-text:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
    typography: "{typography.body-md}"
---

## Overview

**Purpose.** For the regulars of a community hall's bingo nights and the volunteers who run them: the session card that says which games are played tonight, the prize list pinned by the door, the caller's sheet of calls and the invoice for hiring the hall. A reader should feel the hall's lights come up and the first ball being called: loud, friendly and easy to follow with a dabber in one hand.

**Temperament.** Density 2, tempo 3, motion 1. A session card holds a night's games without crowding, the called number jumps from the page at three times the reading size, and a sheet arrives with a single dab.

**Stance.** Bold: covers, title slides and mastheads are dabber green from edge to edge, with dark ink on them by day and a deep hall green with neon blots by night; inside a document, colour returns to links, one figure and the corner of the desk.

**Calling card.** Translucent dabber blots, carried by --gradient-surface and --pattern: crisp neon discs with the ink pooled darker at the rim, two or three overlapping in a corner of the desk under every sheet and slide and across the foot of every cover, and a corner of a bingo ticket with two numbers dabbed in the top right of the cover, drawn in `--pattern`.

Bingo is set for a hall, not an office. Its ground is a pale, green-tinted ticket paper and its ink a deep green-black; its covers are the colour of the dabber most of the room is holding, and its links and called numbers are the violet of the second one. Nothing about it is quiet, but every figure is plain: the price of a book, the prize for a full house and the hall's fee all read at a glance.

Two faces share the work. Bikeshed Bingo Display, a renamed subset of Titan One, sets the called number, the title and the headings: round, heavy letters with a cheerful weight that holds up when a number is called across a room. Bikeshed Bingo Text, a renamed subset of Plus Jakarta Sans, sets everything read, with a true italic, a bold and tabular figures for the prize table.

The sample logo is a dabber caught in the act: the squat bottle held tip down and tilted twenty degrees, its domed foam tip just lifted from the crisp blot it has left, the tool every regular brings and the mark it makes. It carries no letters, so it never contradicts the name a club gives itself; a club replaces it with its own mark.

## Colors

The palette is a dabber case: the neon green is the cover, a deep violet dabber is the accent, a darker green answers it, and a warm orange is the rare third. By night each colour turns to the neon of a dabber under the hall's lights.

- **Primary, dabber violet `#4b14a8`:** links, the main action and the called number, in the ink of the second dabber most regulars carry. By night the bright `#b489ff`.
- **On-primary, white:** text on primary. By night the dark ink `#120d1a`, since the night primary is light.
- **Band, dabber green `#2bd04f`, and on-band `#0b1f10`:** the ground of every cover, title slide and masthead by day, with dark ink at 8.4:1. By night the band is a deep hall green `#022f18` with light ink `#e8f5ea` at 13:1, and the blots glow on it.
- **Secondary, ticket green `#1d8139`:** a second action, a second series in a chart, a winner's line. By night the neon `#58df4d`.
- **Tertiary, dabber orange `#ce7600`:** the third series of a chart and nothing else, never text. By night `#f3df7e`.
- **Neutral `#6d746e`:** list markers, chart axes and icons.
- **Surface `#f8fcf2` and on-surface `#141b13`:** a pale, green-tinted ticket paper and a green-black ink. By night `#131710` and `#e8efe4`, kept short of white.
- **Surface-variant `#ecf3e8` and on-surface-variant `#46534a`:** table heads, callouts, notes and captions. By night `#1c2218` and `#adbaa8`.
- **Outline `#c3cfbf`:** rules and the edge of a field. By night `#323c2d`.
- **Error `#b3261e`:** errors, always with the word. By night `#ff8f86`.

For charts, use the violet, the green and the orange, then the neutral: by day they sit at lightnesses of 0.39, 0.53 and 0.65, and by night 0.72, 0.80 and 0.90, so three bars side by side stay apart in grey as well as in colour, each at 3:1 or more on the page. A quantity is a ramp of violet from the outline to the primary.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 16.9:1 | 15.5:1 |
| on-surface-variant on surface | 7.8:1 | 9.0:1 |
| primary on surface (links) | 10.3:1 | 6.9:1 |
| primary on surface-variant | 9.4:1 | 6.2:1 |
| on-primary on primary | 10.7:1 | 7.3:1 |
| on-band on band | 8.4:1 | 13.1:1 |
| on-secondary on secondary | 4.9:1 | 10.9:1 |
| error on surface | 6.3:1 | 8.2:1 |

The blots on a cover are drawn in greens only, a paler, yellower green inside and a deeper green ring at the rim. The blots sit in the cover's bottom right, and on a post two of them are tucked into its bottom right corner, so the title, the lede and the byline sit on the flat band. Two things do fall on a blot: a closing slide's number, and the amount on the design page's small phone card, whose words run into the cover's corner. Both keep their contrast, because a blot's rim is drawn faint enough: measured under every line of text, the lowest ratio is 7.3:1 by day and 5.3:1 by night, on that card's rim, and 13.1:1 on the night band itself.

## Typography

Scale ratio 1.25, from a body size of 16 px: 13, 16, 20, 25, 31, 39, 49 and 61 px. A major third gives the called number room to shout and still leaves a calm reading size; the deck sets its own sizes on top of it.

- **Display, 61, 49 and 39 px:** the session's title, the called number, the prize for a full house. Titan One at its one weight, which is already heavy, tracked in by about a hundredth of an em, leading 1.08 to 1.1.
- **Headline, 31 and 25 px in Titan One, and 20 px in the text face at 800:** a game's name on a session card, a slide's title, a section of the prize list.
- **Title, 20, 16 and 13 px at 700:** a prize, a game's rule, a column head.
- **Body, 19, 16 and 14 px at 400:** 16 px at 1.6 for reading; 19 px for a slide and the lede; 14 px for notes and dense tables.
- **Label, 14, 13 and 12 px at 700:** buttons, table heads, a ticket number. The smallest is tracked by 0.06 em because it is sometimes set in capitals.

In print, body is 10.5 pt and the smallest label 8 pt. Both faces have lining figures by default, so a 1 never reads as an I, and Titan One's zero is narrower than its O. The text face's tabular figures line up the prize column; the display face's figures stay proportional, so a lone called number has no gap after a 1. Both faces draw their hyphen half an em wide, wide enough that a ticket number or a telephone number reads as joined by dashes, so the hyphens are left out of both subsets and the fallback face draws them.

## Layout

A 12-column grid, 1120 px wide with 24 px gutters; prose keeps to about 66 characters (eight columns). A session card is a two-column sheet: games on the left with their prizes on the right, so a regular reads across a line, not down a page. A deck is 16:9 with one call, one prize or one figure a slide. A printed sheet is US Letter with 0.75 in margins, set in one pair of size properties beside its `@page` rule.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 48 px. A game's name sits sm above its rules; games are separated by lg; the called number sits xs above its caption. On a phone at 320 px margins fall to md, two columns stack, and the display sizes step down one level.

## Elevation & Depth

By day a card is the ticket paper on a hall table: a low, soft shadow from one light above, tinted by the green-black ink, never coloured. By night a card is lifted by lightness and edged by a hairline, with no drop shadow. Print drops every shadow and the desk; covers print as drawn.

The **desk** behind every sheet and slide is the surface-variant with three dabber blots in its corners, carried by `--gradient-surface`: two overlapping in the top right, one in the bottom left. Each is a crisp disc of translucent green, paler inside and darker at the rim where the ink pools, as a dabber leaves it. By night the same blots glow on the deep ground. They sit where a sheet does not, so they never fall under a word of an invoice.

## Shapes

Round corners, as a dabber is round: sm 4 px for badges and code, md 10 px for buttons and callouts, lg 18 px for cards and slides, full only for a badge. Rules are 1.5 px of the outline colour, heavy enough to read across a ticket.

The **pattern** is the corner of a bingo ticket, cream with a deep green grid, tipped a few degrees as it lies on a table, with two of its squares dabbed: one in green and one in violet, each with its rim. It sits in the top right of every cover, title slide and post, clear of the words. There is no **ornament**: the blots and the ticket carry the design, and a cover carries no rule under its title.

## Motion & Micro-interaction

A sheet, card or slide arrives with one dab, `--motion-enter`: from a touch larger and transparent to its place in 260 ms, as a dabber lands. Nothing loops, nothing drifts and nothing moves after that (`--motion-ambient` is `none`).

Interface feedback uses the motion tokens: state changes in 120 ms, a surface entering in 260 ms, one leaving in 180 ms. Print shows the page at rest, and a reader who asks for reduced motion sees no entrance at all.

## Voice & Content Strategy

Bingo writes like a good caller: cheerful, quick and never unclear about a number. `VOICE.md` holds the detail:

- **Tone:** warm and brisk. The fun is in the calls' names and the club's own nicknames, never in a prize, a price or a rule.
- **Numbers:** always in digits beside a call's name: "Legs eleven, 11".
- **Headings:** sentence case, short, the game or the night first.
- **Money:** dollars and cents, always: $12.00 a book, $150.00 for a full house.
- **Times:** "eyes down at 7:30", doors and breaks given to the minute.

## Components

- **Buttons:** violet `button-primary` and green `button-secondary`, label-lg, md corners, 44 px high. One primary action a sheet: book a session, pay the hall.
- **Link:** dabber violet, underlined, in the body size.
- **Card:** the ticket paper with `--shadow-2`, lg corners. On a slide, at most three in a row.
- **Called number:** display-md in the primary, alone on its line, with its call's name underneath in body-sm.
- **Callout:** surface-variant with md corners, for the house rules or a change to tonight's games.
- **Table:** `table-header` in label-md on surface-variant, rules of 1.5 px, prizes right-aligned in tabular figures.
- **Divider:** the outline rule between games.
- **Caption:** body-sm in on-surface-variant, for a call's name or a source.
- **Badge:** label-sm in violet on surface-variant, full corners, for Jackpot or Sold out.
- **Icon:** neutral, line-drawn, at text size.
- **Error text:** the error colour with what went wrong and what to do.

## Do's and Don'ts

- Do set the called number in display-md, alone, with its call's name under it.
- Do keep the blots in the desk's corners and across the foot of a cover, and the ticket in the cover's top right.
- Do give every prize and price in dollars and cents, with the game it belongs to.
- Do keep the fun to the calls' names and the club's nicknames.
- Do check a session card in both schemes: the night scheme is how it looks on a phone in a dim hall.
- Don't put a blot or the ticket under body text.
- Don't joke about a prize, a fee or a rule; a regular has to trust them.
- Don't add a second neon colour to the cover: the green is the dabber, and the violet stays a small part of the ticket.
- Don't animate anything that is not arriving, and never loop.
- Don't set running text in Titan One.

## Decisions

- Dabber green `#2bd04f` as the band, with dark ink, because the cover should be the colour most regulars are holding when the first ball is called (Purpose); a neon green this light needs dark words, which it gets at 8.4:1.
- By night the band turns to a deep hall green `#022f18` with light words, so a session card opened on a phone in a dim hall is not a slab of neon, and the blots glow on it as dabber ink does under the hall's lights (Purpose, D-17).
- The calling card is the dabber blot, in `--gradient-surface` and `--pattern`: it is the one mark every bingo ticket carries, and a crisp disc with a pooled rim is unlike any light, haze or soft shape another design draws. Its greens stay within one hue's range on every cover and desk (D-15).
- The blots sit in the desk's corners, outside the sheet, because an invoice or a session card is read across the middle, and a blot under a figure would make it harder to read (D-51).
- The ticket corner in `--pattern` sits in the cover's top right, about 330 by 110 px of a 1600 by 1000 tile, tipped six degrees: it shows on the hero, the title slide and the post and fades before the hero's figure card. It has a grid and no printed numbers, because words never go in an image (D-77), and two dabbed squares make it a ticket rather than a table.
- Titan One for the display: its round, heavy letters read across a hall, and at one weight it never asks for a fake bold (D-29). It has lower case, so a slide title stays in sentence case, and its single weight is heavy enough that a called number is the focal point of any slide (D-32).
- Plus Jakarta Sans for the text: open and friendly at 16 px, with a true italic, a bold and tabular figures, so the prize table lines up and emphasis is never faked (D-20, D-28).
- Dabber violet `#4b14a8` as the one accent: links, one action and the called number. It is the second dabber in most regulars' bags, and a green accent would vanish into a green cover and a green desk; violet points at the one thing to read. Ticket green and orange are a chart's second and third colours, held at three lightnesses so three bars side by side differ in grey (D-14, D-19).
- The violet accent is shared within bold-and-loud with Poster Child's violet. No other hue clears the catalogue's twin check on Bingo's ground except navies at the edge of what a screen can show, which read as a default link. The two designs read apart at a glance: Bingo's cover is dabber green with blots and a ticket, set in Titan One, and Poster Child's is its own violet band and face.
- `--shadow-1` to `--shadow-3` come from one light, soft and tinted by the ink by day; by night a card is lifted by lightness with a hairline edge (D-17, D-41).
- `--surface-raised` is the ticket paper by day and the raised night surface by night; `--glow` is `none`, since the figures win by weight, not light (D-16).
- `--rule-weight` is 1.5 px, so a ticket's lines read across a table without becoming a calling card of their own.
- `--ornament` is `none`: the card lives in the blots and the ticket, and a cover carries no rule or device under its title.
- `--gradient-accent` is the band green with two blots tucked into the bottom right corner, for a social post, so a post in a feed is the same dabbed green as a cover and its byline sits on the plain band.
- `--logo`, `--logo-dark` and `--logo-on-primary` give the dabber in deep green with a green tip on paper, in pale green with a neon tip on the night page, and in green-black with a cream tip on the green band, with a pale form for the night band. A dabber is what regulars carry, and the mark shows it at work, tipped over its own blot, so at 16 px it reads as a dabber dabbing rather than a pill, a glue bottle or, as a ball would, a radio button (D-45).
- `--motion-enter` is one dab in 260 ms (motion 1), and `--motion-ambient` is `none`: nothing on a session card should move while a number is being called (D-43).
- Rejected: a cream ticket-paper design with a printed grid on every page and red numerals. Faithful to the ticket, but it looks like a form, and it loses the noise of the hall.
- Rejected: a dark hall with neon outlines and glowing numbers. Exciting on a screen, but it prints as a slab of toner, and a prize list has to be pinned to a noticeboard.
