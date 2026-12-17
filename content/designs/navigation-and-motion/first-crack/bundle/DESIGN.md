---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: First Crack
description: A coffee roaster, told in eight beans. Covers are the enamel blue of a camp coffee pot, a row of beans runs from raw green to oiled black, and every coffee is shown by a bean at its own roast. The menu is a dark pill that slides a pale card out sideways, then down. For roast logs, tasting cards, price lists and a shop.
colors:
  primary: "#742400"
  on-primary: "#ffffff"
  secondary: "#0f5470"
  on-secondary: "#ffffff"
  tertiary: "#56600f"
  neutral: "#62727c"
  surface: "#e1eef6"
  on-surface: "#131a1e"
  surface-variant: "#cbdfe9"
  on-surface-variant: "#3b505b"
  outline: "#647d8b"
  error: "#a3133a"
  band: "#5193af"
  on-band: "#04202c"
  roast: "#1c100c"
  on-roast: "#ffffff"
  paper: "#f7f1e4"
  on-paper: "#1c100c"
  dark:
    primary: "#cc9263"
    on-primary: "#1c100c"
    secondary: "#8accea"
    on-secondary: "#0e212a"
    tertiary: "#bcc96a"
    neutral: "#8499a4"
    surface: "#0e212a"
    on-surface: "#e6eff2"
    surface-variant: "#1d3641"
    on-surface-variant: "#b0c4cd"
    outline: "#6d8997"
    error: "#ff9db0"
    band: "#42708a"
    on-band: "#eef8fc"
    roast: "#7d4526"
    on-roast: "#ffffff"
    paper: "#eadfc8"
    on-paper: "#1c100c"
typography:
  display-lg:
    fontFamily: Bikeshed First Crack Display, Arial, sans-serif
    fontSize: 64px
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: -0.012em
  display-md:
    fontFamily: Bikeshed First Crack Display, Arial, sans-serif
    fontSize: 54px
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: -0.012em
  display-sm:
    fontFamily: Bikeshed First Crack Display, Arial, sans-serif
    fontSize: 45px
    fontWeight: 400
    lineHeight: 1.06
    letterSpacing: -0.012em
  headline-lg:
    fontFamily: Bikeshed First Crack Display, Arial, sans-serif
    fontSize: 37px
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: -0.005em
  headline-md:
    fontFamily: Bikeshed First Crack Display, Arial, sans-serif
    fontSize: 31px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: 0em
  headline-sm:
    fontFamily: Bikeshed First Crack Display, Arial, sans-serif
    fontSize: 26px
    fontWeight: 400
    lineHeight: 1.15
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed First Crack Text, Georgia, serif
    fontSize: 22px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed First Crack Text, Georgia, serif
    fontSize: 18px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed First Crack Text, Georgia, serif
    fontSize: 15px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  body-lg:
    fontFamily: Bikeshed First Crack Text, Georgia, serif
    fontSize: 22px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed First Crack Text, Georgia, serif
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed First Crack Text, Georgia, serif
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed First Crack Text, Georgia, serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: 0em
  label-md:
    fontFamily: Bikeshed First Crack Text, Georgia, serif
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0em
  label-sm:
    fontFamily: Bikeshed First Crack Text, Georgia, serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0em
rounded:
  sm: 6px
  md: 12px
  lg: 18px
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
    duration: 320ms
    timingFunction: cubic-bezier(0.2, 0.7, 0.2, 1)
  surface-exit:
    duration: 300ms
    timingFunction: cubic-bezier(0.5, 0, 0.3, 1)
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 16px
    height: 52px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 16px
    height: 52px
  link:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.body-md}"
  menu-pill:
    backgroundColor: "{colors.roast}"
    textColor: "{colors.on-roast}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.full}"
    height: 52px
  menu-card:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.on-paper}"
    typography: "{typography.headline-md}"
    rounded: "{rounded.lg}"
    padding: 10px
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

**Purpose.** Most people know two words for coffee, strong and weak, and a small roaster's whole living is in what lies between them. First Crack lets anybody choose by looking. It covers the card in the bag and the site on a phone, the price list a café owner reads between two orders, and the roast log that only another roaster will study.

**Temperament.** Density 2, tempo 3, motion 2. Big names, short lists and one object at a time; the only things that travel are the menu's card and the beans on it.

**Stance.** Bold: a cover, a title slide, a masthead or a social card is enamel blue all over, and the first two have a bean engraved in the corner. The pages inside are pale sky, cinnamon brown carries links and the one action, and the beans are the pictures.

**Calling card.** A coffee bean, larger than life, at the roast the coffee was given. On the poster eight of them run from raw jade to oiled black; one, engraved in a single ink, lies in a cover's top-right corner in `--pattern`; all eight, small, run under a title in `--ornament`. A card, a price and a place in the menu each have their own.

First Crack is named after a sound. At about 400°F the water and gas inside a coffee bean split it open, and it pops like corn. Everything before that is drying and browning; everything after it is a decision, made in seconds, about when to stop. Roasters talk about the result in words nobody outside the trade can use, such as City or Full City, so this design shows the bean instead. Eight roasts in a row need no glossary.

The names, the headings and the buttons are in Bikeshed First Crack Display, a renamed subset of Dela Gothic One: a very heavy, wide sans serif whose strokes swell towards their ends, like beans that have taken the heat. Under it runs Bikeshed First Crack Text, a renamed subset of Andada Pro, a sturdy slab serif made for small sizes, with figures that sit well in a recipe.

The sample logo is a bean at its first crack, the seam torn open a little way down. It stands in, without a letter, for whatever mark the roaster already has.

## Colors

The colours are a roastery's: the enamel of a camp coffee pot, the beans, and daylight from the loading door.

- **Band, enamel `#5193af`, and on-band `#04202c`:** every cover, title slide, masthead and social card; 4.9:1. White is for a name of 40 px or more on it, at 3.4:1, and never for text. By night `#42708a`, with pale type at 5.0:1.
- **Primary, cinnamon `#742400`:** links, the one action, a figure that stands alone, the line of a chart; 8.9:1 on the surface. By night `#cc9263`.
- **On-primary:** white by day, `#1c100c` by night.
- **Secondary, deep blue `#0f5470`:** a chart's second series, a second action and good news such as Roasted today. White holds 8.3:1 on it. By night `#8accea`.
- **Tertiary, leaf `#56600f`:** a chart's third series and the word that asks for something, such as Last bags. By night `#bcc96a`.
- **Roast `#1c100c`, on-roast white, paper `#f7f1e4` and on-paper `#1c100c`:** the menu's pill and its card, and nothing else. By night the pill is roasted lighter, `#7d4526`, so it stands off the dark page, and the paper is one step dimmer, `#eadfc8`.
- **Outline `#647d8b`:** rules and field edges, 3.7:1. By night `#6d8997`.
- **Neutral `#62727c`:** list markers, chart axes and icons.
- **Surface `#e1eef6` and on-surface `#131a1e`:** pale sky, and an ink with a little of the enamel in it. By night `#0e212a` and `#e6eff2`.
- **Surface-variant `#cbdfe9` and on-surface-variant `#3b505b`:** table heads, quiet panels and every other part of a long page; captions and secondary text. By night `#1d3641` and `#b0c4cd`.
- **Error `#a3133a`:** errors, always with the word. It is a cherry red, well apart from the brown of a link. By night `#ff9db0`.

The beans keep their own colours in their own pictures, by day and by night, and lend them to nothing else. For charts, use cinnamon, deep blue and leaf, then the neutral, then hatching, and label the parts directly: the three are near one another in greyscale. A quantity is a ramp from the pale panel to cinnamon.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 14.9:1 | 14.2:1 |
| on-surface-variant on surface | 7.1:1 | 9.2:1 |
| primary on surface (links) | 8.9:1 | 6.2:1 |
| on-primary on primary | 10.5:1 | 7.0:1 |
| on-band on band | 4.9:1 | 5.0:1 |
| error on surface | 6.6:1 | 8.4:1 |

## Typography

Scale ratio 1.2, a minor third, from an 18 px body: 15, 18, 22, 26, 31, 37, 45, 54 and 64 px, with 14 px for the smallest labels. The display face is as heavy and as wide as type gets, so the design sets it at 80% of its size and 64 px of it looks like 51; that already fills a page.

- **Display, 64, 54 and 45 px:** a cover's title and a section's title, tracked in by 0.012 em and no more, because its letters already stand close.
- **Headline, 37, 31 and 26 px:** a coffee's name, a place in the menu, the three tastes on a card.
- **Title, 22, 18 and 15 px at 700:** in the text face, for a line in a price list and a step in a roast.
- **Body, 22, 18 and 15 px at 400:** 18 px at 1.5 is the reading size, because a slab serif looks small for its size; 22 px for a lede; 15 px for notes.
- **Label, 16 px at 700, 15 and 14 px at 600, all in the text face:** buttons and the menu's pill, then table heads and the figures on a chart.

The display face comes in one weight and has no italic: never ask for bold or a slant in it, because a browser would fake both. Emphasis in a sentence is the text face's own bold or italic. The text face's figures are old-style in a sentence; use lining figures in a recipe and lining figures of one width in a column of prices. In print body is 10.5 pt and the smallest label 8 pt.

## Layout

A 12-column grid, 1120 px wide with 32 px gutters and margins of at least 24 px; one column with 16 px margins on a phone. Prose keeps to about 62 characters a line. A letter is a US Letter sheet with 0.75 in margins, and a tasting card is 4 by 6 in. A deck is 16:9 with one idea a slide.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 64 px. A bean never stands in a box of its own: it lies across an edge, on a line or at the head of a row, and its shade falls to the right and down. Leave the top-left corner of any page with the menu clear, 208 by 84 px. At 320 px the display sizes step down one level.

## Elevation & Depth

Three levels. The page is flat. A card has `--shadow-1`, a short blue-grey shade, and a card from the bag has `--shadow-2`. The menu's card alone has `--shadow-3`, because it floats over everything. A thing has an edge or a shade, never the two.

The **surface gradient** behind every sheet is the cover's enamel washed almost white, a little lighter toward its top, all in one hue.

## Shapes

Corners are sm 6 px for a badge, md 12 px for cards, pictures and buttons, and lg 18 px for the largest panels. The menu's card is rounder, 32 px, because its corner runs round the pill inside it. Only the menu's pill and the closed card behind it are fully round, like the handle and the trough of a scoop.

The **pattern** is one whole bean in a cover's top-right corner, inside the last 208 px of its 1600 px tile both ways, clear of the title on a slide and on a wide page. It is engraved, in the band's dark ink by day and its pale ink by night: lines that bow over the bean's back, thicker where it is darker. The **ornament** is eight beans from raw to nearly black.

## Motion & Micro-interaction

A section slides 12 px sideways into its place in 320 ms, once, easing out; `--motion-ambient` is `none`.

The menu is a roaster's scoop: the tool pulled out of the drum's side to look at a few beans without opening it. The dark pill in the top-left corner is its handle. Choose it and a pale card slides out sideways from behind it with its beans in a row, raw to black; then the card goes down and each bean drops to the place it stands beside, all in 620 ms, without a bounce. The names come in as the beans land. The pill stays where it was, now saying Close, so it is under the same finger. Closing takes 300 ms and goes back the way it came. Pointing at a place turns its bean by 24 degrees, as you would turn one in your fingers to look at it. With reduced motion the card is there at once, and print leaves the menu out.

Everything else uses the motion tokens, which ease out and stop: 160 ms for a state change, 320 ms for something arriving, 300 ms for it leaving. The 620 ms belong to the menu's own stylesheet.

## Voice & Content Strategy

First Crack writes like the person at the roaster with one ear on the drum. `VOICE.md` holds the detail:

- **Tone:** direct, curious and quick, because the next batch is already warming.
- **Coffees:** the farm or the blend, then the country: Finca La Bisagra, Guatemala.
- **Tastes:** three things anybody has eaten: baked apple, brown sugar, walnut.
- **Figures:** grams for coffee and water, pounds for bags, degrees in Fahrenheit.
- **Headlines:** sentence case, the fact first: Three coffees, all roasted on Tuesday.
- **Dates:** Tuesday, October 13; times as 9:10; prices as $19.00 a bag.

## Components

- **Menu:** the pill in the corner and the card that slides out from behind it, with three to five places and a bean beside each. It needs no script to open or close. Its markup, styles and script are beside this file: `@components/navigation/menu.html`
- **Roast curve:** heat against time with the bean itself at the moments that matter, and a list that says the same in words: `@components/roast-curve/roast-curve.html`
- **Tasting card:** one coffee, three tastes and a recipe, with its bean over the edge of the colour: `@components/tasting-card/tasting-card.html`
- **Price list:** one line for each coffee, its bean on a strip of enamel down the side, and three prices a pound: `@components/price-list/price-list.html`
- **Buttons:** cinnamon `button-primary` and deep blue `button-secondary`, both with white type; label-lg, md corners, 52 px high. One primary action a page.
- **Menu pill and menu card:** the dark roast and the paper; nothing else uses them.
- **Link:** cinnamon, underlined; a lighter roast by night.
- **Card:** a raised near-white with `--shadow-1`, md corners and no border.
- **Callout:** surface-variant with md corners, for a note such as "The door is open on Tuesday, from 7 to 3".
- **Table:** `table-header` in label-md on surface-variant; rows ruled 1 px in the outline colour; prices right-aligned.
- **Divider:** a 2 px rule, or the eight beans between two parts of a page.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** label-sm in cinnamon on surface-variant, for a status such as New this week.
- **Status done:** label-md in deep blue beside Roasted today.
- **Highlight:** title-md in leaf, for Last bags.
- **Icon:** neutral, line-drawn at text size; a bean is never used as an icon for an action.
- **Error text:** the error colour, saying what is wrong and what to do.
- **Code:** the reader's monospace on surface-variant; a roaster's documents rarely need it.

## Do's and Don'ts

- Do show a coffee by the bean at its own roast, from `assets/`.
- Do name tastes a ten-year-old has met.
- Do print the recipe on anything that goes home with the bag.
- Do let a bean lie over an edge, with its shade falling right and down.
- Don't use a brown page, a cream page, a steaming cup or a swirl of milk.
- Don't set white text on the enamel below 40 px.
- Don't ask the display face for bold or italic; it has neither.
- Don't scatter beans as filler; each one is a fact. In a list it is the coffee's roast; in the menu it is how far down the page the place is, the first raw and the last black.
- Don't write "artisan", "curated", "notes of" or "coffee journey".

## Decisions

- The calling card is the bean at its roast, because it is the one picture that answers the question people have, which is how dark it will be (Purpose, D-05, D-09).
- The band is enamel `#5193af`, the blue of a camp coffee pot. Brown beans stand off blue more than off any other colour, and most coffee bags are brown, black or cream (D-17).
- The name on a cover is white at 3.4:1, which large type allows; everything smaller on the enamel is in its dark ink at 4.9:1 (D-12).
- The ground `#e1eef6` is tinted toward the band at a chroma of 0.018, and the ink toward the same blue (D-13).
- Cinnamon `#742400` is the one accent in documents: the colour of a bean just before the crack. Errors are cherry, so the two are never confused (D-14).
- The menu's card is the only warm, pale thing in the design, because the darkest beans need a light ground to be seen on (D-83).
- The menu opens sideways first because a roaster's scoop does, and so the beans are seen together, in order, before they are anything to choose. It uses the browser's own popover and needs no script (D-66).
- By night the pill is roasted lighter, so a dark button does not vanish on a dark page (D-17).
- Dela Gothic One over Andada Pro: the first is swollen and heavy and clean at any size, the second is a slab serif drawn for small sizes, with lining figures for recipes and prices (D-20, D-28, D-29).
- The display face is tracked in by 0.012 em only, and any more would close its round letters (D-25). Its word space is opened a little, because the face was drawn for signs of two or three words.
- The scale ratio is 1.2: one very heavy weight already makes a level (D-24). The face is far wider than most, so the design sets it at 80% of its size through `size-adjust`: a headline a template has made room for then fits, and its heavy tails stay clear of the line below. It is never set smaller than 26 px, because under that its counters fill in; buttons and labels are in the text face.
- The pattern is engraved in one ink, and only the pictures are brown. A template may show a pattern at half strength, and brown at half strength over this blue is grey; dark ink stays a darker blue (D-51).
- The beans of the price list lie on one strip of enamel, because a dark roast on a dark page cannot be seen (D-17).
- The roast curve puts a bean on the line at the four moments that matter, and a list beside it says everything the line does (D-71). Its shape follows what a probe really reads: the drum's heat dying away, and the beans' own heat rising more and more slowly.
- `--shadow-3` belongs to the menu alone: it is the only thing that floats (D-41).
- `--initial-letter` is `normal`; a price list has no drop cap. `--motion-enter` is a 320 ms slide from the side, once (D-42, D-43).
- The band deepens by one step toward its foot and the desk lightens toward its top, each in its own hue, as glaze pools at the foot of a pot (D-15, D-51).
- The poster's cover shows the menu at rest. Further down, two stills show the scoop out and the card down, at the size they really are, with every bean in both (D-44, D-96).
- The roastery, its farms, its batches and its prices are invented. The temperatures and times are what a small drum roaster really shows (D-56).
- Rejected: brown paper, a cream ground and a hand-drawn cup. It is every café's first idea, and the bean disappears into it.
- Rejected: a sack-cloth texture with stencilled letters. It says where coffee was shipped from a hundred years ago, and nothing about how it tastes on Tuesday.
