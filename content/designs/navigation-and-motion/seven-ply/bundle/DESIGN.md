---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Seven Ply
description: A small skateboard maker, shown at the sanded edge of its decks, where seven sheets of maple come to the surface in their dyed colours. Covers are bright green with the edge running corner to corner, pages are the pale maple itself, and the menu slides down on a slant like one more sheet. For spec sheets, size charts, team news and a shop.
colors:
  primary: "#0d4f86"
  on-primary: "#ffffff"
  secondary: "#a3270f"
  on-secondary: "#ffffff"
  tertiary: "#00594f"
  neutral: "#6b5f43"
  surface: "#f4e2bf"
  on-surface: "#151b13"
  surface-variant: "#e9d2a5"
  on-surface-variant: "#4a432e"
  outline: "#86744b"
  error: "#8c0d48"
  band: "#2c9934"
  on-band: "#0a1f0c"
  grip: "#0a1f0c"
  on-grip: "#fff6df"
  dark:
    primary: "#88c2fa"
    on-primary: "#07151f"
    secondary: "#ff937c"
    on-secondary: "#0e2212"
    tertiary: "#58d3b8"
    neutral: "#8aa088"
    surface: "#0e2212"
    on-surface: "#ecf2e2"
    surface-variant: "#1d3a23"
    on-surface-variant: "#b9ccb4"
    outline: "#718f72"
    error: "#ffa0c2"
    band: "#1f6b2b"
    on-band: "#f3f9ea"
    grip: "#040a05"
    on-grip: "#fff6df"
typography:
  display-lg:
    fontFamily: Bikeshed Seven Ply Display, Arial, sans-serif
    fontSize: 64px
    fontWeight: 900
    lineHeight: 1.05
    letterSpacing: 0.01em
  display-md:
    fontFamily: Bikeshed Seven Ply Display, Arial, sans-serif
    fontSize: 52px
    fontWeight: 900
    lineHeight: 1.05
    letterSpacing: 0.01em
  display-sm:
    fontFamily: Bikeshed Seven Ply Display, Arial, sans-serif
    fontSize: 42px
    fontWeight: 900
    lineHeight: 1.08
    letterSpacing: 0.01em
  headline-lg:
    fontFamily: Bikeshed Seven Ply Display, Arial, sans-serif
    fontSize: 33px
    fontWeight: 900
    lineHeight: 1.1
    letterSpacing: 0em
  headline-md:
    fontFamily: Bikeshed Seven Ply Display, Arial, sans-serif
    fontSize: 27px
    fontWeight: 900
    lineHeight: 1.15
    letterSpacing: 0.005em
  headline-sm:
    fontFamily: Bikeshed Seven Ply Display, Arial, sans-serif
    fontSize: 21px
    fontWeight: 900
    lineHeight: 1.2
    letterSpacing: 0.01em
  title-lg:
    fontFamily: Bikeshed Seven Ply Text, Verdana, sans-serif
    fontSize: 21px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Seven Ply Text, Verdana, sans-serif
    fontSize: 17px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Seven Ply Text, Verdana, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0em
  body-lg:
    fontFamily: Bikeshed Seven Ply Text, Verdana, sans-serif
    fontSize: 21px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Seven Ply Text, Verdana, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Seven Ply Text, Verdana, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Seven Ply Display, Arial, sans-serif
    fontSize: 21px
    fontWeight: 900
    lineHeight: 1.1
    letterSpacing: 0.02em
  label-md:
    fontFamily: Bikeshed Seven Ply Text, Verdana, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0em
  label-sm:
    fontFamily: Bikeshed Seven Ply Text, Verdana, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0em
rounded:
  sm: 2px
  md: 4px
  lg: 8px
  full: 4px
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
    duration: 320ms
    timingFunction: cubic-bezier(0.2, 0.7, 0.2, 1)
  surface-exit:
    duration: 240ms
    timingFunction: cubic-bezier(0.3, 0.6, 0.3, 1)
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
  menu-sheet:
    backgroundColor: "{colors.grip}"
    textColor: "{colors.on-grip}"
    typography: "{typography.display-lg}"
  menu-key:
    backgroundColor: "{colors.grip}"
    textColor: "{colors.on-grip}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    height: 48px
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

**Purpose.** Seven Ply is for a shop that presses its own skateboards, and for the people who ride them. It sets the spec sheet that goes in the box, the size chart by the counter, the news when somebody joins the team, and the shop's own site. A reader should think that somebody measured this properly, and would still lend them a board.

**Temperament.** Density 2, tempo 3, motion 3. A very large name against small plain words, one big drawing to a page, and a menu that brings a whole sheet down over it.

**Stance.** Immersed: the page is the pale maple a deck is made of, and a card on it is the same wood a shade lighter. Covers, title slides, mastheads and social cards are bright green. The other dyes come in stripes and in stained decks, and never as a ground for reading, except on the team note.

**Calling card.** The edge of a deck: seven sheets of maple, some plain and some dyed, cut on the slant. It crosses the poster's cover from corner to corner. In a cover's corner seven sheets slide out one behind another, in `--pattern`; under a title the edge lies flat, in `--ornament`; it is the lower edge of the menu; and on the desk behind an invoice, a CV or a plan it crosses the top-left corner, as if the paper lay on a deck.

A skateboard deck is seven thin sheets of hard maple with glue between them, bent in a press. Five of them run from nose to tail, which makes the board stiff and strong along its length, and two lie across it, which keeps it from splitting. Any of them can be dyed. From above you see one colour; turn the board on its side, where the sander has been, and you see all seven. This design is that side view.

Names and headings are set in Bikeshed Seven Ply Display, a renamed subset of Londrina Solid, whose letters began as lettering on the walls of São Paulo. They are heavy, narrow and slightly uneven, as if each had been cut out with a jigsaw. The text is Bikeshed Seven Ply Text, a renamed subset of Fira Sans: open, plain and good at small sizes, with figures that line up in a column of measurements.

The sample logo is the edge of a deck where its nose turns up, four sheets deep and cut off at both ends. It has no letters, so a shop can wear it until its own mark is drawn.

## Colors

Maple, five dyes, and the black of grip. On a page the dyes are kept for things that are made of wood.

- **Surface, maple `#f4e2bf`, and on-surface `#151b13`:** the page and its ink, 13.8:1. By night the page is the green of a dark shop, `#0e2212`, with `#ecf2e2` on it.
- **Surface-variant `#e9d2a5` and on-surface-variant `#4a432e`:** the bench under a card, table heads and quiet panels; captions and second-rank words. By night `#1d3a23` and `#b9ccb4`.
- **Band, green `#2c9934`, and on-band `#0a1f0c`:** every cover, title slide, masthead and social card. Words on it are the near-black, at 4.7:1. By night `#1f6b2b` with pale words, 6.1:1.
- **Grip `#0a1f0c` and on-grip `#fff6df`:** the menu's sheet and its button, and the one action on a cover; 16.1:1. The cream may also be set on the green, but only for a name at 64 px or more, because there it is 3.4:1. By night grip is `#040a05`.
- **Primary, blue `#0d4f86`:** links, the one action in a document and a figure that stands alone; 6.6:1 on the maple. By night `#88c2fa`.
- **On-primary:** white by day, `#07151f` by night.
- **Secondary, red `#a3270f`:** a chart's second series and a second action. By night `#ff937c`.
- **Tertiary, teal `#00594f`:** a chart's third series and a word worth noticing, such as New this week. By night `#58d3b8`.
- **Outline `#86744b`:** rules and field edges, 3.6:1. By night `#718f72`.
- **Neutral `#6b5f43`:** list markers, chart axes and icons.
- **Error `#8c0d48`:** errors, always with the word. It is a dark crimson, so it is not mistaken for the red. By night `#ffa0c2`.

The dyes themselves are red `#d5341f`, yellow `#f1b51c`, blue `#1b6fa8`, teal `#12a08a` and plain maple `#efd2a2`. They belong to stripes, to stained decks and to the place under the pointer on the menu, and no small word is set on one, except cream on the team note's blue, 5.0:1. Where a thin plain sheet lies on the page, in the ornament and on the desk, it is `#c08a45`, or it would vanish into the maple. By night the thin stripes are lighter: red `#ea4a35`, blue `#3b8fd0` and teal `#1fb79f`. A team note for somebody whose deck is blue is the secondary's red. In the pattern the plain sheets are the cover's cream and the dyed ones `#d6ea8c`; by night they are `#f3e6c6` and `#a9cf72`. Bolt holes are `#17120a`. The gradients use shades of the maple and the green, and `effects.css` has those. For charts use the blue, the red and the teal, then the neutral, then hatching, and label the parts directly. A quantity is a ramp from the bench to the blue.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 13.8:1 | 14.6:1 |
| on-surface-variant on surface | 7.7:1 | 9.8:1 |
| primary on surface (links) | 6.6:1 | 8.9:1 |
| on-primary on primary | 8.5:1 | 9.8:1 |
| on-band on band | 4.7:1 | 6.1:1 |
| on-grip on grip | 16.1:1 | 18.6:1 |
| error on surface | 7.3:1 | 8.8:1 |

## Typography

Scale ratio 1.25, a major third, from a 17 px body: 17, 21, 27, 33, 42, 52 and 64 px, with 14 px for notes and 13 px for the smallest labels.

- **Display, 64, 52 and 42 px at 900:** a deck's name, a section's title, a width on the size chart. Tracked out by 0.01 em, because at this weight the letters touch if they are set any closer.
- **Headline, 33, 27 and 21 px at 900:** a heading inside a piece, a size beside a name.
- **Title, 21, 17 and 14 px at 600:** in the text face, for a row's name and the line on a cover.
- **Body, 21, 17 and 14 px at 400:** 17 px at 1.55 is the reading size; 21 px for the paragraph under a title; 14 px for notes.
- **Label:** 21 px at 900 in the display face, for buttons and the menu's key; 14 and 13 px at 600 in the text face, for table heads and tags.

The display face has one weight and no italic, and it holds English and the western European languages only, so a name such as Łukasz goes in the text face at 600; the team note has a class for that. Its figures differ in width, so a column of numbers is always set in the text face. Write "8.25 by 32 in" where you would reach for a multiplication sign, and "in" for inches. On paper everything is set a little smaller: the body at 11.25 pt and a note at 9.25.

## Layout

A 12-column grid, 1120 px wide with 32 px gutters and margins of at least 24 px; one column on a phone. Prose keeps to about 65 characters. The spec sheet, the size chart and the team note each print on one page of US Letter, with margins of 0.4 to 0.75 in; the sample pages ask for 0.75 with `@page`, and a page of your own should too. A deck of slides is 16:9 with one idea a slide.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 64 px. A drawing takes the full width, and the words about it stay in the left two thirds. A slant rises to the right: about 27 degrees where the wood is close up, as on the cover and the team note, 10 to 20 for the menu's edge, steeper in a narrow window, and 10 at the foot of the poster. Nothing is set on the slant but wood, with one exception: while the menu is open the page behind it leans the other way by 5 degrees, words and all, because it has been pushed aside. Leave the top-left corner of a page with the menu clear, 180 by 84 px.

## Elevation & Depth

Three levels, all of them short, because a board on a bench casts hardly any shade. The page is flat. A card has `--shadow-1`, a letter `--shadow-2` and a dialog `--shadow-3`, each a brown and never a black. The menu has no shade: its edge is seven bright stripes, and they are enough. Use a shade or a rule around a thing, not both.

The **surface gradient** behind every sheet is the bench, one hue of maple a little deeper toward its foot, with the edge of a deck across its top-left corner. A document's paper lies over the rest of the deck. It is drawn behind paper and slides only, never behind words.

## Shapes

Straight cuts and tight corners: sm 2 px for a tag, md 4 px for buttons, lg 8 px for cards. The one round thing is a deck's end, so there are no pills: full is 4 px too.

A deck is always drawn from its numbers, in inches, with its holes 1.625 in across and 2.125 in along, behind a nose of 7 in and a tail of 6.5 unless it says otherwise. Its ends are a hair blunter than half a circle.

The **pattern** is seven sheets sliding out of a cover's top-right corner, inside the last 208 px of its 1600 px tile both ways. The plain ones are cream and the dyed ones a yellow green, rather than the five dyes: templates lay the pattern at half strength, where a dye over green turns to mud, and all seven have to be paler than the cover to be counted. The **ornament** is the edge of a deck, 300 px long and cut on the slant at both ends.

## Motion & Micro-interaction

A section slides in along the slant, 16 px across and 8 px up, in 320 ms, once; `--motion-ambient` is `none`.

The menu is a sheet of grip with the seven plies along its lower edge. Choose it and the sheet comes down over the page in 680 ms, fast at first and then slowing. Behind it the page drops 40 px and leans 5 degrees, its left side upright, and the places slide in from the left one after another, each 45 ms behind the last, so that a sixth is there after 905 ms. Closing takes 460 ms. Point at a place and it takes the colour of a sheet, from the red one down. The lean is the same wherever the page has been scrolled to. With reduced motion the sheet is simply there and the page stands still, and print leaves both out.

Everything else uses the motion tokens, which ease out and stop: 160 ms for a change of state, 320 ms for something arriving, 240 ms for it leaving. The longer times belong to the menu's own stylesheet.

## Voice & Content Strategy

Seven Ply writes like whoever is at the back of the shop with sawdust on their glasses. `VOICE.md` holds the detail:

- **Tone:** exact about wood, easy about everything else.
- **Measurements:** decimals and "in": 8.25 in wide; a wheelbase of 14.25 in, which is the distance between the two sets of holes.
- **Advice:** the answer first, then the reason, then permission to ignore it.
- **Riders:** named in full once, then by first name. Say what they ride and where; leave the trophies out.
- **Headlines:** sentence case, the news first: The Drainpipe is back, a quarter inch wider.
- **Prices and dates:** $64; Saturday, October 17, 10 to noon.

## Components

- **Menu:** a key in the corner, and a full sheet with four to six places. It opens and closes without a script. Its markup, styles and script are beside this file: `@components/navigation/menu.html`
- **Size chart:** three to six decks side by side at one scale, each with its width, its shoe and what it is good for: `@components/size-chart/size-chart.html`
- **Spec sheet:** one deck drawn from its numbers, its seven sheets pulled apart, and what you get for the money: `@components/deck-spec/deck-spec.html`
- **Team note:** a piece of news on one dyed sheet, with the rider's own deck across it: `@components/team-note/team-note.html`
- **Buttons:** blue `button-primary` and red `button-secondary`, both with white type; label-lg, md corners, 48 px high. One primary action a page. On the green a button takes the cover's two colours the other way around: near-black with green type, 4.7:1, and by night pale with green type. On bare wood, as on the poster's cover, it is grip with cream type.
- **Menu sheet and menu key:** grip and cream; the key on the sheet is the other way around. The key floats over every section, so it has a thin pale edge.
- **Focus ring:** 3 px of cream between two bands of near-black, 16:1 on every ground by day and by night.
- **Link:** blue and underlined; light blue by night.
- **Card:** the raised maple with `--shadow-1`, lg corners and no border.
- **Callout:** surface-variant with md corners, for a note such as "The press is down until Thursday. Boards already glued are fine".
- **Table:** `table-header` in label-md on surface-variant; rows ruled 1 px in the outline colour; measurements right-aligned in the text face.
- **Divider:** a 2 px rule, or the ornament between two parts of a page.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** label-sm in blue on surface-variant, sm corners, for a status such as Back in stock.
- **Status done:** label-md in blue beside Pressed or Shipped, always with the word.
- **Highlight:** title-md in teal, for New this week.
- **Icon:** neutral, line-drawn at text size; never a skull, a flame or a skater.
- **Error text:** the error colour, saying what is wrong and what to do.
- **Code:** the reader's monospace on surface-variant; a board shop's documents rarely need it.

## Do's and Don'ts

- Do give every deck its width first, in decimals of an inch.
- Do draw decks at one scale when two stand side by side.
- Do keep the seven sheets in one order, the cover's: plain, red, yellow, plain, blue, teal, plain. The yellow and the blue lie across.
- Do let the slant rise to the right.
- Don't set small words in cream on the green by day.
- Don't put a dye behind running text, except on the team note.
- Don't use a dye to mean good or bad.
- Don't draw graffiti, skulls, flames or the outline of a person in midair.
- Don't write "shred", "stoked", "gnarly" or "for skaters, by skaters".

## Decisions

- The calling card is the sanded edge, because it is the one place where a deck shows how it was made (Purpose, D-05, D-09, D-10).
- The ground is maple, `#f4e2bf`, at a chroma of 0.05. It is the wood the whole product is made of and it carries on from the cover's own picture, so it is a ground of colour and not a cream paper (D-04, D-13, D-83).
- The band is a green that sits in the gap between the dyes: red, yellow, blue and teal all stand clear of it, and the plain sheet that edges the stack keeps the red from touching it (D-17).
- Cream on that green is 3.4:1, so it is kept for a name at 64 px or more. Everything smaller on the green is near-black at 4.7:1, and a button on it is near-black with green type at the same 4.7:1 (D-12, D-67).
- Blue is the accent in documents. It is the ply nobody confuses with a warning, and it keeps 6.6:1 on maple (D-14).
- Londrina Solid Black over Fira Sans: uneven cut-out letters over a very even reading face. Londrina's multiplication sign is a cross knocked out of a box and reads as a missing letter, so the subset leaves it out (D-20, D-28, D-29).
- Waives D-25: the display face is drawn with almost no space around its letters, so at the usual tight setting "Ply" and "7.75" run into one shape. It is set 0.01 em looser than it was drawn, at every display size.
- Waives D-15: `--gradient-surface` holds the deck across the corner of the desk as seven hard-edged stripes. No hue runs into the next, and a gradient is the only thing an effect can draw there with.
- The scale ratio is 1.25: the display face is narrow, so it can be large without taking width from the page (D-24).
- Decks are drawn in the stylesheet from their own inches, over a computed picture of sliced maple, and not pasted in as pictures. A wrong width then looks wrong (D-57). Beside one another, each takes its grain from another part of the log.
- On the spec sheet the nose, the wheelbase, the tail and two sets of holes add up to the length, and the two sheets that lie across say so in words as well as in their grain (D-57, D-71).
- One deck runs through everything the shop shows: the Drainpipe, 8.25 by 32 in, pressed on Tuesday, October 13. Its top sheet is plain, like the top sheet on the cover (D-56).
- The size chart says it is a place to start. Widths and shoes are a habit among riders, not a standard.
- The team note has a deck where a portrait would be. A made-up rider has no face to show, and a real one can send a photograph later (D-74).
- The menu covers most of the page, so the page has to say where it went: it leans, and its foot stays in sight under the slant, where a click puts the menu away. Without a script the menu opens and closes, and a chosen place is scrolled to, but the sheet stays down over it until the reader chooses Close or presses Escape, because no stylesheet can close it for them. `menu.js` does (D-66).
- A name on the menu is sized from the window's width, its height and the number of places together, so that none of them reaches the slant.
- The lean is a shear and not a turn. A turn swings the foot of a long page far off to one side; a shear looks the same at every height (D-42).
- `--shadow-3` is for a dialog; the menu does not use it (D-41). `--initial-letter` is `normal`: these are sheets to look things up on, with no opening paragraph to mark. `--motion-enter` is one slide along the slant (D-42, D-43).
- The stripes on the menu, on its still and at the poster's foot are the cover's own picture laid straight, so the wood is the same wood. On paper they are seven plain shapes, because some printers draw slanted stripes from a picture in steps.
- An ordinary document has no cover, so it carries the calling card on the desk behind its paper and in the sample logo, a Markdown page wherever it has a rule, and nothing is added to the paper itself (D-05, D-39).
- The green band is a shade lighter at the top right, where the light on the cover's picture comes from, and stays in one hue (D-15).
- The shop, its decks, its rider and its ditch are invented. Seven sheets of hard maple, two of them lying across, the widths and the hole spacing are how decks are made (D-56). On the spec sheet they are drawn far thicker than a sheet is, or seven of them would be seven lines.
- Rejected: spray paint, stickers and torn posters. That is the wall behind the skateboard, and every company that sells to the young has borrowed it.
- Rejected: a white page with one deck photographed like a watch. It sells the board and hides the only thing this shop does, which is to press it.
