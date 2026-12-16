---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Vitrine
description: A natural history museum after dark, with one object at a time on lit slate, behind glass thick enough to bend it. The menu is a glass button that grows into a glass card. For object labels, visitor guides, exhibition pages and donor letters.
colors:
  primary: "#0a5e1f"
  on-primary: "#ffffff"
  secondary: "#a5431a"
  on-secondary: "#ffffff"
  tertiary: "#7a5a08"
  neutral: "#5d6d66"
  surface: "#e7eeeb"
  on-surface: "#141c19"
  surface-variant: "#d3ddd8"
  on-surface-variant: "#44524c"
  outline: "#6f7f78"
  error: "#a50f3c"
  band: "#10271f"
  on-band: "#f2efe4"
  glass: "#13241d"
  on-glass: "#fffdf4"
  dark:
    primary: "#84c45c"
    on-primary: "#0c1609"
    secondary: "#ff9a6b"
    on-secondary: "#1c0d05"
    tertiary: "#e8bd5a"
    neutral: "#8c9a94"
    surface: "#101615"
    on-surface: "#e8ebe6"
    surface-variant: "#212e29"
    on-surface-variant: "#b4c0ba"
    outline: "#6b7e75"
    error: "#ff8fa6"
    band: "#0c2119"
    on-band: "#f2efe4"
    glass: "#13241d"
    on-glass: "#fffdf4"
typography:
  display-lg:
    fontFamily: Bikeshed Vitrine Display, Arial, sans-serif
    fontSize: 61px
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: -0.02em
  display-md:
    fontFamily: Bikeshed Vitrine Display, Arial, sans-serif
    fontSize: 49px
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: -0.015em
  display-sm:
    fontFamily: Bikeshed Vitrine Display, Arial, sans-serif
    fontSize: 39px
    fontWeight: 600
    lineHeight: 1.08
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Vitrine Display, Arial, sans-serif
    fontSize: 31px
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: -0.005em
  headline-md:
    fontFamily: Bikeshed Vitrine Display, Arial, sans-serif
    fontSize: 25px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: 0em
  headline-sm:
    fontFamily: Bikeshed Vitrine Display, Arial, sans-serif
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: 0.005em
  title-lg:
    fontFamily: Bikeshed Vitrine Text, Arial, sans-serif
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Vitrine Text, Arial, sans-serif
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Vitrine Text, Arial, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0em
  body-lg:
    fontFamily: Bikeshed Vitrine Text, Arial, sans-serif
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Vitrine Text, Arial, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Vitrine Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0.002em
  label-lg:
    fontFamily: Bikeshed Vitrine Text, Arial, sans-serif
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0em
  label-md:
    fontFamily: Bikeshed Vitrine Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.005em
  label-sm:
    fontFamily: Bikeshed Vitrine Text, Arial, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.01em
rounded:
  sm: 4px
  md: 12px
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
    duration: 500ms
    timingFunction: cubic-bezier(0.25, 0.85, 0.25, 1)
  surface-exit:
    duration: 400ms
    timingFunction: cubic-bezier(0.25, 0.85, 0.25, 1)
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.full}"
    padding: 16px
    height: 52px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.full}"
    padding: 16px
    height: 52px
  link:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.body-md}"
  glass-button:
    backgroundColor: "{colors.glass}"
    textColor: "{colors.on-glass}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.full}"
    height: 56px
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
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
  caption:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.body-sm}"
  badge:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.primary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: 8px
  status-done:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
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

**Purpose.** For a natural history museum's labels and visitor guides, and the pages people read at home. It is the card beside a fossil, the plan in a visitor's hand, the page a teacher opens the night before a trip and the letter to somebody who gave a drawer of beetles. The people reading are standing up, or tired, or seven, so there is one object at a time and one thing to look for in it.

**Temperament.** Density 2, tempo 2, motion 3. A great deal of quiet around each thing, few words set large, and movement kept for the glass, which a visitor sets going by hand.

**Stance.** Marked, on paper, and dark at the case: covers, title slides, mastheads and social cards are slate lit from one corner, in both schemes; inside, pages are pale limestone with black type, and the colour comes from the objects, whose green and fire the links and the second action borrow.

**Calling card.** Glass that bends what is behind it. A dome of it lies on the fossil and makes the ribs under it half as large again, and the menu is cut from the same sheet. Off the screen it is five chambers of shell in a cover's top-right corner in `--pattern`, each the stone between two frilled seams, and the same shell unrolled, chamber after chamber, as a rule under a title in `--ornament`.

Vitrine is the French word for a display case, and everything here follows from standing at one. The room is dark, a lamp comes from the upper left, and the thing in front of you is better lit than you are. What you remember afterward is the moment your nose was nearly on the glass: the shell swam at the bevel of the case, and then, through the loupe, there were walls inside it. So the design spends its effort on that pane. Interface glass usually blurs whatever lies behind it until it could be anything; this glass is clear, and it is thickest at the rim, where the picture folds over and the light splits.

Headings, names and numbers are in Bikeshed Vitrine Display, the condensed SemiBold of Mona Sans, renamed: tall, close-set letters that let an animal's name run large on a narrow label. Everything that is read rather than named is in Bikeshed Vitrine Text, the same family at its normal width, with a true italic for Latin names. Two widths of one family keep a label calm.

The sample logo is five straight lines with a lens laid on them, the middle ones swelling where they pass under it. It has no letters, and a museum puts its own mark in its place.

## Colours

The colours belong to the shell, and to the stone it lay in.

- **Band, slate `#10271f`, and on-band chalk `#f2efe4`:** every cover, title slide, masthead and social card, 13.7:1. By night it goes one step down, `#0c2119`, at 14.6:1.
- **Primary, shell green `#0a5e1f`:** links, the one action, the first series of a chart and the minerals room on a plan; 6.8:1 on the surface. By night the same green with the lamp on it, `#84c45c`.
- **On-primary:** white by day, the night page by night.
- **Secondary, fire `#a5431a`:** the red the same shell turns when the lamp moves: a second action, a chart's second series, the fossils room. White holds 6.1:1 on it. By night `#ff9a6b`.
- **Tertiary, amber `#7a5a08`:** a chart's third series and the word that asks for something, such as Last day Sunday. By night `#e8bd5a`.
- **Glass `#13241d` and on-glass `#fffdf4`:** the menu where the bend cannot be drawn, and the words on it, 15.9:1. The same by day and by night, because the case is always dark.
- **Outline `#6f7f78`:** rules and field edges, 3.6:1. By night `#6b7e75`.
- **Neutral `#5d6d66`:** list markers, chart axes and icons.
- **Surface `#e7eeeb` and on-surface `#141c19`:** limestone, and an ink with the slate in it. By night `#101615` and `#e8ebe6`.
- **Surface-variant `#d3ddd8` and on-surface-variant `#44524c`:** table heads, quiet panels and the plain rooms of a plan; captions and secondary text. By night `#212e29` and `#b4c0ba`.
- **Error `#a50f3c`:** errors, always with the word. It is a garnet, bluer than the fire beside it. By night `#ff8fa6`.

An object keeps its own colours in its own picture and lends them to nothing. For charts use green, fire and amber, then the neutral, then hatching; label the lines directly, since green and fire are close in greyscale. A quantity is a ramp from the quiet panel to green.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 14.7:1 | 15.2:1 |
| on-surface-variant on surface | 7.0:1 | 9.8:1 |
| primary on surface (links) | 6.8:1 | 8.7:1 |
| on-primary on primary | 8.0:1 | 8.8:1 |
| on-band on band | 13.7:1 | 14.6:1 |
| error on surface | 6.5:1 | 8.5:1 |

## Typography

Scale ratio 1.25, a major third, from a 16 px body: 13, 16, 20, 25, 31, 39, 49 and 61 px, with 14 px for facts and notes, which are read and not glanced at. A condensed face looks a size smaller than it is, so the levels need the wider step.

- **Display, 61, 49 and 39 px:** a cover's title, a section's title and the name on the one large label of a page; tracked in by up to 0.02 em.
- **Headline, 31, 25 and 20 px:** a place in the menu, an object's name and a heading inside a section.
- **Title, 20, 16 and 13 px at 600:** in the text face, for a card's heading and the term in a list.
- **Body, 20, 16 and 14 px at 400:** 16 px at 1.6 is the reading size; 20 px for a lede; 14 px for facts and notes.
- **Label, 16, 14 and 13 px at 600:** buttons, table heads, field names and object numbers.

The display face has one weight and no italic. A Latin name in a heading is therefore set on the line below it, in the text face's italic, which is drawn and not slanted by the browser. Ages in a table and prices use figures of one width; an object's number, which stands alone, does not. A label printed for a wall is read from 3 ft away: set its body at 24 pt and its name at 60 pt. In a document on paper body is 10.5 pt and the smallest label 8 pt.

## Layout

A 12-column grid, 1120 px wide with 24 px gutters and 24 px margins, down to one column with 20 px margins on a phone. Prose keeps to about 66 characters a line. One object gets seven columns and its words five; two objects share a row; three are a list, not a room. A letter is a US Letter sheet with 1 in margins, a wall label is 11 by 8.5 in, and a deck is 16:9 with one object a slide.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 64 px. Between rooms leave 120 px, twice what separates an object from its label, so that nobody reads a label with the wrong thing. The menu hangs 24 px from the top right, over the case, and the object lies high enough to run under it, because glass with nothing behind it is only a dark button. In a window too short for a card the card takes the height there is, and its places scroll. At 320 px the display sizes step down one level.

## Elevation & Depth

Depth here is real: something lies on slate, and glass lies over it. An object casts one soft shade straight down, 12 px, as a thing does on a case floor. A card has `--shadow-1`. Only the glass and the loupe stand clear of the page, with `--shadow-3` or a drawn shadow. Never put a shadow under type.

The **surface gradient** behind every sheet is the same lamp on limestone, brightest at the upper left and gone by the middle. Print leaves it out.

## Shapes

A case has square corners and a lens has none, so the steps are far apart: sm 4 px for a bar or a code chip, md 12 px for a card, lg 20 px for a large panel, and fully round for anything you press. The glass card's corners are its own, 36 px, close to the radius at which its rim bends.

The **pattern** is five chambers of shell in a cover's top-right corner, inside the last 210 px of its 1600 px tile and fading before 230 px down, so no title reaches it. The **ornament** is the shell unrolled: eleven chambers, each larger than the last, from fire to blue-green, with the seams left as gaps.

## Motion & Micro-interaction

A section comes up in 400 ms like the light in a case, and does not travel; `--motion-ambient` is `none`.

The **loupe** moves once by itself. It starts near the middle and follows the shell outward for nearly two turns in 4.8 seconds, the order in which the animal grew it, and stops below and left of the middle. After that it goes where you point, in 1.1 seconds, with no script. When the page's scripts run, it keeps to your hand, and leaves its glide the moment you touch it.

The **menu** is a glass button, 128 by 56 px, that grows into a card: wider first, in 340 ms, then down, in 500 ms, hung from the corner you pressed. The rim bends more as the pane gets thicker, the links come up after it, and the lights go down: in 300 ms the page and every word on the case fade, the loupe with them, and the case is all that is left for the glass to bend. Choosing a gallery grows a second card out of the side of the first, with that gallery's objects in it; on a narrow screen it lies on top, the links under it fade, and it says Back. Closing runs the same path the other way, up in 300 ms and then narrower, 400 ms in all; a browser that cannot hold a closed card on the screen that long puts it away at once.

With reduced motion the cards are simply there and the loupe waits where it would have stopped. Everything else uses the motion tokens: 160 ms for a state change, 500 ms for a surface arriving, 400 ms for it leaving, all easing out with no bounce.

## Voice & Content Strategy

Vitrine writes like a curator who has come downstairs with the keys. `VOICE.md` holds the detail:

- **Tone:** exact and unhurried, pointing at the thing and not at the museum.
- **Labels:** the name, what it is, then one thing to look for, under 40 words in all.
- **Headlines:** sentence case, an object or a question: What sleeps under the parking lot.
- **Ages:** rounded, with "about": about 110 million years ago.
- **Latin:** after the common name, in italics.
- **Where it came from:** the place, and who gave it, or that nobody told us.

## Components

- **Menu:** the glass button, its card and a card for each gallery, up to five places, and two objects to a gallery, its best two. It needs no script to open, grow or close, and it lies over a case. Its markup, styles and script are beside this file: `@components/navigation/menu.html`
- **Case:** one object, very large, on slate, with its label and the loupe that goes over it: `@components/case/case.html`
- **Object label:** the object, its name, what it is, one thing to look for and three facts, the last of them who gave it: `@components/object-label/object-label.html`
- **Time scale:** lives or events over 540 million years, to scale, each with its dates in words: `@components/time-scale/time-scale.html`
- **Gallery plan:** the floors, a number in each room, where you are standing, and a list that names the rooms: `@components/gallery-plan/gallery-plan.html`
- **Buttons:** green `button-primary` and fire `button-secondary`, both with white type; label-lg, fully round, 52 px high. One primary action a page.
- **Glass button:** the glass colour with chalk type, only ever over a case.
- **Link:** green, underlined.
- **Card:** the raised limestone with `--shadow-1`, md corners and no border.
- **Callout:** surface-variant with md corners, for a note such as "Please do not tap the glass; the spider minds".
- **Table:** `table-header` in label-md on surface-variant; rows ruled 1 px in the outline colour; sizes and ages right-aligned.
- **Divider:** a 1 px rule, or the seam between two parts of a page.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** label-sm in green on surface-variant, for a status such as On loan.
- **Status done:** label-md in green beside Back on show.
- **Highlight:** title-md in amber, for Last day Sunday.
- **Icon:** neutral, line-drawn at text size, 1.5 px strokes.
- **Error text:** garnet, saying what is wrong and what to do.
- **Code:** the text face on surface-variant; a museum's documents rarely need it.

## Do's and Don'ts

- Do show one object large, whole or running off one edge, and light it from the upper left.
- Do tell people where to look before you tell them anything else.
- Do keep the glass over a dark case with a sharp picture in it; that is what it is for.
- Do draw a new object's blurred copy with it, or the middle of the glass will be empty.
- Don't lay a pane over words: the page goes dark under an open card, and on a wide page columns of text stop short of the button's corner. On a phone they pass under it as they scroll, so a link into the page lands below it.
- Don't show more than two panes at once; a picture of a pane, as in a guide to the menu, is not one.
- Don't put words over the loupe's path or over the pattern.
- Don't set a Latin name in the display face; it has no italic.
- Don't use parchment, engraved beetles, or a dinosaur to mean "museum".
- Don't write "unlock", "journey", "immersive" or "treasures".

## Decisions

- The calling card is refraction because every museum has glass and no museum's identity uses it: it is what stands between a visitor and the thing, and at the rim it is beautiful (Purpose, D-05, D-09).
- Waives D-40: the menu is glass. It is clear at the rim and frosted only under words, and words on it hold 5.5:1 at the least against the brightest point behind them. While a card is open the page goes dark, so the glass never cuts through a word, and two panes are the most in use: the button and the loupe at rest, the menu and one gallery open. The poster's stills of the glass are pictures, cut small to fit a page, and cannot be pressed.
- The page goes dark under an open menu because the glass shows the case and nothing else: over a page of words it would hide them and pretend to be clear. With no script the page comes back once a place in it is chosen, since nothing can close the card for the reader, and from then on it stays lit (D-66).
- The bend is drawn, not filtered. The browser's own backdrop filter can only blur, and in some browsers fails on a page inside a page, so each pane draws the case again in thin steps from its rim inward, none of which moves the picture by a whole pixel (D-66).
- Where a page slides up over the case, the case keeps its place underneath and the glass goes on showing it, like a window cut through the paper. The menu is then in the same place, over the same picture, on every part of a page (D-32).
- Waives D-42: the loupe's one glide takes 4.8 seconds, not under one. It is the length of a look: nearly two turns of a shell at the pace an eye follows them. It happens once, under the five seconds after which movement must offer a stop, and it ends at rest; with scripts the first touch takes it over (D-43, D-44).
- The glide follows the spiral outward because the animal built it in that order, so the movement says something a label would otherwise have to (D-42).
- The gradients that run from fire to green are the shell's own, seen in the pattern, the ornament and the objects and nowhere else; a panel, a button or a title never wears one (D-15, D-84).
- The band is a slate with green in it, `#10271f`, the stone a fossil like this one lies in; the covers of the other dark designs are warmer, bluer or black (D-08).
- The page is limestone with a little of the band's green in it, at a chroma of 0.008, and not the cream a museum shop would choose, so the objects stay the only warm things on it (D-13, D-83).
- Links take the shell's green and not its red, because red beside an error would need explaining; the error is a garnet for the same reason (D-14).
- One family in two widths: the condensed cut gives a long Latin or common name room on a narrow label, and the normal width keeps the same hand for reading (D-20, D-28).
- The scale ratio is 1.25: a condensed face needs a wider step for a level to show (D-24).
- `--initial-letter` is `normal`; a label of 40 words has no room for a drop cap (D-39).
- A plan's rooms are numbered and named in a list beside it, because a room's name set sideways inside its walls helps nobody (D-64).
- The time scale draws people four times too wide and says so. To scale they would be a twentieth of one percent of the row, which is less than a line (D-19).
- The poster's cover shows the button at rest and the loupe where it stops; the cards are in three stills further down: the button at its own size, and a card cut to fit the picture, caught at 150 ms and at rest, on the same clock as the real one (D-44, D-96).
- The ammonite ends in an open mouth, its lip parallel to the ribs as a real one is, and turned a little toward the reader so that it shows the hollow. Drawn closed, it read as a tail.
- The museum, its rooms and its gifts are invented, and the objects are rendered to look like their kinds; none is a portrait of a real one. Ages and places are ones the real thing has: the wood is a redwood from Oregon and not Arizona's, whose trees hardly made rings to count (D-56).
- Rejected: an engraver's plate, all hatching and Latin capitals on cream. It looks like a museum's gift shop and says nothing about looking.
- Rejected: big letters and one flat colour a gallery, as new museums have them. Clear, and the same from a design museum to an aquarium.
