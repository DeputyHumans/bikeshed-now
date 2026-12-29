---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Shear Line
description: A locksmith's steel and brass on a strong blue, for key schedules, job sheets and handover cards. The poster's cover is a row of pins riding on a real key, and the key slides under a hand; a schedule says which key opens which door with pins that meet on one line, or do not. For anybody who has to say who may go where, and what was done while they were out.
colors:
  primary: "#2b3fd6"
  on-primary: "#ffffff"
  secondary: "#704a00"
  on-secondary: "#ffffff"
  tertiary: "#9c1f4d"
  neutral: "#59607c"
  surface: "#e4ecf9"
  on-surface: "#191b24"
  surface-variant: "#cdd6f3"
  on-surface-variant: "#3b4263"
  outline: "#646d93"
  error: "#b00f1f"
  band: "#2b3fd6"
  on-band: "#ffffff"
  dark:
    primary: "#a9b6ff"
    on-primary: "#0c1240"
    secondary: "#ecc067"
    on-secondary: "#2a1b00"
    tertiary: "#ff9ebd"
    neutral: "#949bb8"
    surface: "#11142a"
    on-surface: "#e9ebf8"
    surface-variant: "#262c4e"
    on-surface-variant: "#bcc3e0"
    outline: "#7f88ad"
    error: "#ffa19b"
    band: "#1f2c9c"
    on-band: "#f3f5ff"
typography:
  display-lg:
    fontFamily: Bikeshed Shear Line Display, Verdana, sans-serif
    fontSize: 40px
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: -0.03em
  display-md:
    fontFamily: Bikeshed Shear Line Display, Verdana, sans-serif
    fontSize: 33px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.025em
  display-sm:
    fontFamily: Bikeshed Shear Line Display, Verdana, sans-serif
    fontSize: 28px
    fontWeight: 400
    lineHeight: 1.14
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Bikeshed Shear Line Display, Verdana, sans-serif
    fontSize: 28px
    fontWeight: 400
    lineHeight: 1.15
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Bikeshed Shear Line Display, Verdana, sans-serif
    fontSize: 23px
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: -0.02em
  headline-sm:
    fontFamily: Bikeshed Shear Line Display, Verdana, sans-serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.25
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Shear Line Text, Verdana, sans-serif
    fontSize: 19px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Shear Line Text, Verdana, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Shear Line Text, Verdana, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.45
    letterSpacing: 0em
  body-lg:
    fontFamily: Bikeshed Shear Line Text, Verdana, sans-serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Shear Line Text, Verdana, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Shear Line Text, Verdana, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Shear Line Text, Verdana, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  label-md:
    fontFamily: Bikeshed Shear Line Text, Verdana, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  label-sm:
    fontFamily: Bikeshed Shear Line Text, Verdana, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
rounded:
  sm: 2px
  md: 4px
  lg: 8px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 28px
  xl: 44px
motion:
  state-change:
    duration: 120ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 280ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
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
    height: 48px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 16px
    height: 48px
  link:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.body-md}"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 24px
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
  caption:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.body-sm}"
  badge:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.primary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.sm}"
    padding: 8px
  status-done:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
    typography: "{typography.label-md}"
  highlight:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.tertiary}"
    typography: "{typography.title-md}"
  icon:
    textColor: "{colors.neutral}"
  error-text:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
    typography: "{typography.body-md}"
  code:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.sm}"
    padding: 4px
---

## Overview

**Purpose.** A locksmith's work cannot be seen and should not be explained in full. Shear Line makes the papers that say enough: which key opens which door, what was done while you were at work, and how many keys there ought to be on the hook. The reader should trust the shop before the van has left.

**Temperament.** Density 3, tempo 3, motion 2. Wide level names, tight tables, nothing out of line; the key on the poster slides under a hand, and nothing else in the design moves by itself.

**Stance.** Bold: covers, title slides, mastheads and social cards are one strong blue from edge to edge, with a row of pins standing on a key in the corner. Inside, pages are a very pale blue with a blue-black ink, and brass is kept for counting.

**Calling card.** A steel pin standing on a brass one, and the level the two meet at. When every joint is on one line the lock turns. On the poster a whole row of them rides on a real key. Eight stand in a cover's top-right corner in `--pattern`, the key's cut edge runs under a title in `--ornament`, three make the sample logo, a key schedule answers Yes or No with them, and a chart counts with the brass ones alone.

Inside the lock on your front door are five or six small pins cut in two. The wrong key leaves the cuts at different heights and they jam. The right one brings every cut to the same height, and the barrel is free. That height is called the shear line. It is the best picture there is of things agreeing, and these papers use it for that: where the joints are level, the answer is yes.

Headings are in Bikeshed Shear Line Display, a renamed subset of Krona One, wide, low and level, like letters stamped in the head of a key. The text is Bikeshed Shear Line Text, a renamed subset of Cantarell, open and plain at the size of a table.

The sample logo is three pins on a cut key, with their joints on one line. It names nobody, so a shop can wear it until it has a mark of its own.

## Colors

The colours are a lock's and a van's: blue enamel, steel, brass and the red of a warning tag.

- **Band, van blue `#2b3fd6`, and on-band `#ffffff`:** every cover, title slide, masthead and social card; 7.5:1. By night `#1f2c9c`, the same enamel in the dark, at 10.2:1.
- **Primary, the same blue `#2b3fd6`:** links, the one action, and the word Opens; 6.3:1 on the surface. By night `#a9b6ff`.
- **Secondary, old brass `#704a00`:** a second action, and a chart's second series. By night `#ecc067`.
- **Tertiary, tag red `#9c1f4d`:** a chart's third series, and the thing that needs doing today. By night `#ff9ebd`.
- **Outline `#646d93`:** rules and field edges, 4.3:1. By night `#7f88ad`.
- **Neutral, steel `#59607c`:** list markers, chart axes and icons. By night `#949bb8`.
- **Surface `#e4ecf9` and on-surface `#191b24`:** the palest blue, and a blue-black ink. By night `#11142a` and `#e9ebf8`.
- **Surface-variant `#cdd6f3` and on-surface-variant `#3b4263`:** table heads, quiet panels and secondary text. By night `#262c4e` and `#bcc3e0`.
- **Error `#b00f1f`:** errors, always with the word. By night `#ffa19b`.

A pin is steel over brass by day and by night, because that is what it is made of. Brass and steel are drawn, never typed: text is ink or blue. For charts, use blue, brass and tag red, then the neutral, then hatching, and label the parts directly. A quantity is a ramp from the pale panel to blue.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 14.4:1 | 15.3:1 |
| on-surface-variant on surface | 8.2:1 | 10.4:1 |
| primary on surface (links) | 6.3:1 | 9.4:1 |
| on-primary on primary | 7.5:1 | 9.2:1 |
| on-band on band | 7.5:1 | 10.2:1 |
| error on surface | 6.0:1 | 9.4:1 |

## Typography

Scale ratio 1.2, a minor third, from a 16 px body: 16, 19, 23, 28, 33 and 40 px, with 14 and 13 px for small print. The display face is very wide, so it needs little size to be large.

- **Display, 40, 33 and 28 px:** a cover's title and a section's title, tracked in by 0.03 to 0.02 em.
- **Headline, 28, 23 and 19 px:** a sheet's title, a count on a card, the sum at the foot of a bill.
- **Title, 19, 16 and 14 px at 700:** in the text face, for a door, a time or a line that has to be found again.
- **Body, 19, 16 and 14 px at 400:** 16 px at 1.6 is the reading size; 19 px for a lede; 14 px for notes.
- **Label, 16, 14 and 13 px at 700:** buttons, table heads and a badge.

The display face has one weight and no italic: never ask for either. The text face has 400 and 700, and an italic at 400. In print body is 10.5 pt and the smallest label 8.5 pt.

## Layout

A 12-column grid, 1120 px wide with 24 px gutters and margins of at least 24 px; one column with 16 px margins on a phone. Prose keeps to about 68 characters a line. A key schedule and a job sheet are each one US Letter page with 0.75 in margins; a handover card is 5.25 by 4.1 in. A deck is 16:9 with one idea a slide.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 28 px, xl 44 px. Everything that can share a baseline does, across columns as well as along a line. At 320 px the display sizes step down one level, and a schedule folds so that each door has its keys beneath it.

## Elevation & Depth

Paper lies on the counter: a card has `--shadow-1`, a sheet `--shadow-2`, and `--shadow-3` is for a dialog. All are short, blue-black and fall straight down. The metal's depth is in its picture and is lit from the left. Give a thing a line round it or a shade under it, not both.

The **surface gradient** behind every sheet is one pale blue, a little lighter toward its foot.

## Shapes

Corners are sm 2 px for a card or a tag, md 4 px for buttons and sheets, and lg 8 px for a dialog. A pin is flat on top and tapers to its foot. The cut edge of a key is a row of flats joined by slopes, never a saw.

The **pattern** is eight pins standing on a key, in a cover's top-right corner, inside the last 208 px of its 1600 px tile both ways. Every joint is at one height, which is the point of it, so never let it be cropped above that line. It is drawn for the blue; on a pale page use the ornament. The **ornament** is the cut edge of a key and the groove along it.

## Motion & Micro-interaction

A section comes up 8 px to its level in 280 ms, once; `--motion-ambient` is `none`.

The poster's lock answers a hand. Slide the key and each pin rides up and down over its cuts, brass below and steel above, and the joints leave the line; let go and the key runs home, and every joint comes level again within two seconds. From the keyboard, the arrows move the key one cut at a time and Escape sends it home. At rest nothing is running. With reduced motion, without a script or on a slow device the picture stays still, and print shows it whole.

Everything else uses the motion tokens: 120 ms for a state change, 280 ms for something arriving, 200 ms for it leaving.

## Voice & Content Strategy

Shear Line writes as a locksmith talks on a doorstep: plain, level, and careful about what is said out loud. `VOICE.md` holds the detail:

- **Tone:** calm and exact. People call a locksmith on a bad day.
- **Doors:** by the name the household uses: Garden door, Files, Side gate.
- **Work:** the time, what was done, and what was left alone.
- **Prices:** what each costs and how many, then the sum: 7 cylinders at $18, $126.
- **Figures:** digits for times, money and keys on a card; words for one to twelve in a heading.
- **Never written down:** the cuts of a real key, a code, or an address beside a key.

## Components

- **Lock:** steel pins on brass ones over the cut edge of a key, for the top or the foot of a page. It is whole as a picture, and the key slides when its script runs: `@components/lock/lock.html`
- **Key schedule:** doors down, up to four keys across, and in each place five pins that meet on the line or do not, with the word beside them: `@components/key-schedule/key-schedule.html`
- **Job sheet:** one visit: what was asked for, what was done and when, what it comes to, and what was left alone: `@components/job-sheet/job-sheet.html`
- **Pin chart:** three to eight small counts as brass pins: `@components/pin-chart/pin-chart.html`
- **Handover card:** how many keys there are and what to do when there is one fewer, on a card with a key-cut foot: `@components/handover-card/handover-card.html`
- **Buttons:** blue `button-primary` and brass `button-secondary`, both with white type by day and near-black by night; label-lg, md corners, 48 px high. One primary action a page. On the blue a button is white.
- **Link:** blue, underlined; pale blue by night.
- **Card:** a raised near-white with `--shadow-1`, md corners and no border.
- **Callout:** surface-variant with md corners, for a note such as "The office window does not lock".
- **Table:** `table-header` in label-md on surface-variant; rows ruled 1 px in the outline colour; sums right-aligned.
- **Divider:** a 2 px rule, or the key's edge between two parts of a page.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** label-sm in blue on surface-variant, for a status such as Booked.
- **Status done:** label-md in brass beside Paid, always with the word.
- **Highlight:** title-md in tag red, for the thing to do today.
- **Icon:** neutral, line-drawn at text size; never a padlock, a shield or a keyhole.
- **Error text:** the error colour, saying what is wrong and what to do.
- **Code:** the reader's monospace on surface-variant.

## Do's and Don'ts

- Do keep every joint on one line wherever pins mean yes, and off it wherever they mean no.
- Do write the word beside the pins: Opens, or No.
- Do count the keys on the card against the keys in the hand.
- Do say what you saw and did not touch.
- Don't draw a customer's real cuts, print a key code, or put an address on a card that hangs by the keys.
- Don't set type in brass or steel. They are materials here.
- Don't tilt the pins, or crop them above their joints.
- Don't write "peace of mind", "security solutions" or "your trusted partner".

## Decisions

- The calling card is the joint between two pins, because it is the thing the trade is about, few people have seen it, and it says yes and no without a tick or a cross (Purpose, D-05, D-10).
- The band is a van blue, `#2b3fd6`. Security firms use navy, black and yellow; a locksmith who comes at night should look like somebody you would let in (D-17).
- Blue is the accent as well as the band, because brass type measures too low on a pale page and steel is grey. The metals are kept for drawing (D-14).
- The ground is `#e4ecf9`, a tint of the blue (D-13, D-83).
- By night the band is `#1f2c9c`, deeper than the day's, so the metal is still the brightest thing on it.
- The poster's cover is one row of pins on one key, square on and lit from the left, with the name as real text in the headroom above. Every joint is level when the page opens, because the first thing seen should be the lock agreeing (D-51, D-77).
- The top pins are steel and the bottom ones brass. Many locks have brass in both, and then nobody can see the joint.
- The key slides because that is all a key does before it turns. When it is let go it runs home, so the page is never left with its joints out of line (D-43, Temperament).
- In a schedule the pins are the same two drawings in every place. They are a sign and not a record, so nobody can cut a key from them.
- The key's name goes above each column and is repeated beside each answer on a phone, because a folded table that says only Yes is no use at a door.
- A count is a brass pin with no steel on it, because steel over brass means yes or no. It is for small whole numbers; a line or a table does the rest.
- Krona One over Cantarell: the first is as wide as a nameplate, and the second is easy to read small. Neither is a face that interfaces use (D-21).
- The scale ratio is 1.2, because Krona One is so wide that 40 px of it fills a line (D-24).
- The pins on a key are `--pattern` and the key's edge is `--ornament`: a cover gets the lock, a page gets the key (D-39).
- Shadows are blue-black, short and straight down. `--surface-raised` is a step lighter than the ground, so a card needs no line (D-35, D-41).
- `--initial-letter` is `normal`: a job sheet has no drop cap. `--motion-enter` is a rise of 8 px, once (D-42).
- Cobb Street Lock and Key, its two people, Linden Court and every count here are invented (D-56).
- Rejected: a padlock, a shield and a keyhole in black and yellow. It is every alarm company, and it sells fear.
- Rejected: a lock cut open and labelled like a textbook. A customer needs to know which key opens which door, and it would not say.
