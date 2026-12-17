---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Plié
description: A neighbourhood dance school, hung on a barre. Covers are periwinkle with coral silk thrown over a wooden barre, every class in the timetable is a length of silk that dips as far as it is hard, and the menu is a barre that bends and rises. For timetables, recital programmes and first letters, for ages 3 to 80.
colors:
  primary: "#4c1b82"
  on-primary: "#ffffff"
  secondary: "#00695f"
  on-secondary: "#ffffff"
  tertiary: "#85560f"
  neutral: "#706a88"
  surface: "#f2f1fe"
  on-surface: "#1c1a23"
  surface-variant: "#e1ddf8"
  on-surface-variant: "#574e70"
  outline: "#7d759c"
  error: "#a11238"
  band: "#b4acfa"
  on-band: "#25124f"
  bar: "#fff8ef"
  on-bar: "#25124f"
  silk: "#ff8d79"
  on-silk: "#2a0b12"
  dark:
    primary: "#e88a69"
    on-primary: "#241017"
    secondary: "#45c0b4"
    on-secondary: "#1c172b"
    tertiary: "#e2ba72"
    neutral: "#978fae"
    surface: "#1c172b"
    on-surface: "#eeebf6"
    surface-variant: "#30284a"
    on-surface-variant: "#c0b7d8"
    outline: "#887ca8"
    error: "#ff9db1"
    band: "#47319a"
    on-band: "#f3efff"
    bar: "#fff8ef"
    on-bar: "#25124f"
    silk: "#e66a57"
    on-silk: "#2a0b12"
typography:
  display-lg:
    fontFamily: Bikeshed Plie Display, Georgia, serif
    fontSize: 61px
    fontWeight: 900
    lineHeight: 1.05
    letterSpacing: -0.02em
  display-md:
    fontFamily: Bikeshed Plie Display, Georgia, serif
    fontSize: 49px
    fontWeight: 900
    lineHeight: 1.08
    letterSpacing: -0.015em
  display-sm:
    fontFamily: Bikeshed Plie Display, Georgia, serif
    fontSize: 39px
    fontWeight: 900
    lineHeight: 1.12
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Plie Display, Georgia, serif
    fontSize: 31px
    fontWeight: 900
    lineHeight: 1.15
    letterSpacing: -0.005em
  headline-md:
    fontFamily: Bikeshed Plie Display, Georgia, serif
    fontSize: 25px
    fontWeight: 900
    lineHeight: 1.2
    letterSpacing: 0em
  headline-sm:
    fontFamily: Bikeshed Plie Display, Georgia, serif
    fontSize: 20px
    fontWeight: 900
    lineHeight: 1.25
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Plie Text, Arial, sans-serif
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Plie Text, Arial, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Plie Text, Arial, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  body-lg:
    fontFamily: Bikeshed Plie Text, Arial, sans-serif
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Plie Text, Arial, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Plie Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Plie Text, Arial, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: 0em
  label-md:
    fontFamily: Bikeshed Plie Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0em
  label-sm:
    fontFamily: Bikeshed Plie Text, Arial, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0em
rounded:
  sm: 4px
  md: 12px
  lg: 24px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 32px
  xl: 64px
motion:
  state-change:
    duration: 160ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 360ms
    timingFunction: cubic-bezier(0.2, 0.7, 0.2, 1)
  surface-exit:
    duration: 320ms
    timingFunction: cubic-bezier(0.5, 0, 0.3, 1)
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.full}"
    padding: 16px
    height: 48px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.full}"
    padding: 16px
    height: 48px
  link:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.body-md}"
  menu-bar:
    backgroundColor: "{colors.bar}"
    textColor: "{colors.on-bar}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.lg}"
    height: 48px
  menu-silk:
    backgroundColor: "{colors.silk}"
    textColor: "{colors.on-silk}"
    typography: "{typography.headline-lg}"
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

**Purpose.** A neighbourhood dance school is usually up a flight of stairs, and people stop at the foot of them. Some have brought a three-year-old, some are retired and would like to learn to swing, and all of them wonder whether to go up. Plié dresses what they read on the way: the week's classes on a phone, the letter before a first class, the recital programme, and the bill once they have stayed a term.

**Temperament.** Density 2, tempo 3, motion 3. A few things to a page, with large names; the cloth gives the movement, and the words stay plain.

**Stance.** Bold: periwinkle covers every cover, title slide, masthead and social card, and silk hangs over a barre in the corner of covers and title slides, in the wall's own violets; inside, pages are a pale violet-white, plum carries links and the one action, and coral appears only as cloth.

**Calling card.** A length of coral silk over a wooden barre. On the poster it dips across the cover, with its two ends hanging; in `--pattern` its end hangs in a cover's top-right corner, drawn in violet; in `--ornament` it hangs in three swags, up, down and up again, under a title. In the timetable every class is a short length of the same silk, dyed.

A plié is the first thing every ballet class does: hold the barre, bend the knees, and come back up. The school's own room supplies the rest of it. The barre is a rail of pale ash, so it can be a bar in an interface. The silk is what a class throws over it at the end of the day, and cloth already knows how to bend and recover. Nobody in this design is posing, because a picture of a dancer tells most beginners that the school is for somebody else.

The titles and the menu are in Bikeshed Plie Display, a renamed subset of Elsie Black: a heavy face with fine hairlines and round ends, so its letters carry weight and still look light on their feet. Its own figures rise and fall like old handwriting, so the figures come from Abril Fatface, a close relation that stands them in a line. Under it runs Bikeshed Plie Text, a renamed subset of Asap, a plain sans serif with softened corners that stays clear at the size of a timetable.

The sample logo is one length of silk over a barre, dipping once: a bend with nothing posed about it, and nothing to spell. A school swaps in its own mark.

## Colors

The colours are a studio in the evening: a periwinkle wall, coral cloth, a pale rail and the plum of the light outside.

- **Band, periwinkle `#b4acfa`, and on-band `#25124f`:** every cover, title slide, masthead and social card; 8.0:1. By night a deep violet, `#47319a`, with near-white type at 8.6:1.
- **Primary, plum `#4c1b82`:** links, the one action, a figure that stands alone, the first series of a chart; 10.5:1 on the surface. By night it turns to the cloth, a soft coral `#e88a69`, because plum would sink into a dark page.
- **On-primary:** white by day, `#241017` by night.
- **Secondary, pine `#00695f`:** a chart's second series, a second action and good news such as Place saved, well away from the red of an error. White holds 6.6:1 on it. By night `#45c0b4`.
- **Tertiary, ochre `#85560f`:** a chart's third series and the word that asks for something, such as Two places left. By night `#e2ba72`.
- **Bar `#fff8ef`, on-bar `#25124f`, silk `#ff8d79` and on-silk `#2a0b12`:** the menu, and nothing else. By night the silk is one step deeper, `#e66a57`.
- **Outline `#7d759c`:** rules and field edges, 3.8:1. By night `#887ca8`.
- **Neutral `#706a88`:** list markers, chart axes and icons.
- **Surface `#f2f1fe` and on-surface `#1c1a23`:** the wall with daylight on it, and an ink with a little violet in it. By night `#1c172b` and `#eeebf6`.
- **Surface-variant `#e1ddf8` and on-surface-variant `#574e70`:** table heads, quiet panels and every other part of a long page; captions and secondary text. By night `#30284a` and `#c0b7d8`.
- **Error `#a11238`:** errors, always with the word. By night `#ff9db1`.

The four kinds of class have a cloth each in the timetable, a picture of real silk in its colour: coral for ballet, yellow for tap, green for jazz and blue for swing. The light in the pictures is kept even enough for the same dark ink by day and by night, and they mean nothing anywhere else. For charts, use plum, pine and ochre, then the neutral, then hatching, and label the parts directly, because pine and ochre print as nearly the same grey. A quantity is a ramp from the pale panel to plum.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 15.4:1 | 14.8:1 |
| on-surface-variant on surface | 6.9:1 | 9.1:1 |
| primary on surface (links) | 10.5:1 | 6.9:1 |
| on-primary on primary | 11.8:1 | 7.1:1 |
| on-band on band | 8.0:1 | 8.6:1 |
| error on surface | 7.1:1 | 8.9:1 |

## Typography

Scale ratio 1.25, a major third, from a 16 px body: 13, 16, 20, 25, 31, 39, 49 and 61 px, with 14 px for notes. The steps are wide because a dance school has few levels and wants them told apart from across a hallway.

- **Display, 61, 49 and 39 px:** a cover's title, a section's title and the name of a recital, tracked in by up to 0.02 em.
- **Headline, 31, 25 and 20 px:** a place in the menu, a heading inside a section, a signature.
- **Title, 20, 16 and 13 px at 700:** in the text face, for a day of the week, a dance in the programme and a class on the barre.
- **Body, 20, 16 and 14 px at 400:** 16 px at 1.55 is the reading size; 20 px for a lede; 14 px for notes and captions.
- **Label, 16 px at 700, 14 and 13 px at 600:** buttons and the menu's bar, times and hours, what is written on the cloth.

The display face comes in one weight, Black, and has no italic: never ask for either in it, because a browser would fake them. Emphasis in a sentence is the text face's own bold or italic. Times and prices use figures of one width. In print body is 10.5 pt and the smallest label 8 pt.

## Layout

A 12-column grid, 1120 px wide with 32 px gutters and margins of at least 24 px; one column with 16 px margins on a phone. Prose keeps to about 65 characters a line. A letter is a US Letter sheet with 0.75 in margins, and a programme is half of one, 5.5 by 8.5 inches. A deck is 16:9 with one idea a slide.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 64 px. The wooden barre is the one line that may cross a whole page from edge to edge, at its head or between two parts. Things hang from it and start at the same height, like cloth; nothing stands on it. Leave 72 px clear at the head of any page with the menu. At 320 px the display sizes step down one level.

## Elevation & Depth

Three levels. The page is flat. A card has `--shadow-1`, a short violet-grey shade, and a sheet of paper has `--shadow-2`. The menu alone has `--shadow-3`, because it hangs in front of everything. Nothing has a border and a shadow at once.

The **surface gradient** behind every sheet is the studio wall, a little lighter toward its top, all in one hue.

## Shapes

Cloth is straight where it is held and round where it hangs. Corners are sm 4 px for cloth and codes, md 12 px for cards and pictures, lg 24 px for the menu's bar, and buttons are fully round, like the end of the barre. The one curve that carries meaning is the foot of a length of silk: the deeper it dips, the harder the class.

The **pattern** is the end of a barre with silk thrown over it, in a cover's top-right corner, inside the last 200 px of its 1600 px tile and its first 160, clear of the title on a slide and on a wide page. It is traced from the picture of the cloth, fold by fold, so it keeps its light and is as sharp on paper as the type. The **ornament** is the barre again with silk in three swags: up, down, up. The pattern is in violets alone, from plum to near white, because a deck draws it at half strength and coral over periwinkle turns to mud there.

## Motion & Micro-interaction

A section is let down 10 px into its place in 360 ms, once, easing out; `--motion-ambient` is `none`.

The menu is the one thing that dances, and it does a plié. At rest it is a white bar 260 px wide at the head of the page. Choose it and it widens, then silk drops from behind it, goes an eighth past its length and rises back once: 780 ms, with no second swing. The places are readable from the moment the silk passes them. Closing takes 340 ms, straight up and then in, and does not bounce. Pointing at a place shows a cloth of its own beside the list, in a 220 ms cross-fade. With reduced motion the silk is simply there, and print leaves the menu out.

Everything else uses the motion tokens, which ease out and stop: 160 ms for a state change, 360 ms for something arriving, 320 ms for it leaving. The 780 ms belong to the menu's own stylesheet.

## Voice & Content Strategy

Plié writes like the teacher at the top of the stairs, who saw you stop on the landing. `VOICE.md` holds the detail:

- **Tone:** warm, plain and brisk, with a joke only where it calms somebody.
- **Classes:** the dance, the age and the level: Ballet, ages 6 to 8, level 1.
- **Practical things first:** what to wear, where the door is, what it costs.
- **Headlines:** sentence case, to one person: See you on Monday, Nell and Arlo.
- **French words:** say what a step means the first time it appears.
- **Dates:** Monday, January 4; 4 to 4:45 pm; prices as $120 a term.

## Components

- **Menu:** a white bar at the head of the page and the silk that drops from it, with up to six places and a picture for each. It needs no script to open or close. Its markup, styles and script are beside this file: `@components/navigation/menu.html`
- **Timetable:** a barre for each day, with a class hanging where it starts, as wide as it is long and as deep as it is hard, and all three said in words: `@components/timetable/timetable.html`
- **Programme:** a running order with a time for every dance and the intermission between its two heavy rules: `@components/programme/programme.html`
- **First letter:** one sheet to somebody new, with what to wear as a list: `@components/first-letter/first-letter.html`
- **Buttons:** plum `button-primary` with white type and pine `button-secondary` with white type; label-lg, fully round, 48 px high. One primary action a page.
- **Menu bar and menu silk:** the bone of the bar, with a thin edge of ink so it never sinks into a sheet of paper that passes under it, and the coral behind the words; the silk itself is the picture `assets/silk-menu.webp`. Nothing else uses them.
- **Link:** plum, underlined; coral by night.
- **Card:** a raised near-white with `--shadow-1`, md corners and no border.
- **Callout:** surface-variant with md corners, for a note such as "The door is never locked during a class".
- **Table:** `table-header` in label-md on surface-variant; rows ruled 1 px in the outline colour; prices right-aligned.
- **Divider:** a 2 px rule, or the three swags between two parts of a page.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** label-sm in plum on surface-variant, for a status such as Full.
- **Status done:** label-md in pine beside Place saved.
- **Highlight:** title-md in ochre, for Two places left.
- **Icon:** neutral, line-drawn at text size; never a shoe or a dancer.
- **Error text:** the error colour, saying what is wrong and what to do.
- **Code:** the reader's monospace on surface-variant; a school's documents rarely need it.

## Do's and Don'ts

- Do hang things from the barre at one height, and let their feet differ.
- Do say a class's time and level in words as well as in cloth.
- Do put what to wear before what it means to dance.
- Do let the barre run off both sides of a cover; it is longer than the page.
- Don't show a dancer, a pointe shoe, a tutu or a silhouette in a leap.
- Don't set words on the cover's silk. Only `silk-menu.webp` and the four timetable cloths are lit evenly enough to write on.
- Don't use coral for a button or a link by day. It is cloth.
- Don't make anything but the menu go past its place and come back.
- Don't write "prima", "star", "passion" or "journey".

## Decisions

- The calling card is silk on a barre because it is the one thing in the room that shows the movement the school teaches without showing a body (Purpose, D-05, D-09).
- The picture shows no dancer: a beginner of 60 and a child of 4 should both be able to imagine themselves there (Purpose, D-48).
- The menu is a bar with silk behind it, since a school's site needs something at hand on every page, and a barre is what a class holds on to. It opens by the browser's own popover and works with scripts off (D-66).
- Waives D-91: the silk drops an eighth past its length and rises back. That single bend and rise is the plié the design is named for; it happens once, only when a person asks for the menu, and reduced motion removes it.
- In the timetable the depth of the dip is the level, because the classes already hang there and the one thing parents ask after the time is how hard it is. The level is written on the cloth too, so nobody has to read a curve (D-71).
- Every cloth is silk that a script let hang. The large ones are pictures of it; the pattern is traced from one of them, because drawn folds of that size look like tin (D-48). The ornament and the logo are too small to have folds worth tracing, so they are flat swags in two corals.
- The band is periwinkle `#b4acfa`, which coral stands off strongly and which no other school colour owns; pink was the obvious choice and says the school is for small girls (D-17).
- The ground `#f2f1fe` is tinted toward the band at a chroma of 0.017, and the ink toward the same violet (D-13).
- Plum `#4c1b82` is the one accent in documents by day. By night the accent changes to coral, because plum on a dark violet page would vanish (D-14, D-17).
- The four cloths of the timetable are the only other bright colours. They keep one dark ink on all of them in both schemes, so a class looks the same in the hall and on a phone at night (D-12).
- Elsie over Asap: the first has thick and thin strokes that swell and ease like a held step, the second is plain, soft at the corners and has figures of one width (D-20, D-29). Elsie has no lining figures, and a date in a headline bounced, so its figures are Abril Fatface's, inside the same family (D-28).
- The scale ratio is 1.25: few levels, far apart (D-24).
- Corners differ by material: 4 px for cloth where it is pinned, 12 px for cards, 24 px for the bar (D-38).
- `--shadow-3` belongs to the menu alone: it is the only thing that hangs in front of the page (D-41).
- `--initial-letter` is `normal`; a programme has no drop cap. `--motion-enter` lets a section down 10 px in 360 ms with no bounce, once (D-42, D-43).
- The band deepens by one step toward its foot and the desk lightens toward its top, each in its own hue, as a wall does under a window (D-15, D-51).
- The poster's cover shows the menu at rest, a small bar over the silk, and three stills further down show it standing, bent and risen against one line (D-44, D-96).
- The school, its teachers and its recital are invented (D-56).
- Rejected: ballet pink with a ribbon tied in a bow. It is what people expect, and it tells boys, fathers and grandfathers to stay on the landing.
- Rejected: long-exposure photographs of a dancer in motion. Beautiful on a company's season poster, and nothing a school could take of its own Tuesday class.
