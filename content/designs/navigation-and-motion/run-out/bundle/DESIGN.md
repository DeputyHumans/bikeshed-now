---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Run-Out
description: A small record label, drawn with the record itself. Covers are aubergine with a clear orange record lying across them like a horizon, a song on a release page is as tall as it is long, and the menu is a record bin whose dividers drop in and stand up. For release pages, press notes, tour cards and a shop.
colors:
  primary: "#932601"
  on-primary: "#ffffff"
  secondary: "#5a3ea8"
  on-secondary: "#ffffff"
  tertiary: "#10625a"
  neutral: "#7a6676"
  surface: "#f8ecf5"
  on-surface: "#20171e"
  surface-variant: "#eed9e9"
  on-surface-variant: "#5c4757"
  outline: "#8b7086"
  error: "#a5003e"
  band: "#3a0533"
  on-band: "#ffdcbf"
  wax: "#ff8533"
  on-wax: "#2a0328"
  wall: "#ff8533"
  on-wall: "#2a0328"
  rose: "#f2a3c9"
  lilac: "#c9b2ff"
  dark:
    primary: "#ff9a55"
    on-primary: "#2a0328"
    secondary: "#c4adff"
    on-secondary: "#220c20"
    tertiary: "#7fd1c2"
    neutral: "#a98aa3"
    surface: "#220c20"
    on-surface: "#f9ebf3"
    surface-variant: "#3b1d37"
    on-surface-variant: "#d6bccf"
    outline: "#97768f"
    error: "#ff9aa8"
    band: "#3a0533"
    on-band: "#ffdcbf"
    wax: "#ff8533"
    on-wax: "#2a0328"
    wall: "#8c3206"
    on-wall: "#ffdcbf"
    rose: "#cf87ab"
    lilac: "#ab96dd"
typography:
  display-lg:
    fontFamily: Bikeshed Run-Out Display, Arial, sans-serif
    fontSize: 64px
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: -0.015em
  display-md:
    fontFamily: Bikeshed Run-Out Text, Verdana, sans-serif
    fontSize: 52px
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: -0.02em
  display-sm:
    fontFamily: Bikeshed Run-Out Text, Verdana, sans-serif
    fontSize: 42px
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Bikeshed Run-Out Text, Verdana, sans-serif
    fontSize: 33px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: -0.015em
  headline-md:
    fontFamily: Bikeshed Run-Out Text, Verdana, sans-serif
    fontSize: 27px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Bikeshed Run-Out Text, Verdana, sans-serif
    fontSize: 21px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Run-Out Text, Verdana, sans-serif
    fontSize: 21px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Run-Out Text, Verdana, sans-serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Run-Out Text, Verdana, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  body-lg:
    fontFamily: Bikeshed Run-Out Text, Verdana, sans-serif
    fontSize: 21px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Run-Out Text, Verdana, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Run-Out Text, Verdana, sans-serif
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Run-Out Text, Verdana, sans-serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: 0em
  label-md:
    fontFamily: Bikeshed Run-Out Text, Verdana, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  label-sm:
    fontFamily: Bikeshed Run-Out Text, Verdana, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
rounded:
  sm: 4px
  md: 8px
  lg: 20px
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
    duration: 420ms
    timingFunction: cubic-bezier(0.3, 0, 0.15, 1)
  surface-exit:
    duration: 360ms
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
  menu-button:
    backgroundColor: "{colors.wax}"
    textColor: "{colors.on-wax}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.full}"
    height: 44px
  wall:
    backgroundColor: "{colors.wall}"
    textColor: "{colors.on-wall}"
    typography: "{typography.body-md}"
  divider-front:
    backgroundColor: "{colors.wax}"
    textColor: "{colors.on-wax}"
    typography: "{typography.display-lg}"
    rounded: "{rounded.sm}"
  divider-rose:
    backgroundColor: "{colors.rose}"
    textColor: "{colors.on-wax}"
    typography: "{typography.display-lg}"
    rounded: "{rounded.sm}"
  divider-lilac:
    backgroundColor: "{colors.lilac}"
    textColor: "{colors.on-wax}"
    typography: "{typography.display-lg}"
    rounded: "{rounded.sm}"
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

**Purpose.** A small record label is two people, a spare room and a post office, and three strangers have to be won over by what it sends. A reviewer opens a press note and decides whether to play the record tonight. Somebody behind a shop counter decides whether it gets a card in the bin. A buyer reads a release page and decides whether $24 is fair. Run-Out dresses all of those, and the label's invoices, and each reader should come away wanting to hear the thing, because the page is as sure of itself and as plain as the people who made it.

**Temperament.** Density 2, tempo 2, motion 3. One record to a page and room round it; the pages sit still, and the menu, when you ask for it, is a small event.

**Stance.** Bold: dark covers over pale pages. Every cover, title slide, masthead and social card is aubergine, the same by day and by night, with peach type; the pages inside are the pale mauve of an inner sleeve, and the orange of the record turns up once or twice on each, never under a page of reading.

**Calling card.** The groove: lines that run side by side. They are cut into the letters of every title, they are the double rule under a heading and between the rows of a table (`--rule-weight`, `--rule-style`), and they run past a title as one side of a record pulled out straight (`--ornament`). On the poster they are the thing itself, a clear orange record lying flat across the cover with its rim for a horizon.

The run-out is the stretch of groove after the last song, where nothing plays and the needle goes round until somebody gets up. The engineer who cuts the record leaves it, and scratches the record's number into it, and sometimes a few words the band asked for. The design is named after it because it is the one stretch of groove on a record that nobody is meant to listen to, and people read it.

Everything else here comes from the same shelf: a song's length can be read off a record with the naked eye, so it can be read off this design's release page too, and the menu is the bin the record is filed in.

Titles are in Bikeshed Run-Out Display, a renamed subset of Zen Tokyo Zoo, whose letters are drawn as parallel lines, as if a needle had cut them. Its lower case is small capitals, and it wants size: at 52 px its lines stand clearly apart, and under about 36 px they close up. Everything else is in Bikeshed Run-Out Text, a renamed subset of Inria Sans, a warm and slightly narrow sans serif with its own italic.

The sample logo is a record standing behind one divider. It has no letters and belongs to nobody; swap in your own. The bus on the poster's press note is the mark of Late Bus Records, the label invented for that page, and stays with it.

## Colors

Five colours do the work, and you see them all when the menu opens over the cover: aubergine, peach, the orange of the vinyl, and the rose and lilac of the dividers.

- **Band, aubergine `#3a0533`, and on-band, peach `#ffdcbf`:** covers, title slides, mastheads, social cards; 13.0:1, by day and by night. `--gradient-brand` runs from `#2a0328` at its head to `#5d0550` at its foot, where the record lies.
- **Primary, `#932601`:** the record's orange, taken down until it can be read on paper. Links, the one action, a figure that stands alone, the first series of a chart; 7.3:1. By night it comes back up to `#ff9a55`.
- **On-primary:** white by day and `#2a0328` by night.
- **Secondary, `#5a3ea8`:** the lilac divider, deep enough for type. A second action, a second series, and good news such as Shipped. By night `#c4adff`.
- **Tertiary, `#10625a`:** a dark sea green, the one cool colour. A chart's third series, and a word to notice, such as 12 copies left. By night `#7fd1c2`.
- **Wax `#ff8533` and on-wax `#2a0328`:** the record's orange itself, always under dark ink, 7.6:1. The menu's button and first divider, the lines on a release page, the one box on a press note. It is never type.
- **Wall `#ff8533` and on-wall `#2a0328`:** the same orange, when it is a whole part of a page behind a sheet of paper. By night a wall that size would glare, so it is turned down to `#8c3206` and its words are peach, 6.3:1.
- **Rose `#f2a3c9` and lilac `#c9b2ff`:** the menu's third and fourth dividers, the record and the divider in the pattern, and the tour card, under the same ink. By night `#cf87ab` and `#ab96dd`, because a tour card is a large thing to light up in a dark room.
- **Outline `#8b7086`:** rules and the edges of fields, 3.8:1. By night `#97768f`.
- **Neutral `#7a6676`:** list markers, axes and icons.
- **Surface `#f8ecf5` and on-surface `#20171e`:** the page, and an ink that is nearly black. By night `#220c20` and `#f9ebf3`.
- **Surface-variant `#eed9e9` and on-surface-variant `#5c4757`:** table heads and quiet panels; captions. By night `#3b1d37` and `#d6bccf`.
- **Error `#a5003e`:** a crimson, always with the word, because the links are a warm red-brown. By night `#ff9aa8`.

Charts take primary, secondary and tertiary in that order, then the neutral, and label each part where it is. A single quantity is a ramp from surface-variant to aubergine.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 15.2:1 | 15.9:1 |
| on-surface-variant on surface | 7.3:1 | 10.5:1 |
| primary on surface (links) | 7.3:1 | 8.8:1 |
| on-primary on primary | 8.3:1 | 8.8:1 |
| on-band on band | 13.0:1 | 13.0:1 |
| on-wax on wax | 7.6:1 | 7.6:1 |
| on-wall on wall | 7.6:1 | 6.3:1 |
| on-wax on rose | 9.5:1 | 6.7:1 |
| error on surface | 6.9:1 | 9.1:1 |

## Typography

Scale ratio 1.25, up from running text at 17 px: 17, 21, 27, 33, 42, 52 and 64 px, with 15, 14 and 13 px under it. The body is 17 px because Inria Sans is drawn small on its body.

- **Display-lg, 64 px:** the striped face, for a cover's title, a section's title, an album, a divider's tab. On a phone a title is 52 px. An album on its release page goes up to 104 px.
- **Display-md and display-sm, 52 and 42 px, at 700:** the text face, for a sum, or for a sentence that has a slide to itself. A sentence has too many words for the striped face.
- **Headline, 33, 27 and 21 px, at 700:** a heading in a letter or a report, the name of a side.
- **Title, 21, 17 and 14 px at 700:** a song, a town, a line in a list.
- **Body, 21, 17 and 15 px at 400:** 17 px at 1.5 for reading, 21 px for the opening lines of a page, 15 px for notes and captions.
- **Label, 17, 14 and 13 px at 700:** buttons, table heads, badges.

Striped figures cannot be told apart, a 16 from a G or an 18 from an S, so the striped face has none. Figures, sums and the points and commas between them are the text face's bold, at the same size, and come in by themselves wherever a title has one. So does its hyphen, from the regular, because the striped one is two strokes and reads as an equals sign.

The striped face has one weight and no italic. Asked for either, a browser would smear its lines together, so do not ask. Bold and italic in a sentence come from the text face, which ships all four. Running times and prices use figures of one width, so 9:34 stands under 2:24. In print, body is 11.25 pt and nothing is under 8.5 pt.

## Layout

The content is 1120 px wide at the most. A part of a page is two columns, five shares to eight, with 40 to 88 px between them as the window grows; the two sides of a record are two halves with 32 px between. There are at least 24 px at each side, and on a phone one column with 16 px. Running text stops at about 70 characters.

The menu's button is fixed at the top right, 44 px high and 16 px from the top. From 1000 px up, keep 152 px clear at the right of every part, so that nothing but the cover's own title passes under it.

Spacing is xs 4 px, sm 8 px, md 16 px, lg 32 px and xl 64 px. A sheet is US Letter with 0.75 in margins, set by `@page` in each piece; the tour card is cut from one, 7 in square with a tab half an inch high above it; a deck is 16:9. Anything measured in minutes is drawn to one scale, both sides of a record included, so that two songs side by side can be compared by eye.

## Elevation & Depth

One lamp hangs over the desk, a little in front of it, so every shade falls straight down. A card lies on the page: `--shadow-1`. A sheet of paper lies a little higher: `--shadow-2`. Only a divider stands, in the menu and as the tour card, and it alone throws `--shadow-3`. Where there is a shade there is no border. On paper there is no shade at all.

The desk under a sheet, `--gradient-surface`, is mauve card, darker toward the near edge.

## Shapes

Paper and card have 4 px taken off their corners so that they do not fray: sheets, dividers, badges, codes. Panels have 8 px and a picture is cut square. The shrunken page behind the menu has 28 px, and buttons are round at both ends. The shape that belongs to this design is the tab: a low trapezoid cut from the same card as the thing it names. It always has a name on it, and no two neighbours have theirs in the same place.

Rules are pairs of lines, 3 px for both and the gap between them, and twice that under a heading.

The **pattern** is a record standing behind one divider, large, in the last 208 px of a 1600 px tile and its first 168. It is in rose and lilac, two colours close to the cover's own hue, so it stays clean at the half strength a deck draws it at. The **ornament** is one orange throughout, light enough to show on a dark cover and dark enough to show on the page.

## Motion & Micro-interaction

A section arrives at 97 percent of its size and comes up to full in 420 ms, once. `--motion-ambient` is `none`: a record that turned for ever beside somebody's reading would be hard to forgive.

The menu is where the motion is. Choose the orange button and the page shrinks to 82 percent about the foot of the window, in 560 ms, while the dividers fall in front of it, each 90 ms after the last. They come down tilted, as a handful of them does when you drop it in a bin, they land after 480 ms, and then they stand up; four are upright in 970 ms. Five start 72 ms apart and take 988. They go back up in 360 ms. Pointing at a divider lifts it, which is how you see that it comes out. On a release page, pointing at a song lights its band on the record.

With reduced motion the dividers are simply there. Print leaves the menu out. Everything else keeps to the motion tokens: 160 ms for a change of state, 420 ms in, 360 ms out.

## Voice & Content Strategy

Run-Out writes the way the owner of a small label answers mail: the same evening, in whole sentences, about the record. `VOICE.md` has the rest.

- **Tone:** deadpan, specific and fond of the thing, without saying so.
- **Facts before feelings:** who plays what, how long it runs, how many were pressed, when it is out.
- **Never review your own record:** no adjective a critic might use. Say what happens in the song and at which minute.
- **Releases:** the album, then the artist, then the catalogue number: Past Our Stop, The Umbrella Office, LBR-013.
- **Lengths:** minutes and seconds, 4:58; a side and a whole record the same way, 38:13.
- **Dates and money:** Friday, February 5, 2027; $24, and $24.50 when there are cents.

## Components

- **Menu:** a record bin. Three to five places, each a divider with its name on the tab, side by side where there is room and one behind another where there is not; it works with no script, and shrinks the page itself with one. `@components/navigation/menu.html`
- **Release page:** the album, four facts, and both sides of the record seen from above with the songs beside them. Give a side its length and the minute each song starts, and the bands are drawn, both sides to the scale of the longer one. `@components/release/release.html`
- **Press note:** one sheet for an envelope. The date, the song to play first, how the record was made, who plays what, every song with its length, the facts to check, and where the files are. `@components/press-note/press-note.html`
- **Tour card:** a divider with a band's dates on it, for a shop to clip to the divider in front of the record. `@components/tour-card/tour-card.html`
- **Buttons:** `button-primary` in the deep orange with white type, `button-secondary` in violet; label-lg, round-ended, 48 px high, and one primary to a page. On a cover the button is peach with aubergine type.
- **Menu button and dividers:** wax, peach, rose and lilac, always in that order and then wax again, always under on-wax ink.
- **Wall:** an orange part of a page with one sheet of paper on it. One to a page.
- **Link:** primary, underlined.
- **Card:** the raised sheet with `--shadow-1`, 8 px corners, no border.
- **Callout:** surface-variant, 8 px corners, for a note such as "We mail on Mondays".
- **Table:** `table-header` in label-md on surface-variant, rows ruled with a pair of lines in the outline colour, lengths and money to the right.
- **Divider:** between two parts of a page, the ornament or a pair of lines. The card kind is in the menu.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** label-sm in primary on surface-variant, for Sold out or Second pressing.
- **Status done:** label-md in secondary, for Shipped.
- **Highlight:** title-md in tertiary, for 12 copies left.
- **Icon:** neutral, at the size of the text beside it.
- **Error text:** the error colour, and what to do next.
- **Code:** the reader's monospace on surface-variant. A catalogue number is not code; set it as text.

## Do's and Don'ts

- Do let the record run off both sides of a cover. It is nearer than the page is.
- Do draw every length to scale, and print the number beside it.
- Do cut a tab from the same card as the thing it names.
- Do leave empty room under a long song's name. That is how long it is.
- Don't set the striped face under 52 px, except for a long name on a divider's tab, nor in bold, in italic, or for more than about six words.
- Don't put type on the record.
- Don't draw a tone arm, a sleeve with the record half out, a sound wave or a pair of headphones.
- Don't use wax for words or a wall for a whole page of reading; it is there to put a sheet on.
- Don't write "sonic", "lush", "sprawling" or "essential listening".

## Decisions

- The calling card is the groove, in the letters, the rules and the ornament, so a plain invoice carries it as surely as a cover does (D-05, D-09).
- `--rule-weight` is 3 px and `--rule-style` is double: the least that draws two lines of a pixel with a pixel between. One heavy line would be any label's; two thin ones are a groove, and they match the strokes of the titles (D-39).
- `--ornament` is one side of a record pulled out straight: five songs, each as long as it lasts, and then the single line that runs on to the label. It is a picture of something that can be checked, which is why it may sit under a title (D-39).
- `--pattern` has two shapes and no more. Four small ones in four colours turned to mud at half strength (D-39).
- The record is clear orange, and the cover's colour shows through it at the rim, between the songs and in the run-out, where there is no groove to break the light up. A solid one would look like a plate, and a black one like somebody else's (D-48).
- The picture on the cover is side one of the record on the release page: its five bands are cut at the lengths printed there (D-57).
- A song's line starts level with its band wherever its name has room, and both are drawn from running time alone. A cutting engineer gives a loud song a little more room than its minutes; this page does not show that, and the time is always printed beside the name (D-57).
- A line never gets less room than a name of two lines needs. Where short songs would crowd each other the line moves down and a slanted line joins it to its band, so the record stays true and the list stays readable.
- Every other band is a shade deeper, to tell neighbours apart, and the pale line between two songs does the same work for anybody who cannot see the shade (D-71).
- The sample sides run 19:42 and 18:31, because a 12-inch at 33⅓ rpm holds about 18 to 22 minutes a side before it has to be cut quieter (D-57).
- The menu is a record bin because flipping through dividers is how people already look for a band, and because four or five places is what a label has. The names are on the tabs, as they are in a shop. It opens on the browser's own popover and is whole with scripts off; a script adds the shrinking of the page, the arrow keys and the way back to the button (D-66).
- With scripts off the dividers stay down after a place on the same page is chosen, because only a script can shut them. The place then stops just under their feet, where it can be seen, and Escape, Close or a click on the page shuts them (D-66).
- The page shrinks about the foot of the window, and stays in sight under the dividers, so nobody loses the place they were reading.
- Waives D-42: a divider takes 480 ms to fall and 700 ms to stand up, where an element should have 400. It is the one event in the design, it happens when somebody asks for it, all of them are upright inside a second, and reduced motion removes it. The dark round the page follows the page's own edges as it steps back, so that one box moves its inset and its corners too.
- The band is aubergine `#3a0533`: dark enough to make orange shine, and further from black than a label usually dares. It is the same by night, when the page under it turns to the same hue (D-17).
- The gradient on the band stays within one hue, from `#2a0328` to `#5d0550`, as a wall does under a lamp set low; the desk's, `--gradient-surface`, goes from `#f3e2ef` to `#ead3e5` the same way, as card does that is nearer the lamp at its far edge (D-15, D-39).
- The ground `#f8ecf5` carries the band's hue at a chroma of 0.017, and the ink the same at 0.019 (D-13, D-83).
- Primary is the record's orange at a lightness of 0.44. Any lighter and links on mauve begin to buzz; any browner and it stops being orange (D-12).
- `--shadow-1` to `--shadow-3` are three heights under one lamp, tinted with the band and never grey, because the paper they fall on is mauve (D-41).
- Zen Tokyo Zoo with Inria Sans: one face made of grooves, and one made for reading long lines at small sizes. The first is used so large and so seldom that it can be as odd as it likes (D-20, D-22).
- The striped face is never smeared into a bold it does not have (D-29), and its figures come from Inria Sans, because a date on a tour card has to be right the first time it is read.
- Waives D-25: the poster's own titles and the album's name are set at 0.88 to 0.94 of their size, because no letter in the face hangs below the line and these words carry no accents. A document's title keeps 1.05, which an É under another line needs.
- Waives D-24: an album on its release page is sized to the width of the page, from 52 to 104 px, and a name on a divider to its card, from 37 to 64 px. Both are lettering on an object, and sit beside no text whose level they could confuse. A name goes under 50 px only where a place has been given one of more than nine letters, or where the window is very low.
- `--motion-enter` brings a section up to its size about its foot, the same movement the page makes when the menu shuts (D-42, D-43).
- Two of the poster's five parts are dark and one is orange, because a label's first page is closer to a sleeve than to a document; a document made in the design has one dark cover and pale pages, and paper takes the colour in rules (D-18, D-96).
- The logo is abstract, so it can stand at the head of an invoice from anybody; the bus belongs to one invented label and is on that label's press note alone (D-45).
- Late Bus Records, its people, its bands and its telephone number are invented, and so are the rooms on the tour card; the towns are real (D-56).
- Rejected: a black record on cream with a serif, the look of every reissue label. It says the music is old.
- Rejected: a player with a moving bar as the hero. It promises a sound that a document, an email or a sheet of paper cannot make.
