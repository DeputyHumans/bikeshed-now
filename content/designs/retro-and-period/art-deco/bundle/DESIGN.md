---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Art Deco
description: A dance hall's own papers in its evening colours. Lacquer-black covers crowned in the top corner by gold setbacks, tall thin geometric letters for titles, a sturdy slab for everything read, and ivory card printed in black and old gold. For dance cards, ball tickets, a gala hire agreement and its invoice.
colors:
  primary: "#7b5600"
  on-primary: "#fbf6ea"
  secondary: "#2e2418"
  on-secondary: "#fbf6ea"
  tertiary: "#174a3d"
  neutral: "#8a7d66"
  surface: "#f3ebd6"
  on-surface: "#1c160e"
  surface-variant: "#e9dfc6"
  on-surface-variant: "#5a4e3a"
  outline: "#cfc0a0"
  error: "#9b2b1d"
  band: "#190f03"
  on-band: "#f2e6c7"
  dark:
    primary: "#e6b41a"
    on-primary: "#140f09"
    secondary: "#e5d8bb"
    on-secondary: "#140f09"
    tertiary: "#6aa893"
    neutral: "#85796a"
    surface: "#140f09"
    on-surface: "#f1e8d4"
    surface-variant: "#241c11"
    on-surface-variant: "#c2b497"
    outline: "#3d3323"
    error: "#f2a08f"
    band: "#20160a"
    on-band: "#f2e6c7"
typography:
  display-lg:
    fontFamily: Bikeshed Art Deco Display, Arial, sans-serif
    fontSize: 59px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.01em
  display-md:
    fontFamily: Bikeshed Art Deco Text, Georgia, serif
    fontSize: 44px
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.01em
  display-sm:
    fontFamily: Bikeshed Art Deco Text, Georgia, serif
    fontSize: 38.5px
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Bikeshed Art Deco Text, Georgia, serif
    fontSize: 25.5px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: 0em
  headline-sm:
    fontFamily: Bikeshed Art Deco Text, Georgia, serif
    fontSize: 22px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  headline-lg:
    fontFamily: Bikeshed Art Deco Display, Arial, sans-serif
    fontSize: 33.5px
    fontWeight: 400
    lineHeight: 1.15
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Art Deco Text, Georgia, serif
    fontSize: 19.2px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Art Deco Text, Georgia, serif
    fontSize: 16.7px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Art Deco Text, Georgia, serif
    fontSize: 14.5px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.02em
  body-lg:
    fontFamily: Bikeshed Art Deco Text, Georgia, serif
    fontSize: 19.2px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Art Deco Text, Georgia, serif
    fontSize: 16.7px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Art Deco Text, Georgia, serif
    fontSize: 14.5px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Art Deco Text, Georgia, serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.04em
  label-md:
    fontFamily: Bikeshed Art Deco Text, Georgia, serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0.05em
  label-sm:
    fontFamily: Bikeshed Art Deco Text, Georgia, serif
    fontSize: 12px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.05em
  code-md:
    fontFamily: ui-monospace, monospace
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
rounded:
  sm: 1px
  md: 2px
  lg: 3px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 28px
  xl: 36px
motion:
  fast:
    duration: 150ms
    timingFunction: ease-out
  normal:
    duration: 420ms
    timingFunction: cubic-bezier(0.2, 0.7, 0.2, 1)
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
    rounded: "{rounded.lg}"
    padding: 32px
  callout:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 16px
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
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.primary}"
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

**Purpose.** For the people a ballroom prints for: the dancers who carry its season's dance cards and ball tickets, and the hosts who sign a gala hire agreement and settle its invoice. A ballroom is a black-tie room and its papers dress for it, black lacquer covers and gold on ivory card, so in the first second the reader should feel they are holding something from the hall itself, made for an evening out.

**Temperament.** Density 1, tempo 2, motion 1. Little on a page and wide margins round it, as on a dance card; a tall line of thin letters over sturdy text; and one sheet that rises into place.

**Stance.** Immersed: the hall's lacquer black is the ground of every cover, title slide and post, and by night of the whole page, the desk under every sheet included. By day the sheets are ivory card printed in black and old gold, as a dance card is, on a desk of deeper ivory, so a printed page is never a slab of toner.

**Calling card.** The stepped crown over the ballroom's doors, its setbacks drawn as nested gold outlines round a block of gold: in the top right of every cover, title slide, post and the page's first screen, carried by `--pattern`; as a cornice of three gold lines stepping from heavy to fine along the top of the desk under every invoice, letter and slide, carried by `--gradient-surface`. The display face's tall, thin geometric letters on the title of every cover, document and slide support it, and the mark, the hall's lacquered doors (`--logo`), stands beside the crown on every cover as a second object from the same hall.

Art Deco is the paperwork of a dance hall built in the years of the setback skyscraper: the season's dance cards, a ticket for the winter ball, the agreement a host signs to hire the floor for a gala, and the invoice that follows. It takes its look from the hall: lacquered black doors, a gilt crown of setbacks over them, ivory card for anything handed across the cloakroom counter.

Two faces share the work. Bikeshed Art Deco Display, a renamed subset of Poiret One, sets the large titles in tall, thin, geometric letters, the lettering over a hall's door. Bikeshed Art Deco Text, a renamed subset of Arvo, a geometric slab of the same years, sets everything read, every figure that stands alone and every heading below the title, with a true italic and a bold. Inside a title, the figures are a third, hidden face of Poiret One's weight (Typography says why).

Use it for a season's card of dances, a dance card, a ticket, a gala hire agreement, an invoice or receipt for a private evening, a class timetable or a letter to members. For a restaurant's menus or a dinner's invitations, Velvet Rope suits better.

What is real and what is a stand-in: nothing here is a business's own material. The mark, the hall's double doors with no letters, is a placeholder for the hall's own; The Gilded Ferry Ballroom, its dances and its prices are made up.

## Colors

Two inks and a card, as the hall's printer would run them: lacquer black, old gold, ivory.

- **Primary, old gold `#7b5600`:** gold as a printer mixes it to read on ivory, at 5.6:1. Links, figures, the first series of a chart, the bullets of a list. Never a block of colour on paper.
- **On-primary, ivory `#fbf6ea`:** type on an old-gold button on screen.
- **Secondary, lacquer `#2e2418`:** the black of the doors as an ink: a secondary button, and the second series of a chart.
- **Tertiary, jade `#174a3d`:** the green of a lacquered screen, kept for one mark of distinction, such as a confirmed booking, and the third series of a chart.
- **Neutral `#8a7d66`:** list markers and the dots between a date and a time.
- **Surface `#f3ebd6` and on-surface `#1c160e`:** ivory card, a shade warmer and deeper than office paper, and a warm near-black ink.
- **Surface-variant `#e9dfc6` and on-surface-variant `#5a4e3a`:** a panel a step deeper, for an aside or a table's head; dates, places, captions and footers.
- **Outline `#cfc0a0`:** the fine rules between rows and sections.
- **Error `#9b2b1d`:** an error on screen.
- **Band, lacquer black `#190f03`, and on-band, champagne `#f2e6c7`:** the ground of covers, title slides and posts, drawn as lacquer with a warm sheen from `#2e200b` at one shoulder into `#110a02`.

In the dark scheme the page itself becomes the hall at night, `#140f09`, the ink champagne `#f1e8d4`, and the gold turns to leaf gold `#e6b41a`, bright enough to read as a link and as a figure. A sheet or a card is lifted a step to `#211a10` instead of casting a shadow, and panels go a step further to `#241c11`. The band lifts a little to `#20160a`, warmer than the page, so a cover still reads as a lacquered panel set into it, with the gold crown in its corner. Printing always uses the light scheme.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 15.1:1 | 15.6:1 |
| on-surface-variant on surface | 6.8:1 | 9.3:1 |
| primary on surface (links) | 5.6:1 | 9.9:1 |
| primary on surface-variant | 5.0:1 | 8.7:1 |
| on-primary on primary | 6.1:1 | 9.9:1 |
| on-secondary on secondary | 14.1:1 | 13.5:1 |
| error on surface | 6.4:1 | 9.3:1 |
| on-band on band | 15.2:1 | 14.3:1 |

**Charts** take, in order: old gold `#7b5600`, lacquer `#2e2418`, jade `#174a3d`, then the warm grey `#5a4e3a`, each at 5.5:1 or more on ivory. Gold, jade and lacquer step down in lightness (OKLCH 0.48, 0.37 and 0.27) as well as differing in hue, so they part as bars side by side and in a black-and-white print; label each series directly. By night they turn round: leaf gold `#e6b41a`, ivory `#e5d8bb` and pale jade `#6aa893`. Quantities use a ramp of the gold from `#e9dfc6` to `#7b5600`.

## Typography

Scale ratio 1.15, from 16.7 px body text: 14.5, 16.7, 19.2, 22, 25.5, 33.5, 38.5, 44 and 59 px; the figures and the cover title skip steps, so a figure stands clear of a heading and the title clear of everything. In print the sizes are set in points: 16.7 px body is 11 pt and 14.5 px is 9.5 pt.

- **Display large, 59 px, the display face at 400:** the title on a cover or a title slide, the name of the evening. Once per document, in sentence case. Tracked in by −0.01 em, which in Poiret One's wide letters still leaves air between them.
- **Display medium and small, 44 and 38.5 px, the text face at 700:** figures and closing statements: an amount due, the number of dances in a season, the night's last line. A figure wins by its weight and its gold, not its size.
- **Headline large, 33.5 px, the display face at 400:** a document's title, an invoice's title and the title of every slide, so the hall's lettering runs through a deck and a document and not only across its cover. Its figures, like the cover's, are the display family's own light figures, in Poiret One's weight.
- **Headline medium and small, 25.5 and 22 px, the text face at 700:** section headings inside a document, where a heading has to hold at a reading size and Poiret One's single light weight would not.
- **Title, 19.2, 16.7 and 14.5 px, the text face at 700:** a dance's name on a card, a room's name, a small group heading.
- **Body, 19.2, 16.7 and 14.5 px at 400:** 16.7 px at 1.6 is the reading size, kept under 70 characters a line, a touch larger than most pages because the hall's papers are read in a dim room; 14.5 px for footnotes, terms and the dance card's small print; 19.2 px for a letter's opening paragraph.
- **Label, 14, 13 and 12 px at 700, tracked 0.04 to 0.05 em:** column heads, "Bill to", a ticket's row and seat.

Poiret One draws its zero as the letter O and its one as an upright stroke, so the display family carries no figures of Poiret One's: its digits, hyphen, dollar sign and per cent sign come from Bikeshed Art Deco Figures, a renamed subset of Outfit at its lightest weight, enlarged so its figures stand exactly as tall as Poiret One's capitals, through a second rule for the same family in `fonts.css`. Outfit's stroke is Poiret One's hairline, its zero an oval narrower than the O, and its one carries a flag, so "Invoice INV-2026-013", "$4.2M" or a section's "01" read as one line in one weight, and the comma and full stop stay Poiret One's own. Figures is never a role's face: display-md and display-sm, the deck's figures and every amount in a table, are Arvo at 700. Arvo's figures are lining and proportional, so a lone figure such as $4,860.00 sits evenly and a 1 leaves no gap; it has no tabular figures, so columns of amounts align on their right edge and decimal point. Every headline role is tracked at 0, the figure roles at the least the display range allows, and the bold faces are built with a word space of 0.25 em, wider than Arvo Bold's own, so a comma never crowds the word after it ("Saturday, January 9"). Use the true italic for the title of a piece of music or a dance, and the bold for a heading or a figure, never a shrunken capital for small capitals.

## Layout

Each page meant for paper is a fixed US Letter sheet whose padding is its margin, 0.7 in or more on every side, so the page looks the same whatever the print dialog's margin setting; switching to A4 is one pair of properties in the document, as its `AGENTS.md` says. The grid is one text column of 60 to 70 characters with an optional side column a third as wide for times and seats, set with a lg gutter, the same on every sheet. A dance card lists its dances one to a line, time at the start; a ticket keeps its date, doors and dress together; an agreement numbers its clauses. A multi-sheet document carries its name and "1 / 3" in every sheet's footer.

Spacing: xs 4 px between a dance and its time, sm 8 px between lines of an entry, md 16 px between paragraphs, lg 28 px before a heading and round a sheet on the desk, xl 36 px between a cover's crown and its title and between an invoice's terms and its totals. On screen, below the sheet's width, sheets become full-width pages; at 320 px a side column folds under the main one.

## Elevation & Depth

On paper, none: the ivory card is the page. On screen by day a sheet lies on a desk of deeper ivory and casts a soft shade in the lacquer's brown, from one light above (`--shadow-1` the faintest, `--shadow-2` a card's only edge, `--shadow-3` the one thing that floats). By night no shade is cast on lacquer: a sheet or a slide is lifted by lightness to `#211a10`, and a card keeps one faint champagne edge. Print drops them all.

## Shapes

Corners are crisp, because lacquer and gilt are cut, not moulded: sm 1 px, md 2 px, lg 3 px, and full only for a small round marker. Rules are fine, 1 px (`--rule-weight`), doubled by the templates under a header and over a total.

The one large shape is the **crown of setbacks** (`--pattern`): five steps rising to a level summit, drawn as three nested gold outlines round a block of solid gold, about 340 px across and 100 px high in the top right of every cover, and fading out toward its foot so no line runs down to the card or the words below it. The same steps become the **cornice** (`--gradient-surface`): three gold lines, 5, 2.5 and 1 px, stepping down from heavy to fine along the top of the desk. There is no ornament under a title: the crown already stands over every cover.

## Motion & Micro-interaction

One movement: a sheet or a slide rises 10 px into place over 420 ms, easing out, once, as a card is set down on a counter (`--motion-enter`). Nothing loops, nothing moves for long, and under reduced motion and in print everything stands still.

## Voice & Content Strategy

Art Deco writes as a ballroom's front of house writes to its dancers and hosts: gracious, exact and a little ceremonial, never gushing. `VOICE.md` holds the detail:

- **Tone:** courteous and specific. The date, the doors, the dress and the price, in that order.
- **Names:** the dances by their names (foxtrot, quickstep, slow waltz), the rooms by theirs (the ballroom, the mirror room, the cloakroom).
- **Capitalisation:** sentence case in titles, headings and running text; never a title typed in capitals.
- **Dates and times:** Saturday, January 9; doors at 7:30 pm, dancing from 8:00 pm until midnight.
- **Money:** $4,860.00, always to the cent on an invoice or an agreement.
- **Spelling:** British in the design's own prose; a hall's own papers in its readers' spelling.

## Components

- **Buttons:** on screen only, old-gold `button-primary` and lacquer `button-secondary` in label-lg, md corners, 44 px tall.
- **Link:** old gold in the body size, underlined. In print, write the address out in full.
- **Card:** ivory with lg corners and one edge, the soft shade by day and a faint champagne line by night, for a booking or a seat on screen.
- **Callout:** the deeper ivory with md corners, for an aside such as "Doors close at 11:30 pm".
- **Table:** `table-header` in label-md on the deeper ivory, fine `divider` rules, amounts to two decimals and right-aligned. Use one for a dance card, hire rates or a schedule.
- **Divider:** the outline at 1 px between sections.
- **Caption:** body-sm in on-surface-variant, for times, seats and notes.
- **Badge:** label-sm in old gold on the deeper ivory with sm corners, for a state such as Sold out, with the word always written.
- **Status done:** label-md in jade, for a confirmed booking.
- **Icon:** neutral, small, beside a date or an address at most.
- **Error text:** error, on screen only.
- **Code:** monospace on the deeper ivory, sm corners.

## Do's and Don'ts

- Do let the display face set only the titles (a cover's, a document's, a slide's), and let Arvo set everything a reader has to read.
- Do write every amount to the cent and every time with am or pm.
- Do keep gold to links, figures, a chart's first series and the crown; the page itself stays ivory and black.
- Do check a dance card and an invoice on US Letter and on A4 before sending them.
- Do keep the crown's corner free: a cover's logo sits at the left, its words below the crown.
- Don't put a pattern, a sheen or a gold block under running text or a figure.
- Don't set a figure, a price or a date in Poiret One's own digits, or in a heavier face inside a title; the display family's own light figures set them.
- Don't frame every card in gold or fan rays from a corner; the crown is the one device.
- Don't add a second accent colour; jade marks one thing on a page at most.
- Don't make a cover pale at night; the band stays lacquer.

## Decisions

- The display face is Poiret One, renamed Bikeshed Art Deco Display, at display-lg and headline-lg, the cover's title and the title of every document and slide, because the Purpose is a hall's own papers, and thin geometric letters are the lettering over its doors; its one light weight cannot carry a heading at 22 px or a figure at any size, so it sets titles of 33.5 px and over, where it is legible and where it is the design's voice (D-20).
- The display family takes its figures, hyphen, dollar sign and per cent sign from Bikeshed Art Deco Figures, a renamed subset of Outfit instanced at weight 100 and enlarged within its em (units per em 901 instead of 1000) so its figures stand as tall as Poiret One's capitals, its hyphen narrowed to space an id as Poiret One's own would, through a second `@font-face` rule with a `unicode-range`; the Poiret One subset leaves them out. Poiret One's zero is the letter O and its one nearly an I, and Arvo's figures beside its hairline letters made a title change weight in mid-word; Outfit at its lightest has Poiret One's stroke, a zero narrower than its O and a flagged one, so a section number, an invoice's id, a year or "$4.2M" in a title stay in one weight and never read as letters (D-28). It is a third face, kept to thirteen characters and 2.2 KB, and it sets no role of its own, so the type stays two voices (D-20).
- The text face is Arvo, renamed Bikeshed Art Deco Text, a geometric slab of the same years as the hall, with a true italic, a bold and a bold italic, because a dance card's small print and a ticket's seat number have to hold at 12 px in a dim room, and a slab holds there where a thin face breaks up (D-20, D-21).
- `headline-md` and `headline-sm` are listed before `headline-lg` in the tokens on purpose: a page's own smaller headings take the family of the first headline role, and Poiret One has no bold, so listing Arvo first keeps every h2 to h6 a real bold rather than a faked one (D-29).
- Section headings, figures and closing statements are the text face at 700 (display-md, display-sm, headline-md and headline-sm), because the Temperament wants one tall, thin line and sturdy type beneath it, and a figure has to win by weight: in Poiret One's light strokes it would lose to its own label.
- Waives D-28: Arvo draws no tabular figures and has no feature to switch to them, so a column of amounts aligns on its right edge and decimal point, every amount written to the cent, rather than digit by digit; the Purpose's documents carry short columns (a dance card's times, a hire invoice's handful of lines), where that alignment holds, and Arvo's open slab figures are what keep a seat number or a price readable across a dim room.
- The ground is ivory card `#f3ebd6`, deeper and warmer than office paper, because dance cards and tickets are printed on card stock; the Stance is immersed, so the ground may leave the paper range (D-13), and it still prints as a light page with ink on it (D-18).
- The accent is old gold `#7b5600` by day, as a printer mixes gold to read on ivory, and leaf gold `#e6b41a` by night, because gold on black is the hall's evening dress and the one accent the Purpose asks for; it marks links, figures, a chart's first series and the crown, and nothing else (D-14).
- `band` is lacquer black `#190f03`, a near-black cover, because the Purpose is a black-tie room's papers and its doors are lacquered black; it is warm (hue 74, chroma 0.03) so it reads as lacquer and not as a screen's neutral black. `--gradient-brand` draws it with a sheen from `#2e200b` at one shoulder into `#110a02`, one hue's own range, as light falls across lacquer (D-15).
- `dark.band` is `#20160a`, a step lighter and warmer than the night page, because a cover has to stay a lacquered panel set into a black page rather than melt into it, and must never turn pale (D-17).
- `--gradient-accent`, a post's ground, is the same lacquer with its sheen from the other shoulder, because a post shared alone should read as the cover it came from.
- The calling card is the crown of setbacks, because the stepped crown over a ballroom's doors is the hall's own architecture, and setbacks are what the years of its building drew on every façade. `--pattern` (`graphics/setbacks.svg`) draws it in the top right of a 1600 by 1000 tile, x 1250 to 1590 and y 8 to 108, three nested gold outlines round a block of gold, fading out over its lower half, so it stands beside the logo and above the title on every cover, title slide and post, keeps clear of every word, and ends before the first screen's figure card.
- `--gradient-surface`, the desk under every sheet and slide, is the deeper ivory `#e9dfc6` with the cornice along its top: three gilt lines `#a8822f` of 5, 2.5 and 1 px, stepping from heavy to fine within the top 22 px, the setbacks seen in section, because an invoice, a letter or a deck carries no cover, and the desk is where the card reaches them. It is light by day because some pages set their words straight on the desk, and dark ink on lacquer would be unreadable (D-67); the cornice keeps above any word.
- By night `--gradient-surface` is the page's own lacquer with the cornice in a dimmer gold `#a98739`, `--surface-raised` is `#211a10`, `--shadow-1` is none and `--shadow-2` and `--shadow-3` are a faint champagne edge, because lacquer at night shows no shade and a sheet should be lifted by lightness (D-17, D-41).
- By day `--shadow-1` to `--shadow-3` are soft shades in the lacquer's brown from one light above, so a sheet or a card sits as card on a counter, and print drops them all (D-41).
- `--display-case` is none, because Poiret One's lower case is as much the lettering of the period as its capitals, and a cover's title is often a sentence: in capitals it would read slower and shout, which the Temperament's one tall, quiet line does not want.
- `--ornament` is none, because the crown already stands over every cover and the cornice runs along every desk; a third device under each title would compete with them and turn the card into another underline.
- The sample logo is the hall's lacquered double doors: two tall leaves split down the middle, the hall's light showing gold through their tall glass, and a small three-step gold head over them, with nothing written inside, because the doors are where every dance card and ticket is shown, and a mark drawn from them is a second object from the hall rather than the crown again, so a cover never shows one motif twice (D-45). Black leaves and gold glass on ivory; gold leaves with lacquer glass on a cover or by night. The glass and the stepped head keep it from reading as a plain door or a cupboard at 24 px.
- The secondary is the lacquer `#2e2418` and the tertiary jade `#174a3d`, because black, gold and jade are the hall's own lacquerwork, and with the gold they step in lightness as well as hue, so three series stay apart side by side and in grey (D-19).
- `--motion-enter` is one rise of 10 px over 420 ms, easing out, because the Temperament's motion is 1: a sheet arrives once, as a card is set down, and then stands still (D-42, D-43).
- The scale ratio is 1.15 from 16.7 px, with the figures and the cover title set steps further out (44 and 59 px), because tempo 2 wants a clear step from the tall title to the sturdy text while the headings stay close to the text they lead, and density 1 leaves room round all of it. Body is 16.7 px because Arvo is wide: at that size an invoice sets its two parties side by side rather than three narrow columns, and with the 1.15 step and a 36 px gutter every address and every line of the totals keeps to one line; a printed card reads at 11 pt.
- Rejected: an ivory page in a geometric sans with a thin gold frame round every sheet and card, the hotel letterhead's deco, because on light paper the gold fades to beige, the Purpose's black tie is lost, and a frame round everything says a luxury shop more than a dance.
- Rejected: jade lacquer covers with chrome speed lines and a condensed sans, the streamlined style of the same years, because it reads as a diner or a railway timetable, not as a ballroom's evening.
