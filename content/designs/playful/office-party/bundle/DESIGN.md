---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Office Party
description: The social committee's own design, for the staff newsletter, the party notice, the bake-off sign-up and the leaving collection. Every cover is party magenta with a fistful of confetti thrown into its top corner, a bunch of balloons is tied at the top of the desk under every sheet, and the headings are set in round, bubbly letters.
colors:
  primary: "#1736c8"
  on-primary: "#ffffff"
  secondary: "#ad36a7"
  on-secondary: "#ffffff"
  tertiary: "#c27a00"
  neutral: "#8a7484"
  surface: "#fdf6f9"
  on-surface: "#271f25"
  surface-variant: "#f6eaf1"
  on-surface-variant: "#5f4b59"
  outline: "#e5d0dc"
  error: "#a32a1a"
  band: "#ad36a7"
  on-band: "#ffffff"
  dark:
    primary: "#8a8dff"
    on-primary: "#24122c"
    secondary: "#d25ccb"
    on-secondary: "#24122c"
    tertiary: "#ffcf70"
    neutral: "#a08f9c"
    surface: "#24122c"
    on-surface: "#f4e9f0"
    surface-variant: "#311d3a"
    on-surface-variant: "#d0bccb"
    outline: "#4b3654"
    error: "#ff9b8a"
    band: "#4a1446"
    on-band: "#ffffff"
typography:
  display-lg:
    fontFamily: Bikeshed Office Party Display, Trebuchet MS, sans-serif
    fontSize: 61px
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: -0.02em
  display-md:
    fontFamily: Bikeshed Office Party Text, Trebuchet MS, sans-serif
    fontSize: 49px
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: -0.018em
  display-sm:
    fontFamily: Bikeshed Office Party Display, Trebuchet MS, sans-serif
    fontSize: 39px
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: -0.014em
  headline-lg:
    fontFamily: Bikeshed Office Party Text, Trebuchet MS, sans-serif
    fontSize: 31px
    fontWeight: 700
    lineHeight: 1.18
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Bikeshed Office Party Display, Trebuchet MS, sans-serif
    fontSize: 25px
    fontWeight: 700
    lineHeight: 1.22
    letterSpacing: -0.004em
  headline-sm:
    fontFamily: Bikeshed Office Party Display, Trebuchet MS, sans-serif
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Office Party Text, Trebuchet MS, sans-serif
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Office Party Text, Trebuchet MS, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Office Party Text, Trebuchet MS, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Office Party Text, Trebuchet MS, sans-serif
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Office Party Text, Trebuchet MS, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Office Party Text, Trebuchet MS, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Office Party Text, Trebuchet MS, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.02em
  label-md:
    fontFamily: Bikeshed Office Party Text, Trebuchet MS, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.03em
  label-sm:
    fontFamily: Bikeshed Office Party Text, Trebuchet MS, sans-serif
    fontSize: 12px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.05em
  code-md:
    fontFamily: ui-monospace, monospace
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  code-sm:
    fontFamily: ui-monospace, monospace
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
rounded:
  sm: 6px
  md: 12px
  lg: 20px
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
    duration: 300ms
    timingFunction: cubic-bezier(0.2, 0.9, 0.3, 1.15)
  surface-exit:
    duration: 180ms
    timingFunction: cubic-bezier(0.4, 0, 1, 1)
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.full}"
    padding: 16px
    height: 44px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.full}"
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
    textColor: "{colors.secondary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: 4px
  status-done:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
    typography: "{typography.label-md}"
  highlight:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
    typography: "{typography.label-md}"
  icon:
    textColor: "{colors.neutral}"
  error-text:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
    typography: "{typography.body-md}"
  code:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    typography: "{typography.code-md}"
    rounded: "{rounded.sm}"
    padding: 4px
---

## Overview

**Purpose.** For colleagues inside one workplace reading what the social committee sends round: the staff newsletter, the notice for the winter party, the bake-off sign-up sheet and the note about a leaving collection, read off the noticeboard by the kettle or on a phone in the lift. Colleagues should catch the mood of the kitchen the morning after somebody hung the bunting: a little ridiculous, warm, and clear about where to be and when.

**Temperament.** Density 2, tempo 3, motion 2. Enough on a page for a newsletter's five items, a big jump from a bubbly headline to the plain reading size, and one small pop as a card arrives.

**Stance.** Bold: covers, title slides and mastheads are party magenta from edge to edge, by day and by night; inside a page the colour comes back to links, figures and one button, on a pale pink paper.

**Calling card.** The party's paper decorations. On every cover a fistful of confetti, paper rectangles, folded squares and curls of ribbon, is thrown into the top-right corner, carried by `--pattern`; and under every sheet a bunch of three balloons is tied at the top right of the desk, carried by `--gradient-surface`, so an invoice for the catering arrives at the party too.

Office Party is the committee's design, not the company's. It is meant for the notices nobody has to read and everybody does: a party on the twelfth, a bake-off with a judge, a card going round for somebody's last day. So it is loud on the cover and plain inside, where the time, the room and the deadline have to be right.

Two faces share the work. Bikeshed Office Party Display, a renamed subset of Gluten, sets the headings: round, heavy, slightly bouncy letters that read as hand-drawn party lettering without being a script. Bikeshed Office Party Text, a renamed subset of Sarabun, sets everything read: a plain, open sans with a true italic and figures that line up in a list of who brought what.

The sample logo is a run of paper bunting, four pennants on a sagging string, in the party's magenta, amber, blue and raspberry. It carries no letters, so it never contradicts the name a notice gives; a committee replaces it with its own.

## Colors

The palette is a party's: one loud magenta on the cover, and inside, the colours of balloons kept to jobs.

- **Band, party magenta `#ad36a7`, and on-band white:** every cover, title slide and masthead, at 5.4:1. By night the band deepens to a plum magenta `#4a1446`, still with white words, so a cover is never the brightest thing on a phone at night.
- **Primary, cobalt `#1736c8`:** links, the main button, a sign-up's deadline, a figure, the first bar of a chart, and the ground of a social post. By night a periwinkle, `#8a8dff`.
- **On-primary, white:** words on a blue button. By night the plum `#24122c`.
- **Secondary, the cover's magenta `#ad36a7`:** a second button, a "new" tag, the second series of a chart: the one place the cover's colour comes inside. By night `#d25ccb`.
- **Tertiary, balloon amber `#c27a00`:** the third series of a chart and nothing that is read, at 3.2:1 on the page. By night `#ffcf70`.
- **Neutral `#8a7484`:** list markers, chart axes and icons.
- **Surface `#fdf6f9` and on-surface `#271f25`:** a page with a breath of pink in it, and a plum-black ink. By night a deep plum `#24122c` and a pale `#f4e9f0`, short of white.
- **Surface-variant `#f6eaf1` and on-surface-variant `#5f4b59`:** table headers, callouts and the desk; captions, dates and small print. By night `#311d3a` and `#d0bccb`.
- **Outline `#e5d0dc`:** hairlines between rows and round a field. By night `#4b3654`.
- **Error `#a32a1a`:** a brick red, always with a word: "Sign-up closed". By night `#ff9b8a`.

For charts, use blue, magenta and amber in that order, then the neutral. They sit at three lightnesses, blue darkest, magenta between and amber lightest by day, and by night magenta lowest, periwinkle between and gold highest, so bars side by side stay apart without colour vision and on a greyscale printout, and each keeps at least 3:1 on the page. A quantity is a ramp of blue from the outline to the primary.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 15.1:1 | 14.8:1 |
| on-surface-variant on surface | 7.5:1 | 9.8:1 |
| primary on surface (links) | 8.2:1 | 6.1:1 |
| on-primary on primary | 8.8:1 | 6.1:1 |
| on-band on band | 5.4:1 | 14.2:1 |
| on-secondary on secondary | 5.4:1 | 5.1:1 |
| error on surface | 6.8:1 | 8.6:1 |

## Typography

Scale ratio 1.25, from a body size of 16 px: 13, 16, 20, 25, 31, 39, 49 and 61 px. A major third gives a party notice its big headline and a sign-up its calm list, with clear steps between.

- **Display, 61 and 39 px in Gluten at 800 and 700, 49 px in Sarabun at 800:** a cover's title and the figure collected in Gluten, leading 1.08 to 1.12, tracked in by 0.014 to 0.02 em, so the round letters touch without crowding. The middle size carries a slide's statement, the closing line and a row of figures, so it is Sarabun at its heaviest: Gluten sets so wide that a statement broke into five short lines.
- **Headline, 31 px in Sarabun at 700, then 25 and 20 px in Gluten at 700 and 600:** the largest carries every slide's title and an invoice's, tracked in by 0.02 em and set in the text face because Gluten's round letters run so wide that a slide title would break onto four lines; a section's heading in a document stays in Gluten. Sentence case, short.
- **Title, 20, 16 and 13 px:** Sarabun at 700, for a card's heading, a table's caption, a name on a sign-up.
- **Body, 20, 16 and 14 px:** Sarabun at 400. 16 px at 1.6 is the reading size, untracked; 20 px for a slide's body and the lede under a headline; 14 px for notes and dense tables.
- **Label, 14, 13 and 12 px:** Sarabun at 700, tracked 0.02 to 0.05 em: buttons, table headers, the small line over a date.
- **Code, 14 and 13 px:** the reader's own monospace, for the odd room code or link; a committee rarely needs it.

Gluten draws its hyphen as long as a dash, so its subset leaves the hyphen out and an id such as INV-2026-013 in a heading takes a plain hyphen from the fallback face. Display figures are lining and proportional, so a 1 leaves no gap in "December 12"; Sarabun's figures are tabular as drawn, so a column of contributions lines up. In print, body is 11 pt and the smallest label 8 pt.

## Layout

A 12-column grid, 1120 px wide with 24 px gutters; prose keeps to about 66 characters a line. A newsletter runs one item after another, each with its own headline, and lets a short item sit beside a long one when the page is wide. A sheet for paper is US Letter with 0.75 in margins, set in one pair of size properties beside its `@page` rule.

Spacing: xs 4 px, sm 8 px, md 16 px, lg 32 px, xl 48 px. A notice opens with its date in a label, the headline, then md before the details; items in a newsletter are lg apart; a sign-up's rows are sm apart. On a phone at 320 px, margins fall to md and the display sizes step down one level.

## Elevation & Depth

By day, depth is a soft shadow from one light above, in the plum ink, never coloured: a hairline contact shade under a card and a longer, fainter fall below it. By night nothing casts a shadow; a panel is lifted a step in lightness from the plum, with a hairline of its own light at the edge.

The **desk** behind an invoice or a deck is the surface-variant with the calling card's balloons tied at its top right: magenta in front with a small shine on it, yellow and blue behind, each lit from the front. By night the same three hang in the dark at lower brightness. Print drops the shadows and the desk; the cover's magenta prints only on covers.

## Shapes

Round, like the letters: sm 6 px for code and tags, md 12 px for callouts and fields, lg 20 px for cards and slides, and full only for buttons and badges, which are the paper tickets a raffle hands out. Rules are 1 px hairlines in the outline colour.

The **pattern** is the confetti: about sixty pieces of paper in balloon yellow, white, sky blue, orange, lime and pink, rectangles, folded squares and curls of ribbon, thick at the very corner of a 1600 px tile and thinning out above where a cover's figure card begins, with nothing below or to the left where words go. It is never a field of dots and never a run of stripes. There is no **ornament**: under a title the cover has only its magenta, and a section slide has the magenta down its edge.

## Motion & Micro-interaction

Motion is one pop. A card, section or slide arrives with `--motion-enter`: from a touch smaller and a degree askew to rest, in 300 ms on an ease that overshoots very slightly, as a sticker is slapped onto a noticeboard. Nothing loops or drifts afterwards (`--motion-ambient` is `none`); the confetti has already landed.

Interface feedback uses the motion tokens: state changes in 120 ms, a surface entering in 300 ms, one leaving in 180 ms. Print shows the page at rest, and a reader who asks for reduced motion sees no entrance at all.

## Voice & Content Strategy

Office Party writes like the colleague everybody is glad runs the committee: warm, a little silly about itself, and exact about the time and the room. `VOICE.md` holds the detail:

- **Tone:** cheerful and plain. The joke is in a name or an aside, never in a fact.
- **Logistics first:** what, when, where, by when to reply, in that order.
- **Headlines:** sentence case, the event and its date: "The winter party is on December 12".
- **Dates and times:** December 12, 5:00 pm; room names as the building writes them.
- **People:** first names, as colleagues use them; nobody is named in a joke without being asked.

## Components

- **Buttons:** blue `button-primary` and magenta `button-secondary`, label-lg, full corners like a raffle ticket, 44 px high. One primary action a notice: "Sign up for the bake-off".
- **Link:** cobalt, underlined. Periwinkle by night.
- **Card:** the surface with `--shadow-2` and lg corners: one item of a newsletter, one dish on a sign-up.
- **Callout:** surface-variant with md corners, for the line that matters most: "Tell us about allergies by Friday."
- **Table:** `table-header` in label-md on surface-variant, hairline rows, figures right-aligned: a sign-up sheet, a list of contributions.
- **Divider:** the outline hairline between items.
- **Caption:** body-sm in on-surface-variant, under a photograph of last year's cakes.
- **Badge:** label-sm in magenta on surface-variant, full corners, for "Full" or "Places left".
- **Status done:** label-md in magenta, beside "Paid" or "Booked".
- **Highlight:** label-md in magenta, for "New".
- **Icon:** neutral, line-drawn, at text size.
- **Error text:** brick red with what went wrong and what to do: "The list is full. Ask Dana to add a reserve."
- **Code:** the reader's monospace on surface-variant, sm corners.

## Do's and Don'ts

- Do keep the confetti for covers, title slides, posts and mastheads; inside a page, magenta returns only as the second button, a badge and the "New" highlight.
- Do put the date, the time and the room in the first two lines of every notice.
- Do let the balloons stay at the top right of the desk, beside the sheet, never under it.
- Do write who to ask, by name, at the foot of a sign-up.
- Don't scatter confetti under a headline, a paragraph or a figure; it belongs in the corner.
- Don't add a second pattern, stripes of streamer or a field of dots.
- Don't set body text in the display face; Gluten is for headings and figures.
- Don't make a joke out of a date, an amount or a person's name.
- Don't set words in the amber; it is a chart's third colour, too light to read at text size.

## Decisions

- Party magenta `#ad36a7` as the band: it is the colour of a party and of nothing at work, so a reader knows from the thumbnail that this notice is from the committee and not from finance (Purpose). It sits within one hue's own range on the cover, lighter where the light falls (D-15).
- By night the band deepens to a plum magenta `#4a1446` with white words, because a magenta slab at full strength would be the brightest thing on a phone in the evening (D-17); the confetti carries the cover by night.
- The calling card is the party's paper decorations: confetti in `--pattern` on every cover, and a bunch of balloons in `--gradient-surface` on the desk, because the invoice and the deck read the desk and not the pattern, and a card that reaches only the cover would miss the catering bill (Purpose).
- The confetti is paper rectangles, folded squares and ribbon curls, thick at the corner and gone above the figure card: what a party popper actually throws, never dots or stripes, and never under words (D-51).
- Cobalt `#1736c8` is the one accent, for links, the main button, a figure and the first series of a chart: the blue balloon in the bunch, far enough from the magenta cover that a link inside never reads as a piece of the cover, at 8.2:1 on the page. It is darker and greyer than a browser's own link blue, so a link never looks unstyled. No hue of its own was left in the playful family: teal, green, orange and violet each fall within 0.06 of another design's accent, so the blue is shared with Pet Detective, whose serge blue is lighter and greyer. The two read apart at a glance by everything else: a magenta cover with confetti and Gluten against a manila folder and Grandstander.
- Cobalt `#1736c8`, magenta `#ad36a7` and amber `#c27a00` sit at three lightnesses by day, and `#d25ccb`, `#8a8dff` and `#ffcf70` by night, so a chart of contributions reads without colour vision and on a greyscale printout (D-19).
- Error is a brick red `#a32a1a`, always written as a word, never left to the colour (D-71).
- Gluten for display and a document's headings: round, heavy party lettering that a reader recognises from across the kitchen, but a sans, so a headline is still read in one glance. A slide's title is Sarabun at 700, because in Gluten it ran past the slide's measure; the cover's title, the section numbers, a lone figure and a quote stay in Gluten; a slide's statement, its row of figures and its closing line are Sarabun at 800, because Gluten set a statement in five short lines. Sarabun for text: plain and open, with a true italic and bold, so emphasis is never faked (D-20, D-29), and tabular figures as drawn.
- The text face is only Sarabun and the reader's own monospace stands in for code: a committee's notices hold a room code at most, and a third face would be a download nobody needs (D-20).
- `--shadow-1` to `--shadow-3` are soft shadows from one light in the plum ink by day, and hairline rings by night, never a coloured glow (D-16, D-41).
- `--gradient-accent` is the cobalt, so a post in a feed has its own ground and the confetti shows on it as well as on magenta, with white words at 7.2:1 or more on every stop.
- `--ornament` is `none`: the card lives in the corner of the cover and on the desk, and another line under a title would only be a different underline.
- `--logo`, `--logo-on-primary` and `--logo-dark` give the bunting with an ink string and four colours on paper, in white and yellow on the magenta cover, and in the night's pink, gold, periwinkle and orange on the dark page. Bunting is the committee's own material, the thing it hangs before anything else (D-45).
- `--motion-enter` is one 300 ms pop, within the 400 ms an element may take (motion 2), ending at rest; `--motion-ambient` is `none`, because a document cannot pause confetti that keeps falling (D-43, D-44).
- Waives D-91: the pop overshoots once, very slightly, because motion 2 lets a card arrive with a little life, and a sticker slapped on a noticeboard is the party's one gesture; nothing moves after it, and reduced motion and print see none of it.
- Waives D-15: `--gradient-surface` draws three separate balloons, magenta, yellow and blue. Each is one hue's own range from its lit centre to its edge, and no stop blends one hue into another; the check reads them as one gradient because the desk is one property.
- Rejected: a pastel party, pale pink and mint with a light script for headings. Pretty on a card, but the script fails at a phone's size and the pale cover disappears in a gallery of thumbnails.
- Rejected: a confetti-covered page, pieces scattered over the whole ground. It is the first thing a generator draws for "party", and it puts paper under every word a colleague needs to read.
