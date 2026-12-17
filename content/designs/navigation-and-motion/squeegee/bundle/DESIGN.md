---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Squeegee
description: A neighbourhood window-washing crew, seen through the window it has just cleaned. A poster's cover is a soaped pane with one clean pass across it and the morning sky behind, documents carry a corner of the same suds, quotes draw every pane they charge for and the menu washes the side of the page in three coats. For trades that come to the door, and the quotes, notes and day plans they leave there.
colors:
  primary: "#00317e"
  on-primary: "#ffffff"
  secondary: "#744800"
  on-secondary: "#ffffff"
  tertiary: "#8a2c67"
  neutral: "#51667f"
  surface: "#e3edf9"
  on-surface: "#141a21"
  surface-variant: "#c6dcf4"
  on-surface-variant: "#33475e"
  outline: "#58708d"
  error: "#a81222"
  band: "#5ea8f9"
  on-band: "#05224a"
  glass: "#05224a"
  on-glass: "#ffffff"
  dark:
    primary: "#82b4f6"
    on-primary: "#071a33"
    secondary: "#e9b45c"
    on-secondary: "#0b1c38"
    tertiary: "#f09bcb"
    neutral: "#8499b8"
    surface: "#0b1c38"
    on-surface: "#e7eef9"
    surface-variant: "#1a3158"
    on-surface-variant: "#b5c6e0"
    outline: "#738aae"
    error: "#ff9d9d"
    band: "#435ab8"
    on-band: "#f2f8ff"
    glass: "#040c1c"
    on-glass: "#ffffff"
typography:
  display-lg:
    fontFamily: Bikeshed Squeegee Display, Arial, sans-serif
    fontSize: 61px
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: -0.02em
  display-md:
    fontFamily: Bikeshed Squeegee Display, Arial, sans-serif
    fontSize: 49px
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: -0.015em
  display-sm:
    fontFamily: Bikeshed Squeegee Display, Arial, sans-serif
    fontSize: 39px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Squeegee Display, Arial, sans-serif
    fontSize: 31px
    fontWeight: 400
    lineHeight: 1.15
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Bikeshed Squeegee Display, Arial, sans-serif
    fontSize: 25px
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: -0.005em
  headline-sm:
    fontFamily: Bikeshed Squeegee Display, Arial, sans-serif
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.25
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Squeegee Text, Verdana, sans-serif
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Squeegee Text, Verdana, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.45
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Squeegee Text, Verdana, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.45
    letterSpacing: 0em
  body-lg:
    fontFamily: Bikeshed Squeegee Text, Verdana, sans-serif
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Squeegee Text, Verdana, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Squeegee Text, Verdana, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Squeegee Text, Verdana, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  label-md:
    fontFamily: Bikeshed Squeegee Text, Verdana, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  label-sm:
    fontFamily: Bikeshed Squeegee Text, Verdana, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
rounded:
  sm: 4px
  md: 8px
  lg: 14px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 32px
  xl: 56px
motion:
  state-change:
    duration: 140ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 320ms
    timingFunction: cubic-bezier(0.3, 0, 0.15, 1)
  surface-exit:
    duration: 380ms
    timingFunction: cubic-bezier(0.5, 0, 0.5, 1)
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
  menu-glass:
    backgroundColor: "{colors.glass}"
    textColor: "{colors.on-glass}"
    typography: "{typography.display-sm}"
  menu-button:
    backgroundColor: "{colors.glass}"
    textColor: "{colors.on-glass}"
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

**Purpose.** A trade that comes to the door is hired on a count, a date and a note left behind. Squeegee makes those three things: a price the customer can check, a card for the doorknob and the day's route for whoever is driving. It also makes the site where a neighbour finds the number. Every page looks like the job has just been done.

**Temperament.** Density 2, tempo 3, motion 3. Very large names, then short plain lines; the only thing that travels is the menu, which is washed into place.

**Stance.** Bold: covers, title slides, mastheads and social cards are a clear sky blue from edge to edge, with suds in the corner of a cover or a title slide. Inside, pages are the same sky washed nearly white, deep blue carries links and the one action, and panels of dark glass hold what comes last.

**Calling card.** One clean pass: a stripe wiped through soap, with the blade at the end of it. On the poster it crosses the whole cover and the name stands on the glass it cleared. It is in a cover's top-right corner in `--pattern`, under a title in `--ornament`, and in the sample logo; the day's route is the same pass, going along, back and along again.

Two people with a bucket do not need to look like a franchise. They need the neighbours to see, from across the street, that the work is good. So this design puts the work itself on the cover, the foam, the brass and the glass that has been cleared, and then says the rest the way it would be said on a doorstep.

The names and the headings are in Bikeshed Squeegee Display, a renamed subset of Paytone One, one heavy weight with slanted cuts that looks painted on the side of a van. Under it runs Bikeshed Squeegee Text, a renamed subset of Andika, which was drawn for people who are learning to read: no two letters in it can be taken for each other, so it holds up on a card read in the rain.

The sample logo is a window in its frame, soaped, with one clean stripe across it and the blade at the end. It names nobody, so a crew can wear it until it has a mark of its own. On the poster's cover it is on the menu's button.

## Colors

The colours are a morning's: sky through clean glass, white suds, dark glass where the house is still asleep, and brass.

- **Band, morning sky `#5ea8f9`, and on-band `#05224a`:** every cover, title slide, masthead and social card; 6.3:1. It never takes white type. By night `#435ab8`, the sky after sunset, with pale type at 5.8:1.
- **Primary, deep blue `#00317e`:** links, the one action, a figure that stands alone; 10.2:1 on the surface. By night `#82b4f6`.
- **On-primary:** white by day, `#071a33` by night.
- **Secondary, old brass `#744800`:** a chart's second series and a second action. By night `#e9b45c`.
- **Tertiary, soap-film pink `#8a2c67`:** a chart's third series and the word that asks for something, such as Still to pay. By night `#f09bcb`.
- **Glass `#05224a` and on-glass `#ffffff`:** the menu and its button, the back of a door hanger and the foot of a page; 15.7:1. By night `#040c1c`, so it still sits below the page.
- **Outline `#58708d`:** rules and field edges, 4.3:1. By night `#738aae`.
- **Neutral `#51667f`:** list markers, chart axes and icons.
- **Surface `#e3edf9` and on-surface `#141a21`:** the sky washed nearly white, and an ink with a little of it. By night `#0b1c38` and `#e7eef9`.
- **Surface-variant `#c6dcf4` and on-surface-variant `#33475e`:** table heads, quiet panels and every other part of a long page; captions and secondary text. By night `#1a3158` and `#b5c6e0`.
- **Error `#a81222`:** errors, always with the word. By night `#ff9d9d`.

The suds, the water and the brass keep their own colours in their own pictures. A film of soap splits the light into faint pinks and greens; they belong to the picture and are used nowhere else. The glass in a quote's windows is the day's sky by day and by night, because it is a drawing of a window. For charts, use deep blue, brass and pink, then the neutral, then hatching, and label the parts directly: brass and pink come out of a black-and-white printer as one grey. A quantity is a ramp from the pale panel to deep blue.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 14.8:1 | 14.5:1 |
| on-surface-variant on surface | 8.1:1 | 9.8:1 |
| primary on surface (links) | 10.2:1 | 7.9:1 |
| on-primary on primary | 12.1:1 | 8.1:1 |
| on-band on band | 6.3:1 | 5.8:1 |
| on-glass on glass | 15.7:1 | 19.5:1 |
| error on surface | 6.4:1 | 8.5:1 |

## Typography

Scale ratio 1.25, a major third, from a 16 px body: 13, 16, 20, 25, 31, 39, 49 and 61 px, with 14 px for notes. The steps are wide because these pages are read from a doorstep, or over somebody's shoulder in a van.

- **Display, 61, 49 and 39 px:** a cover's title, a section's title and a place in the menu, tracked in by 0.02 to 0.01 em so a short name stands as one block.
- **Headline, 31, 25 and 20 px:** a time on the route, a price under a window.
- **Title, 20, 16 and 13 px at 700:** in the text face, for an address or a room.
- **Body, 20, 16 and 14 px at 400:** 16 px at 1.6 is the reading size, because the text face has a tall lower case and looks large for its size; 20 px for a lede; 14 px for notes.
- **Label, 16, 14 and 13 px at 700:** buttons, table heads and the boxes somebody ticks.

The display face has one weight and no italic: never ask for either. The text face has a regular, an italic and a bold, and nothing between them; the italic is for a note one washer leaves another. Its figures are all one width, so a column of prices lines up by itself. In print body is 10.5 pt and the smallest label 8.5 pt.

## Layout

A 12-column grid, 1120 px wide with 32 px gutters and margins of at least 24 px; one column with 16 px margins on a phone. Prose keeps to about 65 characters a line. A quote is a US Letter sheet with 0.75 in margins, and a door hanger is 3.5 by 8.5 in. A deck is 16:9 with one idea a slide.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 56 px. Words are set from the left of their column and never centred; the piece they speak of is beside them where it is tall and under them where it is wide. A cover or a title slide may carry the soaped window; every other page has suds in its top corner at most. Leave the top-right corner of any page with the menu clear, 160 by 80 px. At 320 px the display sizes step down one level.

## Elevation & Depth

The page is flat. A card has `--shadow-1`, a short blue shade, and a quote has `--shadow-2`. A door hanger has a longer shade of its own, because it hangs clear of the door. `--shadow-3` is for a dialog. In the menu the mop and the blade each throw a shade on what is below them. Give a thing a line round it or a shade under it, not both.

The **surface gradient** behind every sheet is the sky washed nearly white, a little paler toward its foot, all in one hue.

## Shapes

Corners are sm 4 px for a badge, md 8 px for buttons and cards, and lg 14 px for a quote and other large panels. Where the day's route turns, its corner is the wide arc a wrist makes, 78 px. In a quote a window is drawn square to the page, with bars between its panes; its frame is the ink of the page, so it is dark by day and pale by night.

The **pattern** is suds in a cover's top-right corner with one pass through them, inside the last 208 px of its 1600 px tile both ways, clear of the title on a slide and on a wide page. Its bubbles are round, the small ones filled and the large ones drawn as rings, and its tool is one dark ink, so it holds at half strength. It is drawn for the sky; on a pale page use the ornament. The **ornament** is one pass lying under a title.

## Motion & Micro-interaction

A section comes down 10 px into its place in 320 ms, once, the way a blade is pulled; `--motion-ambient` is `none`.

The menu is washed in three coats. Choose it and a mop brings suds down the side of the page, the soap lets go and runs 100 ms behind, and a blade leaves clear dark glass 100 ms behind that, each over 400 ms. The places rise into view on the glass, 40 ms apart, and by 920 ms everything is still. The mop, the drips and the blade stop one above another at the foot, so you can see what came down. Closing takes the coats up in the other order in 560 ms. With reduced motion the window is simply clean, and print leaves the menu out.

Everything else uses the motion tokens: 140 ms for a state change, 320 ms for something arriving, 380 ms for it leaving. The 400 ms and the 40 ms belong to the menu's own stylesheet.

## Voice & Content Strategy

Squeegee writes the way people talk on a doorstep with a wet sleeve: the count, the date and anything you ought to know. `VOICE.md` holds the detail:

- **Tone:** brisk, obliging and dry, because there are six more houses today.
- **Prices:** the count, then the rate, then the sum: 31 panes at $3, $93.
- **Notes:** what was found, and what was not touched: The left-hand bedroom window sticks. We did not force it.
- **Figures:** digits for panes, house numbers, times and dollars; words for one to nine people or doors.
- **Headlines:** sentence case, where and when first: We will be on Clover Street on Thursday.
- **Dates:** Thursday, April 8; times as 9 am in a letter and 9:00 on the route.

## Components

- **Menu:** the button in the corner and a window 480 px wide at the side of the page, with three coats and four to seven places on the last. Seven take a smaller step of type on a short screen. It needs no script to open or close. Its markup, styles and script are beside this file: `@components/navigation/menu.html`
- **Quote by the pane:** every window drawn with the panes it has, a price under each and the sum by rate. Nine rooms of ordinary windows fit one Letter sheet, and a window may be eight panes across: `@components/pane-quote/pane-quote.html`
- **Door hanger:** a card with a hole and a slit for the knob. The front goes up a few days before, printed for the house with its count and both sums; the back says how to pay, above blank lines and boxes that are filled in with a pen at the door: `@components/door-hanger/door-hanger.html`
- **Route:** seven to nine stops along one pass, an arrow from each to the next and the blade where it ends, if the last row has room for it. Any other number of stops is a plain list: `@components/route/route.html`
- **Buttons:** deep blue `button-primary` and brass `button-secondary`, both with white type by day and near-black by night; label-lg, md corners, 48 px high. One primary action a page. On the sky a button is dark glass.
- **Menu glass and menu button:** the dark glass and white type of the last coat; the button that floats over the page has a pale 2 px edge, because the foot of the page is as dark as it is.
- **Link:** deep blue, underlined; pale blue by night.
- **Card:** a raised near-white with `--shadow-1`, md corners and no border.
- **Callout:** surface-variant with md corners, for a note such as "If it rains, we come the Thursday after".
- **Table:** `table-header` in label-md on surface-variant; rows ruled 1 px in the outline colour; sums right-aligned.
- **Divider:** a 2 px rule, or the pass lying down between two parts of a page.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** label-sm in deep blue on surface-variant, for a status such as Booked.
- **Status done:** label-md in brass beside Washed, always with the word.
- **Highlight:** title-md in pink, for Still to pay.
- **Icon:** neutral, line-drawn at text size; never a star, a glint or a spray bottle.
- **Error text:** the error colour, saying what is wrong and what to do.
- **Code:** the reader's monospace on surface-variant; a crew's papers rarely need it.

## Do's and Don'ts

- Do draw each window with the panes it really has, and check the count against the sum.
- Do say what was not done, and why, on the back of the hanger.
- Do keep words on clean glass, clear of the suds.
- Do let a pass go one way and come back, and show where it stopped.
- Don't draw stars or glints on glass. Clean glass is shown by what you can see through it.
- Don't set white type on the sky by day.
- Don't set words over suds or running water.
- Don't mirror the tool's picture or turn it by more than 40 degrees. Its light comes from the upper left, so there is a second picture for going the other way.
- Don't write "streak-free", "crystal clear" or "sparkling".

## Decisions

- The calling card is the pass, not the tool: a stripe of clean glass is the one thing this trade sells (Purpose, D-05, D-09).
- The band is a clear morning sky, `#5ea8f9`, because that is what is behind a clean window. On a cover it is seen through soap, not printed flat (D-17).
- Type on the band is a navy by day and pale by night. White on the day's sky would be 2.5:1 (D-12).
- The ground `#e3edf9` is the sky washed nearly white, and the ink leans the same way (D-13).
- Waives D-15: the suds hold faint pinks and greens side by side, because a film of soap splits daylight into them. They are in the pictures of suds and nowhere else.
- Deep blue `#00317e` is the one accent in documents. Brass and pink are for a second and a third series and never compete with it (D-14).
- The suds are cells with walls, worked out from a map of how the mop went over the glass. The stripe has a ragged edge and drops where the rubber passed, because a clean edge would look like a mask (D-48).
- The name is bent along the pass. Anywhere else in this design type is set straight, and only the words on the cover lean with the glass.
- On a phone the cover keeps its height and moves the window sideways, so the blade stays in sight and the name stands level with it.
- The menu is three coats, because one alone would be a blind. Each has the edge it has on a real window: a mop's sleeve, drips, and a blade only on the last. It uses the browser's own popover and needs no script to open or close. With scripts off it stays until the reader closes it, so on a phone the place they chose is waiting under it. The three edges stop at different heights so the order can still be read when everything is still.
- The menu's blade is drawn in CSS, because it has to be as wide as the menu: rubber above, brass below, the way it sits when it is pulled down. The brass tool is a picture, so it is never stretched, and the route has one for each way it can point, both lit from the upper left (D-41).
- The route is a list in the order of the day, and its second row runs from right to left because the crew does come back down the other side. An arrow under each time points to the next stop, so nobody has to work that out in a van. The blade needs half a row or a third of one, so a full last row goes off the edge without it. Below 600 px it is a plain list.
- Waives D-38: where the route turns, its corners are 78 px, or 64 px with two stops to a row. That is the bend of a wrist at the end of a pass.
- The quote draws its windows from two numbers, across and down. The sky in them is paler toward the rooftops, as it is outside, and no light is drawn on the glass. The words under each are typed, so count them against the drawing before you send it.
- The hanger is drawn at its real size on the screen, with a hole 1.3 in across and a slit to the top edge, which is how a card gets past a knob wider than its hole. Its back is dark, so nobody leaves the wrong side showing, with its slit the other way over, because it is the same card turned round. It has a pale sheet to write on, because no pen shows on dark glass.
- Paytone One over Andika: a van's lettering and a first reader's alphabet. Neither is a face that interfaces use, and neither looks like a cleaning product (D-21).
- The scale ratio is 1.25: one heavy weight at the top, and a body that looks large for its size (D-24).
- The suds in a cover's corner are `--pattern` and the pass under a title is `--ornament`: the calling card at two sizes, for a cover and for a page (D-39).
- The poster's three coats stand in one window of three lights, because they are one thing at three moments (D-34).
- A card is one step lighter than the ground, with a short blue shade and no line round it, and its gradient is the sky again, washed nearly white. Rules are plain and thin, so the pass stays the only broad stripe on a page (D-39, D-41).
- `--initial-letter` is `normal`; a quote has no drop cap. `--motion-enter` is a 10 px pull, once (D-42, D-43).
- The poster's cover shows the menu at rest. The three coats have a part of their own further down, with the poster's real places on the glass (D-44, D-96).
- One Ladder Window Washing, its two people, its customers and their streets are invented (D-56).
- Rejected: a spray bottle, a star on every pane and the word sparkle. That is how the bottle under the sink is sold, and it shows everything except a window.
- Rejected: a black-and-white photograph of men on a skyscraper. It is a fine picture, but it belongs to somebody else's nerve, and this crew works from one ladder.
