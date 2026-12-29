---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Deep Button
description: An upholsterer's red wool, padded, buttoned and lettered in cream, on the front of quotes, fabric cards and collection notes. The poster's cover is the cushion itself, and it sinks under a hand; a quote draws its cloth to scale by the yard and sews on a button for every hour. For anybody who makes or mends by the piece, and for the customers who have to choose the cloth.
colors:
  primary: "#8c0042"
  on-primary: "#ffffff"
  secondary: "#0f5a4c"
  on-secondary: "#ffffff"
  tertiary: "#6d4a00"
  neutral: "#80565a"
  surface: "#feedee"
  on-surface: "#22171a"
  surface-variant: "#fbd6d6"
  on-surface-variant: "#633640"
  outline: "#97626a"
  error: "#a80f1b"
  band: "#d83c19"
  on-band: "#ffffff"
  label: "#f7ecd9"
  on-label: "#2b1216"
  dark:
    primary: "#ffa7c8"
    on-primary: "#3a0618"
    secondary: "#7fcdb9"
    on-secondary: "#06261f"
    tertiary: "#e8bd62"
    neutral: "#b9929a"
    surface: "#2c1210"
    on-surface: "#fbe7e6"
    surface-variant: "#4a2322"
    on-surface-variant: "#e0b8ba"
    outline: "#a87a7e"
    error: "#ffa79b"
    band: "#a62c14"
    on-band: "#fff1e8"
typography:
  display-lg:
    fontFamily: Bikeshed Deep Button Display, Georgia, serif
    fontSize: 55px
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: -0.02em
  display-md:
    fontFamily: Bikeshed Deep Button Display, Georgia, serif
    fontSize: 44px
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: -0.015em
  display-sm:
    fontFamily: Bikeshed Deep Button Display, Georgia, serif
    fontSize: 35px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Deep Button Display, Georgia, serif
    fontSize: 35px
    fontWeight: 400
    lineHeight: 1.15
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Bikeshed Deep Button Display, Georgia, serif
    fontSize: 28px
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Bikeshed Deep Button Display, Georgia, serif
    fontSize: 22px
    fontWeight: 400
    lineHeight: 1.25
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Deep Button Text, Trebuchet MS, sans-serif
    fontSize: 22px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Deep Button Text, Trebuchet MS, sans-serif
    fontSize: 18px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Deep Button Text, Trebuchet MS, sans-serif
    fontSize: 15px
    fontWeight: 700
    lineHeight: 1.45
    letterSpacing: 0em
  body-lg:
    fontFamily: Bikeshed Deep Button Text, Trebuchet MS, sans-serif
    fontSize: 22px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Deep Button Text, Trebuchet MS, sans-serif
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Deep Button Text, Trebuchet MS, sans-serif
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Deep Button Text, Trebuchet MS, sans-serif
    fontSize: 18px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  label-md:
    fontFamily: Bikeshed Deep Button Text, Trebuchet MS, sans-serif
    fontSize: 15px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  label-sm:
    fontFamily: Bikeshed Deep Button Text, Trebuchet MS, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
rounded:
  sm: 3px
  md: 8px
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
    duration: 140ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 320ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 220ms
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
  sewn-label:
    backgroundColor: "{colors.label}"
    textColor: "{colors.on-label}"
    typography: "{typography.body-lg}"
    rounded: "{rounded.sm}"
    padding: 24px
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

**Purpose.** People bring an upholsterer a chair they cannot throw away and a cloth they cannot choose. Deep Button makes the three papers that settle it, a quote by the chair, a card for each cloth and the note left where the chair used to stand, and the small site they come from. The reader should want to press the page with a thumb.

**Temperament.** Density 2, tempo 2, motion 2. Big soft names, then plain facts in a quiet text face; the cushion on the poster gives under a hand, and nothing else in the design moves by itself.

**Stance.** Bold: covers, title slides, mastheads and social cards are red wool from edge to edge, padded in one corner. Inside, pages are a pale pink with a dark brown ink, plum carries links and the one action, and red comes back in a seam under the title.

**Calling card.** A covered button that pulls the cloth down round it. On the poster seven of them quilt the whole cover and bend the stitched name. They are in a cover's top-right corner in `--pattern`, one finishes the seam under a title in `--ornament`, one is the sample logo, and in a quote there is one for each hour at the bench.

An upholsterer's best work is on the inside, where nobody sees it. What the customer sees is a price and a gap in the room. So the papers show the inside: how much cloth, how many hours, what was broken before anybody touched it. They say it in the shop's own things, cloth off the roll, buttons and a tag on a thread, because a yard is easier to believe when it is drawn.

Headings are in Bikeshed Deep Button Display, a renamed subset of Caprasimo, a fat soft serif with swollen ends, as if every letter had been stuffed. The text is Bikeshed Deep Button Text, a renamed subset of Afacad, narrow and calm, with room on a small card for a long cloth name.

The sample logo is a square cushion drawn in at the middle by one button. It names nobody, so a shop can wear it until it has a mark of its own.

## Colors

The colours are a workroom's: one bolt of red wool, a tin of plum buttons, cream tape, bottle-green gimp and pale pink tissue.

- **Band, tomato wool `#d83c19`, and on-band `#ffffff`:** every cover, title slide, masthead and social card; 4.6:1. By night `#a62c14`, the same wool with the lamp turned down, at 6.4:1.
- **Primary, plum `#8c0042`:** links, the one action, and the buttons; 8.5:1 on the surface. By night `#ffa7c8`.
- **Secondary, bottle green `#0f5a4c`:** a second action, a chart's second series, and Paid. By night `#7fcdb9`.
- **Tertiary, old brass `#6d4a00`:** a chart's third series, and the word that asks for something, such as To pay. By night `#e8bd62`.
- **Label `#f7ecd9` and on-label `#2b1216`:** cream tape sewn to the wool, and the stock of a collection note; 15.0:1. It is the same by night, because it is a thing and not a page.
- **Outline `#97626a`:** rules and field edges, 4.3:1. By night `#a87a7e`.
- **Neutral `#80565a`:** list markers, chart axes and icons.
- **Surface `#feedee` and on-surface `#22171a`:** tissue pink, and an ink with the plum in it. By night `#2c1210` and `#fbe7e6`.
- **Surface-variant `#fbd6d6` and on-surface-variant `#633640`:** table heads, quiet panels and secondary text. By night `#4a2322` and `#e0b8ba`.
- **Error `#a80f1b`:** errors, always with the word, because it is a near neighbour of the band. By night `#ffa79b`.

A cloth keeps its own colour on its card and on a quote, by day and by night: it is a sample, and a sample that changed with the lamp would be no use. For charts, use plum, bottle green and brass, then the neutral, then hatching, and label the parts directly. A quantity is a ramp from the pale panel to plum.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 15.4:1 | 14.7:1 |
| on-surface-variant on surface | 8.7:1 | 9.8:1 |
| primary on surface (links) | 8.5:1 | 9.7:1 |
| on-primary on primary | 9.6:1 | 9.5:1 |
| on-band on band | 4.6:1 | 6.4:1 |
| error on surface | 6.8:1 | 9.4:1 |
| on-label on label | 15.0:1 | 15.0:1 |

## Typography

Scale ratio 1.25, a major third, from an 18 px body: 18, 23, 28, 35, 44 and 55 px, with 15 and 14 px for small print.

- **Display, 55, 44 and 35 px:** a cover's title and a section's title, tracked in by 0.02 to 0.01 em so the fat letters sit shoulder to shoulder.
- **Headline, 35, 28 and 23 px:** a piece in a quote and its price, a cloth's name.
- **Title, 23, 18 and 15 px at 700:** in the text face, for a room or a line that has to be found again.
- **Body, 23, 18 and 15 px at 400:** 18 px at 1.6 is the reading size, because the text face is narrow and small for its size; 23 px for a lede; 15 px for notes.
- **Label, 18, 15 and 14 px at 700:** buttons, table heads and a badge.

The display face has one weight and no italic: never ask for either. The text face runs from 400 to 700, with an italic for the name of a cloth in a sentence. Its figures are all one width, so a column of prices lines up. In print body is 11 pt and the smallest label 8.5 pt.

## Layout

A 12-column grid, 1120 px wide with 32 px gutters and margins of at least 24 px; one column with 16 px margins on a phone. Prose keeps to about 65 characters a line. A quote is a US Letter sheet with 0.75 in margins, a fabric card is about 3.75 in wide and a collection note 4 in. A deck is 16:9 with one idea a slide.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 48 px. Words are set from the left. On a cover the words stand on plain wool or on a sewn label, and never on a button. At 320 px the display sizes step down one level.

## Elevation & Depth

Paper lies on the desk: a card has `--shadow-1`, a quote `--shadow-2`, and `--shadow-3` is for a dialog. All of them are short, plum-brown and fall straight down. The cushion's depth is in its picture and is lit from the upper left. Give a thing a line round it or a shade under it, not both.

The **surface gradient** behind every sheet is one pale pink, a little lighter toward its foot.

## Shapes

Corners are sm 3 px for a label or a tag, md 8 px for buttons and cards, and lg 16 px for a quote. A swatch has square corners and a pinked edge, teeth 10 px wide, because that is how a sample is cut. A tag has its two top corners taken off, for the thread.

The **pattern** is padded cloth in a cover's top-right corner, inside the last 208 px of its 1600 px tile both ways. Its folds are open lines and its buttons are solid, so it holds at half strength. It is drawn for the wool; on a pale page use the ornament. The **ornament** is a piped seam with a row of stitches under it and one button at the end.

## Motion & Micro-interaction

A section settles 8 px into its place in 320 ms, once; `--motion-ambient` is `none`.

The poster's cushion answers a hand. Press it and the wool sinks, the folds deepen and the stitched name bends with the cloth; let go and it fills out again, quickly and then slowly, as wadding does, and is still inside four seconds. A mouse that only passes over leaves a shallow track. From the keyboard, the arrows move the hand and Space leans on it. It is the page's own picture lit again, so at rest nothing is running and nothing has changed. With reduced motion, without a script or on a slow device the picture stays still, and print shows it whole.

Everything else uses the motion tokens: 140 ms for a state change, 320 ms for something arriving, 220 ms for it leaving.

## Voice & Content Strategy

Deep Button writes as an upholsterer talks with tacks in the mouth: short, exact and fond of the furniture. `VOICE.md` holds the detail:

- **Tone:** warm, exact and unhurried, because the work takes four weeks and saying so is kinder than not.
- **Prices:** the measure, then the rate, then the sum: 7 yards at $48, $336.
- **Faults:** what we found, before we touched it: Two springs through the webbing.
- **Figures:** digits for yards, hours, inches and dollars; words for one to nine chairs or people.
- **Headlines:** sentence case, the piece first: Your wing chair is back on Friday.
- **Dates:** Friday, April 2; times as 9:30 am.

## Components

- **Cushion:** padded wool with a name stitched across it, for the top of a page. It is whole as a picture and sinks under a hand when its script runs: `@components/cushion/cushion.html`
- **Quote by the chair:** each piece with its cloth drawn to scale by the yard and a covered button for every hour, then the sum by cloth and bench: `@components/chair-quote/chair-quote.html`
- **Fabric card:** a pinked swatch buttoned to a card, with what the cloth is made of, how wide it is, what it can take and how to clean it. Four weaves, any dye, and a small one for a row: `@components/fabric-card/fabric-card.html`
- **Collection note:** a cream tag to leave by the door: what was taken, when it is back, what was wrong with it and what is still to pay: `@components/collection-note/collection-note.html`
- **Buttons:** plum `button-primary` and green `button-secondary`, both with white type by day and near-black by night; label-lg, md corners, 48 px high. One primary action a page. On the wool a button is cream, or stands on a label.
- **Sewn label:** cream tape with a row of stitches at each end, for the few words on a cover.
- **Link:** plum, underlined; pale pink by night.
- **Card:** a raised near-white with `--shadow-1`, md corners and no border.
- **Callout:** surface-variant with md corners, for a note such as "If we find a broken rail, we stop and call you".
- **Table:** `table-header` in label-md on surface-variant; rows ruled 1 px in the outline colour; sums right-aligned.
- **Divider:** a 2 px rule, or the piped seam between two parts of a page.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** label-sm in plum on surface-variant, for a status such as On the bench.
- **Status done:** label-md in green beside Paid, always with the word.
- **Highlight:** title-md in brass, for To pay.
- **Icon:** neutral, line-drawn at text size; never a needle and thread or a pair of scissors.
- **Error text:** the error colour, saying what is wrong and what to do.
- **Code:** the reader's monospace on surface-variant; an upholsterer's papers rarely need it.

## Do's and Don'ts

- Do draw the cloth to scale: every strip in one quote uses the same length for a yard.
- Do count the buttons against the hours before you send a quote.
- Do write down what was broken before the chair leaves the house.
- Do send a swatch with the card, because a screen shows neither the weight of a cloth nor its true colour.
- Don't set words over a button or a fold.
- Don't print red type on pink. Red is a ground here, and plum is the ink.
- Don't stretch the wool's picture or turn it. Its light comes from the upper left.
- Don't write "lovingly restored", "bespoke" or "timeless".

## Decisions

- The calling card is the covered button, because it is the one thing in the trade that is pulled tight on purpose, and it can count hours as well as hold cloth (Purpose, D-05, D-10).
- The band is a tomato wool, `#d83c19`. An old club chair would be bottle green or oxblood; this shop has a red bolt and is not shy of it (Purpose, D-17).
- Plum is the accent and not red, because red type on a pink page would be the band shouting twice. Plum is the colour of the buttons, so a link and a button are the same thing (D-14).
- The ground is tissue pink, `#feedee`, a tint of the plum (D-13, D-83).
- On-band is white. Cream would be nearer the thread and measures 3.9:1 on the wool, so cream is kept for labels, which carry dark ink.
- The poster's cover is one picture of padded wool with the name stitched on it, lit once from the upper left. The name is also a real heading, and the few words beside it are real text on a sewn label, because words must never lie in a fold (D-51, D-77).
- The wool gives under a hand because that is what anybody does with a cushion. The script lights the same picture again from a map of how its cloth lies, so there is no second picture to fall out of step with, and it stops when the wool has filled out (D-43, Temperament).
- The cloth in a quote is drawn to scale. Customers ask why a chair takes seven yards; a strip seven yards long beside one two yards long answers it.
- Hours are buttons in rows of eight, so a big number can be counted by rows.
- A swatch keeps its colour by night. The four dyes in `fabric-card.css` are fixed for that reason; `--dye` takes any colour.
- The collection note is cream by day and by night, with the same ink, because it is a tag tied to a chair.
- Caprasimo over Afacad: the first is round and padded, and the second is narrow enough for a card. Neither is a face that interfaces use (D-21).
- The body is 18 px, because Afacad has a small lower case and 16 px of it reads like 14 of most faces (D-23). The scale ratio is 1.25, so the fat face has room to be fat (D-24).
- The buttoned corner is `--pattern` and the piped seam is `--ornament`: a cover gets the cushion, a page gets its edge (D-39).
- Shadows are plum-brown, short and straight down, as on a bench under a window. `--surface-raised` is a step lighter than the ground, so a card needs no line (D-35, D-41).
- `--initial-letter` is `normal`: a quote has no drop cap. `--motion-enter` is a settling of 8 px, once (D-42).
- Quill Street Upholstery, its two people, their customer and their cloths are invented (D-56).
- Rejected: brown leather, brass studs and a serif in gold. It is a gentlemen's club, and nobody brings a club their footstool.
- Rejected: a page of line-drawn chairs. They would be pretty and would say nothing about what the work costs.
