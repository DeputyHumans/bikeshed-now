---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Hundred Watts
description: A community radio station, laid out on its mixing desk. Covers are grey-green painted steel with twelve channels of knobs and faders, the week is written on desk tape, and the menu pushes the whole page down like a fader. For schedules, show notes, pledge letters and a site run by volunteers.
colors:
  primary: "#2620ad"
  on-primary: "#ffffff"
  secondary: "#a5280f"
  on-secondary: "#ffffff"
  tertiary: "#755300"
  neutral: "#5f6f6a"
  surface: "#e3f0ec"
  on-surface: "#141b19"
  surface-variant: "#cfdeda"
  on-surface-variant: "#3e504b"
  outline: "#667b75"
  error: "#93113f"
  band: "#98a9a5"
  on-band: "#111a19"
  desk: "#111a19"
  on-desk: "#eaf0ee"
  dark:
    primary: "#4db3ea"
    on-primary: "#0b1715"
    secondary: "#ff927a"
    on-secondary: "#13211e"
    tertiary: "#edbd48"
    neutral: "#879a94"
    surface: "#13211e"
    on-surface: "#e6edea"
    surface-variant: "#233733"
    on-surface-variant: "#b3c5bf"
    outline: "#718a83"
    error: "#ff9dbd"
    band: "#5a6763"
    on-band: "#f1f7f5"
    desk: "#070c0b"
    on-desk: "#eaf0ee"
typography:
  display-lg:
    fontFamily: Bikeshed Hundred Watts Display, Arial, sans-serif
    fontSize: 61px
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: -0.03em
  display-md:
    fontFamily: Bikeshed Hundred Watts Display, Arial, sans-serif
    fontSize: 49px
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: -0.025em
  display-sm:
    fontFamily: Bikeshed Hundred Watts Display, Arial, sans-serif
    fontSize: 39px
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Bikeshed Hundred Watts Display, Arial, sans-serif
    fontSize: 31px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: -0.015em
  headline-md:
    fontFamily: Bikeshed Hundred Watts Display, Arial, sans-serif
    fontSize: 25px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Bikeshed Hundred Watts Display, Arial, sans-serif
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Hundred Watts Text, Verdana, sans-serif
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Hundred Watts Text, Verdana, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Hundred Watts Text, Verdana, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  body-lg:
    fontFamily: Bikeshed Hundred Watts Text, Verdana, sans-serif
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Hundred Watts Text, Verdana, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Hundred Watts Text, Verdana, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Hundred Watts Text, Verdana, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: 0em
  label-md:
    fontFamily: Bikeshed Hundred Watts Text, Verdana, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  label-sm:
    fontFamily: Bikeshed Hundred Watts Text, Verdana, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
rounded:
  sm: 4px
  md: 6px
  lg: 10px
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
    duration: 300ms
    timingFunction: cubic-bezier(0.2, 0.7, 0.2, 1)
  surface-exit:
    duration: 380ms
    timingFunction: cubic-bezier(0.5, 0, 0.3, 1)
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
  menu-strip:
    backgroundColor: "{colors.desk}"
    textColor: "{colors.on-desk}"
    typography: "{typography.body-lg}"
  menu-tab:
    backgroundColor: "{colors.on-desk}"
    textColor: "{colors.desk}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    height: 44px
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

**Purpose.** A community station is on the air because enough people were told, in time, what was on, what it cost and when to come. Hundred Watts is for telling them: the week's schedule, the notes after a show, the pledge letter and a site, kept up by volunteers on a Sunday night. Every page looks like the desk they have all had their hands on.

**Temperament.** Density 3, tempo 3, motion 3. One big name, then plain lists; the one thing that moves is the page itself, when the menu pushes it down.

**Stance.** Bold: covers, title slides, mastheads and social cards are painted steel, grey-green from edge to edge, with three faders in the corner of a cover or a title slide. Inside, pages are a very pale green-grey, an ultramarine carries links and the one action, and near-black panels hold whatever belongs to the desk.

**Calling card.** A fader: a ribbed plastic cap on a black slot, with a scale beside it. On the poster twelve of them stand under the name, each at a level of its own; three stand in a cover's top-right corner in `--pattern`; one lies on its side under a title in `--ornament`; and in the menu a fader in each column moves to the place you point at.

In the United States a low-power FM station may send out a hundred watts and no more, which carries about three and a half miles. It may not sell advertisements, and most of the people in the room are there because they turned up. Nothing about such a station is slick, but everything on the desk is in reach, labelled by hand and used every day, and that is what this design borrows.

The names and the headings are in Bikeshed Hundred Watts Display, a renamed subset of Radio Canada Big, a typeface drawn for a public broadcaster's headlines. Under it runs Bikeshed Hundred Watts Text, a renamed subset of B612, which was drawn for the screens in an aircraft's cockpit, where a letter misread is a real problem. It is open, wide and hard to mistake, except for its round brackets: they are nearly square, so a telephone number looked like a gap to fill in, and the design takes them from Radio Canada Big.

The sample logo is a fader cap on its slot. It says nothing about who is on the air, so a station can wear it until it has drawn a mark of its own.

## Colors

The colours are a desk's: stoved paint, black slots, cream tape and the few bright caps that say which fader is which.

- **Band, desk paint `#98a9a5`, and on-band `#111a19`:** every cover, title slide, masthead and social card; 7.2:1. It never takes white type. By night `#5a6763`, with pale type at 5.4:1.
- **Primary, ultramarine `#2620ad`:** links, the one action, a figure that stands alone; 9.5:1 on the surface. By night `#4db3ea`.
- **On-primary:** white by day, `#0b1715` by night.
- **Secondary, on-air red `#a5280f`:** a chart's second series and a second action. By night `#ff927a`.
- **Tertiary, dial yellow `#755300`:** a chart's third series and the word that asks for something, such as Two shows to fill. By night `#edbd48`.
- **Desk `#111a19` and on-desk `#eaf0ee`:** the menu's strip and its button, the schedule's panel and the meter's; 15.3:1. By night `#070c0b`, so a panel still sits below the page.
- **Outline `#667b75`:** rules and field edges, 3.9:1. By night `#718a83`.
- **Neutral `#5f6f6a`:** list markers, chart axes and icons.
- **Surface `#e3f0ec` and on-surface `#141b19`:** the paint washed almost white, and an ink with a little of it. By night `#13211e` and `#e6edea`.
- **Surface-variant `#cfdeda` and on-surface-variant `#3e504b`:** table heads, quiet panels and every other part of a long page; captions and secondary text. By night `#233733` and `#b3c5bf`.
- **Error `#93113f`:** errors, always with the word. It is a crimson, well apart from the orange-red of On air. By night `#ff9dbd`.

The caps keep their own colours in their own pictures: bone, yellow, blue, ink and red. The meter is green all the way up, and it always has its figures in words beside it. The tape in a schedule is the cream of real tape by day and by night, and the kind of show is written on it on a scrap of yellow, blue or red. None of these is used anywhere else. For charts, use ultramarine, red and yellow, then the neutral, then hatching, and label the parts directly. A quantity is a ramp from the pale panel to ultramarine.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 14.9:1 | 14.0:1 |
| on-surface-variant on surface | 7.3:1 | 9.2:1 |
| primary on surface (links) | 9.5:1 | 7.1:1 |
| on-primary on primary | 11.1:1 | 7.8:1 |
| on-band on band | 7.2:1 | 5.4:1 |
| on-desk on desk | 15.3:1 | 17.1:1 |
| error on surface | 7.5:1 | 8.6:1 |

## Typography

Scale ratio 1.25, a major third, from a 16 px body: 16, 20, 25, 31, 39, 49 and 61 px, with 14 px for notes and 13 px for the smallest labels.

- **Display, 61, 49 and 39 px:** a cover's title and a section's title, tracked in by 0.03 to 0.02 em, so a short name stands as one block. The space between two words is a little wider than the typeface draws it, 0.28 em, because at this size and tracking the words would run together.
- **Headline, 31, 25 and 20 px:** a show's name, a group in the menu, a letter's first line.
- **Title, 20, 16 and 13 px at 700:** in the text face, for a show on the schedule and a song in the notes.
- **Body, 20, 16 and 14 px at 400:** 16 px at 1.55 is the reading size, because the text face is wide and looks large for its size; 20 px for a lede; 14 px for notes.
- **Label, 16, 14 and 13 px at 700:** buttons, table heads and the names over the faders.

The display face has one weight, 700, and no italic: never ask for either. The text face has a regular and a bold, each with an italic, and nothing between them. Its figures are all one width, so a column of times or prices lines up by itself. In print body is 10.5 pt and the smallest label 8 pt.

## Layout

A 12-column grid, 1120 px wide with 32 px gutters and margins of at least 24 px; one column with 16 px margins on a phone. Prose keeps to about 60 characters a line. A letter is a US Letter sheet with 0.75 in margins. A deck is 16:9 with one idea a slide.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 64 px. Faders stand in channels of equal width, divided by a scored line, and run off the foot of a cover. Leave the top-right corner of any page with the menu clear, 180 by 80 px. A section's name stands on the left and what it does on the right, above the piece and never down its side. At 320 px the display sizes step down one level.

## Elevation & Depth

Three levels. The page is flat. A card has `--shadow-1`, a short green-grey shade, and a letter has `--shadow-2`. `--shadow-3` is for a dialog. The menu has no shadow at all, because it does not float: the page moves off it, and it was underneath. Give a thing a line round it or a shade under it, not both.

The **surface gradient** behind every sheet is the desk's paint washed almost white, a little deeper toward its foot, all in one hue.

## Shapes

Corners are sm 4 px for a badge and md 6 px for cards, panels and buttons, as tight as a button on a desk, and lg 10 px for the largest panels. Only the page itself is rounder, 28 px at its two top corners, when the menu has pushed it down. Tape is torn, so its short ends are a little uneven, no two neighbours alike, and its long edges are straight.

The **pattern** is three faders in a cover's top-right corner, inside the last 208 px of its 1600 px tile both ways, clear of the title on a slide and on a wide page. They are printed in one ink, as the markings on a real desk are, so they hold on any steel and at any strength. The **ornament** is one fader lying on its side.

## Motion & Micro-interaction

A section is pushed up 8 px into its place in 300 ms, once, easing out; `--motion-ambient` is `none`.

The menu moves the page, not itself. Choose it and the whole page slides down in 560 ms, slow to start and slow to stop, as a hand moves a fader, and its top corners are round from the moment they show. Behind it, and never drawn over it, is a dark strip with a column for each group of places. A fader in each column stands at the first place and moves to the one you point at in 320 ms. Closing pushes the page back up in 380 ms. It does this from wherever the page has been scrolled to. With reduced motion the page is simply lower, and print leaves the menu out.

Everything else uses the motion tokens, which ease out and stop: 160 ms for a state change, 300 ms for something arriving, 380 ms for it leaving. The 560 ms and the 320 ms belong to the menu's own stylesheet.

## Voice & Content Strategy

Hundred Watts writes like a neighbour who has found themselves on the radio. `VOICE.md` holds the detail:

- **Tone:** thankful, brief and a little surprised, because nobody here is a professional.
- **Shows:** the name, then the days and the hours, then who is on: Loud Kitchen, Tue to Thu, 6 to 8 pm, with Desmond.
- **Money:** the sum, what it is for and how far along it is: $18,400 of $24,000, by December 1.
- **Figures:** minutes and dollars; digits for times, words for one to nine in a sentence.
- **Headlines:** sentence case, the fact first: The Wednesday repair show needs a second pair of hands.
- **Dates:** Saturday, October 3; times as 1:04 in notes and 7 to 9 am on the schedule.

## Components

- **Menu:** the button in the corner, the strip behind the page and a fader for each group, for three groups of two to four places each. It needs no script to open or close. Its markup, styles and script are beside this file: `@components/navigation/menu.html`
- **Schedule:** a week as strips of tape, each across the days it is on, with its days, hours and kind in words: `@components/schedule/schedule.html`
- **Show notes:** an hour or two by the minute, what was played in full ink and what was said in a quieter one: `@components/show-notes/show-notes.html`
- **Pledge letter:** a letter with a level meter of thirty lights down its side and the whole bill beside it: `@components/pledge-letter/pledge-letter.html`
- **Buttons:** ultramarine `button-primary` and red `button-secondary`, both with white type; label-lg, md corners, 48 px high. One primary action a page. On the desk paint a button is the desk's black. The menu's button floats over everything, black panels included, so it has a pale 2 px edge.
- **Menu strip and menu tab:** the desk's black and its pale type, and the same two changed over for Close.
- **Link:** ultramarine, underlined; sky blue by night.
- **Card:** a raised near-white with `--shadow-1`, md corners and no border.
- **Callout:** surface-variant with md corners, for a note such as "We are off the air on Sunday from 2 to 4, to climb the mast".
- **Table:** `table-header` in label-md on surface-variant; rows ruled 1 px in the outline colour; sums right-aligned.
- **Divider:** a 2 px rule, or the fader on its side between two parts of a page.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** label-sm in ultramarine on surface-variant, for a status such as New show.
- **Status done:** label-md in red beside On air now, always with the words.
- **Highlight:** title-md in yellow, for Two shows to fill.
- **Icon:** neutral, line-drawn at text size; never a microphone, a mast or a set of waves.
- **Error text:** the error colour, saying what is wrong and what to do.
- **Code:** the reader's monospace on surface-variant; a station's documents rarely need it.

## Do's and Don'ts

- Do say the day and the hour of every show in words, even where the tape shows them.
- Do name people by the first name they use on the air.
- Do say how much is pledged and how much is not, in the same place.
- Do keep faders in channels of equal width, each at a level that looks set by hand.
- Don't draw a vintage wireless, a microphone or rings of waves.
- Don't set white type on the desk paint by day.
- Don't use a cap's colour for anything but a fader, a knob or the kind of a show.
- Don't move anything but the page when the menu opens.
- Don't write "tune in", "your voice matters" or "stay tuned".

## Decisions

- The calling card is the fader, because it is what a volunteer is shown first and what every show is made with (Purpose, D-05, D-09).
- The band is the desk's own grey-green paint, `#98a9a5`: the caps are the brightest things on a real desk, and on a quiet ground they are here too (D-17).
- Type on the band is near-black by day and pale by night. White on the day's paint would be 2.5:1 (D-12).
- The ground `#e3f0ec` is the paint washed almost white, at a chroma of 0.014, and the ink leans the same way (D-13).
- Ultramarine `#2620ad` is the one accent in documents. Red is already spoken for on a desk, where it means On air (D-14).
- The caps, the tape and the meter have colours of their own, each beside words that say the same (D-71). The meter is green to the top and has no red in it: on a desk red means too loud, and no station can be given too much.
- The pledge letter has no masthead. The meter is its letterhead, and the station's name and address stand at the foot.
- The menu is under the page and not over it, so it has no shadow and the page gets the round corners (D-41).
- It pushes the page down by the height of its places and no further, so the name of the page stays in sight and Close is where Menu was (D-66). It uses the browser's own popover and needs no script.
- On a phone each fader shrinks to a short one beside the heading of its group and stands still: there is room for long slots or for the places, and the places are the ones that say something.
- Radio Canada Big over B612: a broadcaster's headline face and a cockpit's reading face. Neither looks like an old wireless (D-20, D-28, D-29).
- The scale ratio is 1.25: one heavy weight, and a body that looks large for its size (D-24).
- The schedule is drawn as tape, because that is how a desk is really labelled. A strip runs across the days a show is on, and it also says them, with its kind, so a photocopy loses nothing (D-71).
- `--shadow-3` is for a dialog; the menu does not use it (D-41). `--initial-letter` is `normal`; a schedule has no drop cap. `--motion-enter` is an 8 px push, once (D-42, D-43).
- The paint is smooth. A grain was drawn for it and taken out: strong enough to see, it ran under the name (D-51).
- The band and the desk under a sheet each deepen toward the foot in their own hue, as paint does on a panel that leans back (D-15, D-51).
- The poster's cover shows the menu at rest. Straight after it, one still shows the page pushed down at the size it really is, with the poster's own places on the strip (D-44, D-96).
- The station, its people, its shows and its records are invented. The limit of a hundred watts and the rule against advertisements are the real ones for low-power FM in the United States (D-56).
- Rejected: a wooden wireless with a lit dial. It says the radio is a memory, and this station is on the air tonight.
- Rejected: neon On Air signs and rings of waves on black. Every podcast has them, and they show the sending and not the people.
