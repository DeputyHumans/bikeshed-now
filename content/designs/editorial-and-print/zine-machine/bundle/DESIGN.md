---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Zine Machine
description: A photocopied fanzine. Covers run off on fluorescent orange copy paper in black toner, pages in toner on grey-white, a cut-out headline in heavy capitals, typed headings and labels, and a sturdy slab for the reading. For a music fanzine's issues, gig lists, tape-swap sheets and the invoice for a box of back issues.
colors:
  primary: "#14120f"
  on-primary: "#f1efe8"
  secondary: "#ff963d"
  on-secondary: "#14120f"
  tertiary: "#5c5951"
  neutral: "#8a867d"
  surface: "#f1efe8"
  on-surface: "#1e1c19"
  surface-variant: "#e6e3db"
  on-surface-variant: "#55524b"
  outline: "#b4b0a7"
  error: "#b3261e"
  band: "#ff963d"
  on-band: "#14120f"
  dark:
    primary: "#ffbd99"
    on-primary: "#191816"
    secondary: "#e8853f"
    on-secondary: "#191816"
    tertiary: "#a8a399"
    neutral: "#858179"
    surface: "#191816"
    on-surface: "#e9e7e2"
    surface-variant: "#312f2b"
    on-surface-variant: "#b3afa6"
    outline: "#45423d"
    error: "#f2a08f"
    band: "#84400c"
    on-band: "#f1efe8"
typography:
  display-lg:
    fontFamily: Bikeshed Zine Machine Display, Bikeshed Zine Machine Mono, Courier New, monospace
    fontSize: 49px
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.02em
  display-md:
    fontFamily: Bikeshed Zine Machine Mono, Courier New, monospace
    fontSize: 39px
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.02em
  display-sm:
    fontFamily: Bikeshed Zine Machine Mono, Courier New, monospace
    fontSize: 31px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Zine Machine Text, Georgia, serif
    fontSize: 25px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Bikeshed Zine Machine Mono, Courier New, monospace
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: 0em
  headline-sm:
    fontFamily: Bikeshed Zine Machine Mono, Courier New, monospace
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Zine Machine Mono, Courier New, monospace
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Zine Machine Mono, Courier New, monospace
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Zine Machine Mono, Courier New, monospace
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.02em
  body-lg:
    fontFamily: Bikeshed Zine Machine Text, Georgia, serif
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Zine Machine Text, Georgia, serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Zine Machine Text, Georgia, serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Zine Machine Mono, Courier New, monospace
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.04em
  label-md:
    fontFamily: Bikeshed Zine Machine Mono, Courier New, monospace
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.02em
  label-sm:
    fontFamily: Bikeshed Zine Machine Mono, Courier New, monospace
    fontSize: 12px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.08em
  code-md:
    fontFamily: Bikeshed Zine Machine Mono, Courier New, monospace
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
rounded:
  sm: 0px
  md: 2px
  lg: 4px
  full: 4px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 20px
  xl: 32px
motion:
  fast:
    duration: 0ms
    timingFunction: linear
  normal:
    duration: 0ms
    timingFunction: linear
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 12px
    height: 44px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 12px
    height: 44px
  link:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.body-md}"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.sm}"
    padding: 20px
  callout:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.sm}"
    padding: 12px
  table-header:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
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
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.sm}"
    padding: 4px
  status-done:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.tertiary}"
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

**Purpose.** For the readers of a music fanzine made at a kitchen table, and the friends who fold and staple it: they read an issue's pages, a gig list, a tape-swap sheet, a mail-order list and the invoice for a box of back issues, in a record shop queue or on the bus home. Each one is a fresh copy pulled off the stack: a loud orange cover, black toner, typed headings, a bit rough at the edges and easy to read all the same.

**Temperament.** Density 3, tempo 3, motion 0. A page crowded the way a fanzine spread is crowded, headlines that jump straight from the size of a poster to the size of a typewriter, and nothing that moves, because paper does not.

**Stance.** Bold: the orange copy paper carries whole sections (covers, title slides, a social post, and on screen the stack a document's sheets sit on), printed in black toner; inside a page the colour is toner on grey-white.

**Calling card.** Fluorescent orange copy paper printed in black toner, carried by the band (`--color-band` and `--gradient-brand`) with the copier's toner specks at its edge (`--pattern`): every cover, title slide and social post is the orange sheet, and on screen a document's own sheets sit on a paler stack of the same orange (`--gradient-surface`).

Zine Machine is what comes out of the copier at the back of a record shop when somebody has spent a Saturday with scissors, glue and a typewriter. Covers are run off on the cheapest bright paper the shop sells, fluorescent orange, and the pages inside on grey-white copier sheets. Headlines are cut from a poster in heavy capitals; headings, labels and figures are typed, and the reading is set in a sturdy slab that survives the copier. It is proudly a bit rough, and it never gives up legibility to be so: body text stays at 16 px, every pair passes AA, and the roughness lives in the orange paper, the specks and the fat rules, never in the words.

Three faces share the page, each with one job. Bikeshed Zine Machine Display, a renamed subset of Rubik Mono One, sets the one cut-out headline of a cover or a deck's title: very heavy, very wide, one fixed width for every letter, and capitals only, whatever case they are typed in. Bikeshed Zine Machine Mono, a renamed subset of Courier Prime in Regular and Bold, is the typewriter: smaller headings, labels, figures, statements and code. Bikeshed Zine Machine Text, a renamed subset of Bitter with its true italic, from regular to bold, sets what is read at length and a page's or a slide's main heading: a sturdy slab with a typewriter's square serifs, drawn to hold up on a cheap screen and so on a copier, and about a fifth narrower than the typewriter, so a list or a table keeps to the slide it is on. The display face takes only the letters of a line; any figure, space or punctuation in a cut-out headline falls through to the typewriter's bold, so a 0 is never mistaken for an O.

Use it for a fanzine's issues, a gig list, a tape swap's rules and sheets, a mail-order or back-issue list, the invoice for a box of back issues, or a scrappy one-page announcement. For a long report, a CV or anything that must look calm, a quieter design suits better.

What is real and what is a stand-in: nothing here is a person's own material. The sample logo, a torn scrap stapled at one corner, is a placeholder for the zine's own mark; Basement Tapes Quarterly, its issues and its figures are made up.

## Colors

The palette is what a photocopier prints and the paper it prints on: black toner, grey-white sheets for the pages, and fluorescent orange sheets for the covers.

- **Primary, toner black `#14120f`:** links (always underlined), the main action, a figure, the first series of a chart, the rules under a title. By night it turns to a pale orange, `#ffbd99`, the copy paper seen under a lamp.
- **On-primary, copier grey-white `#f1efe8`:** text on toner. By night the dark ink `#191816`.
- **Secondary, copy-paper orange `#ff963d`:** a sticker badge or a second action, always with black on it (8.6:1); never text on the page. By night `#e8853f`, its chroma lowered, with dark ink (6.6:1).
- **Tertiary, graphite `#5c5951`:** the second chart series, a done status. By night `#a8a399`.
- **Neutral `#8a867d`:** list markers, chart axes and icons.
- **Surface `#f1efe8` and on-surface `#1e1c19`:** a grey-white copier sheet, faintly warm, and toner that is nearly but not quite black; where the toner prints solid, in a link or a figure, it is the deeper primary. By night the page `#191816` and a light ink `#e9e7e2`, short of white.
- **Surface-variant `#e6e3db` and on-surface-variant `#55524b`:** a second, greyer sheet for code, table headers and asides; dates, captions and credits. By night `#312f2b` and `#b3afa6`.
- **Outline `#b4b0a7`:** the lighter rules between rows. A field, a button or a focus ring takes the toner black instead, which keeps far more than 3:1.
- **Error `#b3261e`:** errors, always with the word. By night `#f2a08f`.
- **Band `#ff963d` and on-band `#14120f`:** the orange copy paper and the toner printed on it (8.6:1). By night the sheet is seen under a lamp, a deep burnt orange `#84400c` with the grey-white ink (6.7:1): never a pale slab on a dark page, and never black, so a cover by night is still the orange sheet.

**Charts** are black and white first, because a fanzine is copied in black and white: toner black `#14120f`, graphite `#5c5951` and a chart orange `#c8590f` (3.7:1 on the paper), spread in lightness from 0.18 to 0.46 to 0.60 so a black-and-white copy keeps them apart, then black with a diagonal hatch for a fourth. Label each series directly. A quantity is a ramp from the outline grey to the toner. A chart of twelve bars in the primary is twelve bars of toner, which is how a copier prints one.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 14.8:1 | 14.4:1 |
| on-surface-variant on surface | 6.8:1 | 8.1:1 |
| primary on surface (links) | 16.3:1 | 11.0:1 |
| on-primary on primary | 16.3:1 | 11.0:1 |
| on-secondary on secondary | 8.6:1 | 6.6:1 |
| on-band on band | 8.6:1 | 6.7:1 |
| error on surface | 5.7:1 | 8.6:1 |

Over the orange cover, the toner keeps at least 7.7:1 against its darkest stop, `#f78b30`; by night the grey-white keeps at least 6.0:1 against the night cover's lightest stop, `#8d4610`.

## Typography

Scale ratio 1.25, from a body size of 16 px: 13, 16, 20, 25, 31, 39 and 49 px. A major third gives the jump a fanzine wants between the poster capitals of a cover and the typed page, with room for typed headings in between; the display face is so heavy and so wide that 49 px reads as a poster.

- **Display, 49 px, the display face at 700, tracked in by 0.02 em, leading 1.1:** the one cut-out headline: a cover's title, the design's own name, a deck's title. Capitals only. The face has one weight, declared as the bold a heading asks for, so it is never thickened. 49 px is the largest that keeps a seven-letter word on one line of a phone.
- **Display, 39 and 31 px, the typewriter's bold:** a slide's statement, its row of figures and the lone figure that matters, the amount due or a statistic. Typed, not cut out, so a figure and the word beside it ("1 day") are one face at one height.
- **Headline, 25 px in the slab's bold, then 20 and 16 px in the typewriter's bold:** a page's or a slide's heading in the slab, so a long one keeps to two lines and the slide keeps its room; the smaller headings under it typed. The one poster headline stays the focal point.
- **Title, 16, 16 and 13 px, the typewriter's bold:** a card's heading, a track or an item's name, the amount due on an invoice, a small group heading.
- **Body, 20, 16 and 14 px in the slab at 400:** 16 px at 1.55 is the reading size, untracked, kept to about 66 characters a line; 20 px at 1.5 for a lede and a slide's lines; 14 px for credits, captions and dense tables.
- **Label, 14, 13 and 12 px in the typewriter's bold, tracked 0.04, 0.02 and 0.08 em:** buttons, table headers, an invoice's field names and the small "No. 31" or "Side A" above a heading, where the structure needs one.
- **Code, 14 px:** the typewriter at 400, for anything a reader must copy exactly.

Figures in a table are the slab's lining, tabular figures, so a column of prices lines up; a lone figure, a statement or a row of statistics is typed, so it keeps the typewriter's even width. Courier Prime's 0 is a narrow oval beside its round O, and its 1 has a flag and a foot, so neither is ever misread. Use the slab's true italic for record and tape titles and its true bold for emphasis; the italic ships in every weight from regular to bold, so nothing is faked. In print, body is 10.5 pt and the smallest label 8 pt.

## Layout

A 12-column grid, 1120 px wide with 16 px gutters and margins of 20 px on a screen; prose keeps to about 66 characters a line, seven columns. Density is high on purpose: a spread may run a seven-column feature beside a five-column list of tapes, or stack three short items down one side, and sections differ in height the way pasted-up columns do. Spacing is tight: xs 4 px, sm 8 px, md 12 px, lg 20 px, xl 32 px. A section's title sits sm above what it heads; items in a list sit md apart; sections are xl apart.

A deck is 16:9, one idea a slide: an orange cover, then slides on grey-white, each a heading, a line and a typed figure or a table. Keep a table to four short columns, so no row wraps to two lines and takes room the slide does not have. A sheet for paper is US Letter with 0.6 in margins, set in one pair of size properties beside its `@page` rule; switching to A4 is that one pair. On a phone at 320 px the columns stack, margins fall to md, and display sizes step down one level.

## Elevation & Depth

There is no light here, only paste-up. A card is a whiter scrap (`--surface-raised`, `#f9f8f4`) pasted onto the grey-white page, and its one edge is a 1 px toner keyline, the outline a pasted scrap leaves on a copy, with at most a hairline of copier shadow one pixel down and to the right at half strength (`--shadow-2` and `--shadow-3`); `--shadow-1` is the keyline alone. By night nothing throws a shadow: a scrap is lifted by being lighter (`#262421` on `#191816`), with a faint keyline of the light ink. Print drops every shadow, and the scrap is the page.

Behind a document's sheets on a screen lies the stack the copies came from, a paler orange (`--gradient-surface`, `#ffc48f` to `#ffb877`), so an invoice or a deck on screen sits on the zine's own paper; by night the stack is the dark page. Print leaves it out.

## Shapes

Corners are cut with scissors: sm 0 for cards, callouts, code and badges, md 2 px for buttons, lg 4 px for a sheet or a slide, and full is 4 px too, so an avatar is a square cut-out: nothing here is round. Rules come off the copier fat: `--rule-weight` is 2 px, so a row's rule is 2 px of the outline grey and a heading's or a total's is 4 px of toner.

The **pattern** is toner speckle: black specks, a few clumps and four faint roller streaks, the marks a copier leaves on a bright sheet. On a 1200 px square tile everything sits in the outer quarter, from x 900 to the right edge, so on a cover, a title slide or a social post the specks gather at the right edge beside the words and never under them; specks keep off the tile's edges and the streaks run its full height, so it repeats with no seam. There is no **ornament**: a title takes nothing under it, so the orange cover and the specks stay the one thing a reader remembers.

## Motion & Micro-interaction

None. Both durations are 0 ms and `--motion-enter` and `--motion-ambient` are `none`: a copy is on the table when the page opens, as paper is. Print is still, and so is every screen.

## Voice & Content Strategy

Zine Machine writes like the editor of a small fanzine talking to people who already like the same records: plain, a little cheeky, generous with specifics, never selling. `VOICE.md` holds the detail:

- **Tone:** friendly and rough, exact about facts. Jokes live in names and asides, never in figures, dates or prices.
- **Headlines:** sentence case in the source; the cut-out one is set in capitals by the face. Short, with a number where there is one.
- **Numbers:** digits always, prices with the cents, dates in full: March 14, 2027.
- **Names:** columns, swaps and tapes get names with some fun in them; people and shops are named as they name themselves.
- **Actions:** say what happens: "Subscribe for four issues", "Send your swap list".

## Components

- **Buttons:** toner `button-primary` with grey-white label, and copy-paper orange `button-secondary` with black label, label-lg, md corners, 44 px high. One primary action a page.
- **Link:** toner in the body size, always underlined, with the underline 2 px below the text. By night the pale orange, underlined.
- **Card:** a whiter scrap with square corners and the 1 px toner keyline, `--shadow-2`; by night a lighter scrap with a faint keyline.
- **Callout:** the greyer sheet, square corners, for a note such as "Back issues 12 to 19 are gone".
- **Table:** `table-header` in label-md on the greyer sheet, 2 px outline rules between rows and a 4 px toner rule above a total, the slab's lining, tabular figures.
- **Divider:** a 2 px outline rule.
- **Caption:** body-sm in on-surface-variant, for credits and track lists.
- **Badge:** an orange sticker with black label-sm, square corners, for New or Sold out.
- **Status done:** label-md in graphite, beside Shipped or Paid, with the word.
- **Icon:** neutral, drawn with a thick line, at text size.
- **Error text:** error colour, saying what failed and what to do.
- **Code:** the typewriter on the greyer sheet, square corners.
- **Focus:** a 2 px toner outline, 2 px clear of the element; the pale orange by night.

## Do's and Don'ts

- Do print every cover, title slide and social post on the orange sheet, in toner, and keep inside pages toner on grey-white.
- Do keep body text in the slab at 16 px or more, and the cut-out capitals to one headline: a cover's title or a deck's title.
- Do type the small things: labels, field names, figures, a statement, code.
- Do keep orange inside a page to a sticker or a second action, with black on it.
- Do check every page printed in black and white; a fanzine is copied that way.
- Don't set a paragraph, a slide heading or a figure in the display face: its 0 is an O, and two poster headlines fight.
- Don't put the speckle under words, or a second pattern anywhere.
- Don't add a soft shadow, a glow, an offset shadow or a gradient between colours; the only edge is the toner keyline.
- Don't joke about a price, a date or a total.
- Don't animate anything.

## Decisions

- The ground is a grey-white copier sheet (`#f1efe8`) and the ink a toner that is nearly black (`#1e1c19`), because the Purpose is a fresh copy off the stack: cheap paper, toner, nothing glossy (D-13).
- The calling card is the orange copy paper printed in toner, carried by the band, `--gradient-brand` and `--gradient-accent`, because a fanzine's cover is run off on the brightest cheap paper in the shop, and it is the first thing a reader sees in a queue or on the bus; the band is `#ff963d`, a fluorescent orange, with the toner on it at 8.6:1 (D-05).
- By night the cover is a deep burnt orange, `#84400c`, with grey-white ink, because a fluorescent sheet glares on a dark screen and a black cover would stop being the orange sheet; it is deep, never pale (D-17).
- `--gradient-brand` is the orange sheet a shade brighter towards its centre (`#ffa24f`) and a shade deeper at its edges (`#f78b30`), because the copier's lamp falls hardest at the centre of the sheet; it stays one orange end to end, so it reads as paper rather than a glow behind the title, and by night the same fall runs through the burnt orange (D-16).
- `--gradient-surface` is a paler stack of the same orange behind a document's sheets on screen, so an invoice or a deck carries the card even where no cover is drawn; by night it is the dark page, and print leaves it out (D-18).
- The night primary is a pale orange, `#ffbd99`, the copy paper under a lamp, so links and figures by night still come from the zine's paper rather than a plain white (D-17).
- The type pair is Rubik Mono One for the cut-out capitals and Bitter for the reading, with Courier Prime as the typewriter for headings, labels, figures and code, because a fanzine is assembled from words cut out of posters and words bashed out on a typewriter; one face to each job (D-08, D-20).
- The reading is set in Bitter, a proportional slab, not the typewriter: a fixed pitch is about a fifth wider, so in a dense deck its lists and tables would run into a slide's foot, while a slab with square serifs keeps the typed texture and a slide's room. Its lining figures are the default and its tabular ones are kept for tables, so a column of prices lines up (D-23, D-28).
- The display face sets letters only, through `unicode-range` in `fonts.css`, and only the one cut-out headline (display-lg), because Rubik Mono One draws 0 and O as one shape and a figure falling through to the typewriter inside a poster line sits at another height; every figure, statement and heading is the typewriter's bold, so "1 day" is one face at one height (D-28, D-32).
- The display face is declared at 700, its one weight, so a heading asks for bold and is never thickened by the browser (D-29).
- Headlines step down the 1.25 ratio from 25 px. The largest, a page's or a slide's heading, is the slab's bold, so a long heading keeps to two lines; the smaller ones are typed. The one cut-out headline stays the focal point (D-24, D-32).
- label-md is tracked only 0.02 em: a typewriter's letters are already set wide apart, and an invoice's field names tracked any further would not fit their column on one line (D-25).
- Primary is the toner itself where it prints solid (`#14120f`), with links always underlined, because a photocopier prints one colour, and a chart of many bars in it is simply toner; the orange belongs to the paper, as the band and the secondary (D-14).
- `--pattern` is toner speckle with everything in the tile's outer quarter, because a copier marks the edges of a sheet hardest and words must never sit on it; a 1200 px tile with specks off its edges and full-height streaks repeats unseen (D-51).
- `--ornament` is `none`: an ornament is drawn in a box under a title and can never hold the title down as tape would, and one more strip under a heading would compete with the orange sheet, the one thing this design asks a reader to remember (D-05).
- `--surface-raised` is a whiter scrap (`#f9f8f4`) pasted on the grey-white page, and by night a lighter dark scrap (`#262421`), so a card is lifted by tone.
- `--shadow-1` to `--shadow-3` are a 1 px toner keyline, two of them with a hairline of copier shadow one pixel down and right at half strength; by night a faint keyline of the light ink, because a pasted scrap is outlined on a copy, not lit, and a card has one edge (D-35, D-41).
- `--glow` is `none`: nothing on a photocopy glows, and the one colour is the paper itself.
- `--rule-weight` is 2 px and `--rule-style` solid, because ruled lines thicken on a copier and a 4 px toner rule above a total reads from across a merch table.
- `--display-case` is `none`: the display face draws capitals whatever is typed, and leaving case alone keeps German and Turkish text, and any script the face does not cover, as written (D-65).
- `--backdrop` is `none`: there is no glass in a photocopy.
- `--logo` and `--logo-on-primary` give the stapled scrap in toner, on the grey-white page and on the orange cover alike, and `--logo-dark` gives it in the light ink for the dark page and the night cover; the staple's crown is cut out of the scrap, so each is one colour on any ground (D-45).
- `--motion-enter` and `--motion-ambient` are `none`, and both durations 0 ms, because the Temperament's motion is 0 and paper does not move.
- The scale ratio is 1.25 from 16 px, because tempo 3 wants the jump from poster to typewriter, and the display face's weight and width make 49 px look larger than it is.
- Waives D-27: headings, labels, figures and statements are monospaced on purpose, and so are the cut-out capitals. The typewriter is the voice of a fanzine, deliberate and not technical, and the poster face is wide and fixed-pitch; together with the slab they are the material the Purpose names.
- Waives D-28: a lone figure is typed, and cannot be proportional in a typewriter face, so a 1 keeps its typed width beside the others. The figures that would be misread are guarded instead: no figure is ever set in the display face, and Courier Prime's 0 is a narrow oval beside its round O.
- Rejected: a slick indie-magazine look, white paper, a geometric sans and one bright colour block. Tidy, but it is every small brand's newsletter, and it throws away the copier, the scissors and the typewriter this design is about.
- Rejected: an all-black cover with white type everywhere. Striking for a second, but it costs a copier its toner, it is what every other dark cover looks like, and its body text glares.
