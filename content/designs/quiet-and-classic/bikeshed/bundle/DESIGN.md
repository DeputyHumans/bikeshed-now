---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Bikeshed
description: Bikeshed's own look, ink on white with one violet accent. For guides, proposals, plans and decks that should read as Bikeshed's.
colors:
  primary: "#4b3dd1"
  on-primary: "#ffffff"
  secondary: "#b5257b"
  on-secondary: "#ffffff"
  tertiary: "#18653f"
  neutral: "#55526b"
  surface: "#ffffff"
  on-surface: "#1a1a26"
  surface-variant: "#f4f3f8"
  on-surface-variant: "#55526b"
  outline: "rgba(26, 26, 38, 0.14)"
  error: "#b02318"
  focus: "#00769b"
  warning: "#8a5200"
  band: "#1a1a26"
  on-band: "#ffffff"
  dark:
    primary: "#a79ffb"
    on-primary: "#1a1a26"
    secondary: "#ef7ab9"
    on-secondary: "#1a1a26"
    tertiary: "#6fcf97"
    neutral: "#a8a4c0"
    surface: "#1a1a26"
    on-surface: "#f4f3f8"
    surface-variant: "#25223f"
    on-surface-variant: "#a8a4c0"
    outline: "rgba(244, 243, 248, 0.14)"
    error: "#ff8a7e"
    focus: "#4fc3e8"
    warning: "#f0b429"
    band: "#25223f"
    on-band: "#f4f3f8"
typography:
  display-lg:
    fontFamily: Bikeshed Sans, sans-serif
    fontSize: 51px
    fontWeight: 650
    lineHeight: 1.1
    letterSpacing: -0.03em
  display-md:
    fontFamily: Bikeshed Sans, sans-serif
    fontSize: 42px
    fontWeight: 650
    lineHeight: 1.12
    letterSpacing: -0.026em
  display-sm:
    fontFamily: Bikeshed Sans, sans-serif
    fontSize: 35px
    fontWeight: 650
    lineHeight: 1.15
    letterSpacing: -0.022em
  headline-lg:
    fontFamily: Bikeshed Sans, sans-serif
    fontSize: 35px
    fontWeight: 650
    lineHeight: 1.2
    letterSpacing: -0.021em
  headline-md:
    fontFamily: Bikeshed Sans, sans-serif
    fontSize: 24.5px
    fontWeight: 650
    lineHeight: 1.25
    letterSpacing: -0.012em
  headline-sm:
    fontFamily: Bikeshed Sans, sans-serif
    fontSize: 20.5px
    fontWeight: 650
    lineHeight: 1.3
    letterSpacing: -0.01em
  title-lg:
    fontFamily: Bikeshed Sans, sans-serif
    fontSize: 20.5px
    fontWeight: 650
    lineHeight: 1.3
    letterSpacing: -0.005em
  title-md:
    fontFamily: Bikeshed Sans, sans-serif
    fontSize: 17px
    fontWeight: 650
    lineHeight: 1.35
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Sans, sans-serif
    fontSize: 14px
    fontWeight: 650
    lineHeight: 1.4
    letterSpacing: 0em
  body-lg:
    fontFamily: Bikeshed Sans, sans-serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Sans, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.65
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Sans, sans-serif
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Sans, sans-serif
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0.04em
  label-md:
    fontFamily: Bikeshed Sans, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0.04em
  label-sm:
    fontFamily: Bikeshed Sans, sans-serif
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.05em
  code-md:
    fontFamily: ui-monospace, monospace
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
rounded:
  sm: 4px
  md: 8px
  lg: 12px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
motion:
  fast:
    duration: 120ms
    timingFunction: cubic-bezier(0, 0, 0.2, 1)
  normal:
    duration: 200ms
    timingFunction: cubic-bezier(0.4, 0, 0.2, 1)
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 12px
    height: 40px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 12px
    height: 40px
  link:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.body-md}"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.lg}"
    padding: 24px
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
  caption:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.body-sm}"
  badge:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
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
  focus-ring:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.focus}"
    typography: "{typography.label-md}"
    rounded: "{rounded.sm}"
    padding: 4px
  focus-ring-dark:
    backgroundColor: "{colors.dark.surface}"
    textColor: "{colors.dark.focus}"
    typography: "{typography.label-md}"
    rounded: "{rounded.sm}"
    padding: 4px
  warning-text:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.warning}"
    typography: "{typography.body-md}"
  warning-text-dark:
    backgroundColor: "{colors.dark.surface}"
    textColor: "{colors.dark.warning}"
    typography: "{typography.body-md}"
---

## Overview

**Purpose.** For teams who work in Bikeshed and the people they send documents to: guides, proposals, plans, launch notes and decks that should read as Bikeshed's own. Calm ink on white, and one stroke of the paint: it looks like the app itself.

**Temperament.** Density 2, tempo 1, motion 1. A working page that holds a fair amount without crowding, an even and unhurried rhythm with small steps of size, and one short fade as a section arrives.

**Stance.** Quiet: colour lives in links, in one violet stroke under the title and in the rare magenta highlight. Grounds stay white and ink, never violet.

**Calling card.** One stroke of the paint: a short violet bar under a document's title, and the same violet along the foot of a cover or a brand band. `--ornament` draws the bar under a title and in the middle of a section break, and `--gradient-brand` draws it along a band's foot and under a Markdown document's title, so every document and every cover shows it.

Bikeshed's own design is the look of the app and its pages, set for documents. A document that names no design already looks much like it; choosing this design makes the look exact, with Bikeshed Sans and its italic shipped and the mark on every letterhead.

The name comes from the argument about what colour to paint the shed. So the paint is a single, arguable violet, and everything else stays out of its way: the page is white, the words are an ink tinted towards the paint, and the one passage that matters is picked out in magenta, as the middle line of the mark is. Nothing here is decorative. A colour, a rule or a weight is there because it says something.

What is real and what is a stand-in: the colours, the face, the mark and the voice are the product's own and are kept exactly; the sample words on the design's page (a storage migration plan and its budget) are placeholders for a team's own.

## Colors

Every colour is named by its role, and every value is the app's own (`app/src/brand/tokens.ts`). A copy that changes them is a different design and takes a different name.

- **Primary, the paint, violet `#4b3dd1`:** links, the primary button, the stroke under a title, and the one emphasis a page is allowed. Never the ground of a whole section.
- **On-primary, white:** text and icons on primary.
- **Secondary, magenta `#b5257b`:** the annotation colour. A highlighted figure, the one picked-out line, a marker that ties back to a comment. One use per view.
- **On-secondary, white:** text on secondary.
- **Tertiary, green `#18653f`:** done, a positive change, the rule beside a callout.
- **Neutral `#55526b`:** list markers, icons, chart axes.
- **Surface, white, and on-surface, ink `#1a1a26`:** the page and its words. The ink is tinted towards the paint, so it sits with the violet rather than fighting it.
- **Surface-variant `#f4f3f8` and on-surface-variant `#55526b`:** panels, table headers and code on the first; captions and metadata in the second.
- **Outline, ink at 14 per cent:** rules, table borders and card edges, translucent so it reads the same on white and on a panel.
- **Error `#b02318`:** an error, a refusal, a negative figure, always with words.
- **Focus `#00769b`:** the focus ring and nothing else, so the ring is the only colour of its kind wherever it lands.
- **Warning `#8a5200`:** a caution in text, such as a date that has passed.
- **Band, ink `#1a1a26`, and on-band, white:** the ground of a cover, a title slide or a masthead, with the stroke of the paint along its foot. Never violet.

The dark scheme swaps ground and ink, as the app does: the ink `#1a1a26` becomes the page and the light panel colour `#f4f3f8` the words. The paint lightens to `#a79ffb` and the magenta to `#ef7ab9`. The brand band does not swap: by night it stays deep, lifted a step above the page to the dark panel colour `#25223f`, with light words and the lavender stroke along its foot, so a cover is never the brightest thing in a dim room. Print always uses the light scheme.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 17.2:1 | 15.6:1 |
| on-surface-variant on surface | 7.5:1 | 7.2:1 |
| primary on surface (links) | 7.3:1 | 7.4:1 |
| on-primary on primary | 7.3:1 | 7.4:1 |
| on-secondary on secondary | 6.0:1 | 6.7:1 |
| error on surface | 6.8:1 | 7.5:1 |
| on-band on band | 17.2:1 | 13.8:1 |

**Charts** take the palette in this order: violet `#4b3dd1`, magenta `#b5257b`, green `#18653f`, amber `#8a5200`, muted ink `#55526b`, each above 5.9:1 on white. The first three sit more than 70° of hue apart and differ in chroma, so they are told apart side by side on screen and by most colour-blind readers; their lightness is close, so a chart that may be printed in grey labels each series where it ends rather than in a legend. Quantities use a ramp of the violet from `#edeafb` to `#3c30b0`.

## Typography

One family does everything: Bikeshed Sans, a renamed subset of Inter, the face of the app itself, with weights 300 to 800 and a true italic from 400 to 700. Code and ids use the reader's own monospace, which needs no download.

Scale ratio 1.2, from 17 px body text. Every display, headline and title size is 17 × 1.2ⁿ: 14, 17, 20.5, 24.5, 35, 42 and 51 px. The sizes a document's headings use (35, 24.5 and 20.5 px) are the app's own heading sizes snapped to that scale.

- **Display, 51, 42 and 35 px at 650:** a deck's title slide, a cover, the one number a slide is about. Tracked in by −0.022 to −0.03 em and set at 1.1 to 1.15, because large sans type looks loose at its default spacing.
- **Headline, 35, 24.5 and 20.5 px at 650:** a document's title and its first two levels of heading, tracked in slightly.
- **Title, 20.5, 17 and 14 px at 650:** a card, a table's caption, a figure's heading.
- **Body, 19, 17 and 15 px at 400:** 17 px at 1.65 is the reading size, at the full width of the column. 19 px for a lead paragraph, 15 px for notes and footnotes. No tracking.
- **Label, 15, 13 and 12 px at 600:** buttons, table headers, badges and metadata, tracked out by 0.04 to 0.05 em, because small bold text closes up.

Three weights carry a page: 400 for reading, 600 for labels and 650 for structure. Emphasis is the true italic, never a slanted roman. The face keeps its tabular figures (`tnum`) and slashed zero (`zero`): every column of numbers and every total uses `font-variant-numeric: tabular-nums`. The hyphen and the minus stay out of the tabular set, so an id such as INV-2026-013 or PO-4471 reads as one word while its figures still line up. In print the scale is set in points: 17 px body prints at 11.25 pt.

## Layout

Spacing runs on an 8-point grid: xs 4 px, sm 8 px, md 16 px, lg 24 px, xl 32 px. Inside a component xs and sm; between paragraphs and list items md; before a heading lg; between the major parts of a document xl.

The grid is one column of 60 rem, and everything runs its full width: paragraphs, lists, tables and figures share the same two edges. Never cap a paragraph, a list or a heading at a width of its own, in characters or in rem, because a line that stops short of the table under it reads as a mistake. A Markdown document keeps the column Bikeshed draws every Markdown document in, which no design sets. The gutter at the sides is 24 px, and 16 px on a phone. A deck slide is 16:9 with lg padding inside it and one idea on it. On a phone at 320 px, tables scroll inside their own box rather than squeezing their columns.

## Elevation & Depth

Documents are flat. Depth comes from the surface-variant panel and the outline rule, never from a shadow: a shadow disappears in print and turns grey on a dark page. The app's own menus and dialogs float above a document; nothing inside one does. A sheet sits on the pale panel as paper on a desk, told apart by colour alone.

## Shapes

Corners are soft but small, and each size has one job: sm 4 px for badges, inline code and inputs; md 8 px for buttons, callouts and panels; lg 12 px for cards and framed figures; full for pills and avatars only. Tables and rules stay square. Rules are 1 px, solid.

The stroke under a title is the only shape that is the paint, always with round ends: 160 px long and 4 px tall under a page's title and in the middle of a section break (`--ornament`), 3.5 rem long under a Markdown document's title, and 6 px tall along the foot of a brand band (`--gradient-brand`).

## Motion & Micro-interaction

A section arrives once with `--motion-enter`: a 4 px rise and a fade in 200 ms, on the app's own decelerating curve. Nothing loops and nothing moves for decoration. The app's feedback uses fast, 120 ms, for hover and press, and normal, 200 ms, for things that open and close. Print is still, and a reader who asks for reduced motion sees nothing move.

## Voice & Content Strategy

Bikeshed writes plainly and exactly, and never sells. `VOICE.md` holds the whole voice; in short:

- **Tone:** matter-of-fact, calm and specific. No hype, no exclamation marks, no filler.
- **Say who can read it:** whenever something is shared, filed or published, say who can now read it and where.
- **Capitalization:** sentence case for headings, buttons and labels.
- **Terminology:** document, version, comment, suggestion, folder; one word per thing, the one the app uses.
- **Labels:** a verb naming the outcome, such as "Publish version" or "Resolve thread".
- **Numbers and dates:** digits, dollars as $1,200.00, dates as November 24, 2026, ISO dates in tables and ids. British spelling in prose, for a US audience.

## Components

- **Buttons:** `button-primary` in violet for the one action a page asks for, and `button-secondary` in magenta when a second action must stand out. Both 40 px high with label-lg text and md corners. A document rarely needs a button; a link usually says it better.
- **Link:** primary, in the body size, always underlined in running text.
- **Card:** white with a 1 px outline and lg corners, for a self-contained item such as a plan option or a person.
- **Callout:** surface-variant with md corners and a 4 px tertiary rule on its leading edge, for a decision or the one thing to remember.
- **Table:** `table-header` on surface-variant in label-md; rows separated by the outline; numbers right-aligned in tabular figures.
- **Caption:** body-sm in on-surface-variant under a figure, a table or a quote.
- **Badge:** a status in label-sm on surface-variant with full corners, such as Draft, Approved or Due.
- **Status done:** label-md in tertiary, beside a word such as Done, never instead of it.
- **Icon:** neutral, the size of the text beside it, and only where it adds something the words do not.
- **Error and warning text:** `error-text` and `warning-text`, always with the words that say what is wrong and what to do.
- **Code:** the reader's monospace on surface-variant with sm corners.
- **Guide:** how Bikeshed's own guides are built, and any step-by-step page. `@components/guide/guide.html` shows every piece, and `guide.css` beside it styles them with this design's values alone, so a guide writes no style of its own.
  - **Opening:** the wordmark, the title over the stroke of the paint with no full stop, one sentence on what the reader will be able to do, then links to the sections. No label and no number over a heading.
  - **Task:** a heading that names it, one sentence in on-surface-variant, at most 5 numbered steps with each button's exact words in bold, then at most 3 things worth knowing.
  - **List of guides:** columns of plain links under a rule, never cards.
  - **Drawing:** a card that shows a comment, a suggested edit, the versions or the loop, only where it is quicker than words. The magenta marks one passage.
- **Focus ring:** a 2 px ring in the focus colour, 2 px outside the element, on everything that can take focus. The `-dark` variants show the same roles on the dark ground.

## Do's and Don'ts

- Do keep violet for links, the stroke under a title and the single most important action on a page.
- Do use magenta once per view, for the passage or figure the reader must not miss.
- Do use tabular figures in every column of numbers and every total.
- Do say in words what a colour means; colour is never the only signal.
- Do keep the focus colour for focus rings alone.
- Don't fill a section, a slide or a cover with violet; a brand band is ink, with the paint along its foot.
- Don't add a shadow to anything inside a document.
- Don't set a narrower line for text than for the tables and figures around it.
- Don't set body text below 15 px, or headings in a weight other than 650.
- Don't introduce a colour that is not in this file; if a document needs one, the design needs a new version first.
- Don't use exclamation marks, superlatives or marketing words in anything this design dresses.

## Decisions

- The colours are the app's own tokens, unchanged, because the Purpose is that a reader feels inside the app; `functions/test/catalogue.test.js` holds them to `app/src/brand/tokens.ts`.
- Waives D-13: the ground is pure white and the ink `#1a1a26` carries a little more chroma (0.023) than the rule asks, because both are the product's own colours, kept as real material; a tinted ground would make this design a near copy of Bikeshed rather than Bikeshed.
- Waives D-17: the dark scheme's ink is the app's light panel colour `#f4f3f8`, at lightness 0.966, a shade above the rule's 0.96, because the product's dark scheme is a swap of its own two colours and this design keeps it.
- Waives D-21: the text face is Inter, renamed Bikeshed Sans, a face many interfaces use, because it is the face the app itself is set in, and the Purpose is the product's own voice on the page.
- Waives D-23: lines run the full 60 rem column, about 105 characters at the reading size, past the 75 the rule asks. The owner chose one width for words, tables and figures over a narrower measure, because paragraphs that stopped short of the column read as broken. The type keeps the rest of the rule: 17 px, 1.65 leading and wrapping for reading.
- The guide is a component, not a template, because every guide has its own sections and only the pieces repeat; one stylesheet keeps them one set, and it lives here so a change to the design reaches them all.
- The italic is built from the same Inter, so emphasis is a true italic (D-20, D-29), and with it the fonts come to 138 KB, inside the 160 KB budget.
- Both files take the hyphen and the minus, with the raised forms Inter sets beside capitals and figures, out of its tabular figures, because the tabular hyphen is as wide as a figure and sets an id such as INV-2026-013 as three words; the figures stay tabular, so totals still line up.
- The scale ratio is 1.2 from the app's 17 px reading size, because tempo 1 wants small steps; the app's own heading sizes sit within 1.4 px of it.
- The calling card is the stroke of the paint under a title, carried by `--ornament` and `--gradient-brand`, because it is the one violet mark the app already sets under every document title; a focus ring could be the app's other signature, but no effect property can draw a ring into a document, so a ring would show on the design's page alone. On an invoice the same violet is the one edge beside the amount due, and on a deck it runs along the foot of the title and closing slides.
- `--ornament` is that stroke, a 160 by 4 px violet bar with round ends (`graphics/paint-stroke.svg`, and a lavender twin by night), because a document opens on its paper with its ornament in the rule's place under the title, and the stroke has to be there on the first screen, long enough to be seen as the paint at a phone's width and on a slide; drawn mid-height, it also sits in the middle of a Markdown rule as a section break.
- `band` is the ink and `--gradient-brand` an ink band with a 6 px violet stroke along its foot, because the Stance keeps violet off whole sections and the app never fills a ground with it.
- By night the band is the dark panel colour `#25223f` with the lavender stroke, a step lighter than the page, because a cover that turned pale at night would be the brightest thing in a dim room (D-17), and one the colour of the page would not read as a cover.
- `--motion-enter` is a 200 ms rise and fade, the app's own normal duration, because the Temperament allows one short arrival and nothing more; its keyframes end at full opacity with no transform.
- `--logo`, `--logo-on-primary` and `--logo-dark` are the app's mark in its three colourings (ink on white, white on the band in both schemes, light ink on the dark page), because a document's letterhead, cover and dark page each need one that reads.
- No shadow and no pattern, because the product's documents are flat and the Temperament has no room for decoration; the stroke is the only ornament.
- Waives D-19: the first three chart colours (violet, magenta and green) are the app's own accent, annotation and success colours and sit at nearly one lightness, because the colours are kept as the product's; they are far apart in hue and chroma, and a chart for print labels each series in words.
- `--gradient-accent`, the social card's ground, is the same ink band with a magenta stroke, because magenta is the mark's picked-out line and the Stance keeps it to one stroke.
- Rejected: an immersed design on a violet ground with white type in a free, poster-like composition, because it fills the first screen with the accent, which the app itself never does.
- Rejected: an editorial direction, a serif for headings over the sans in two columns, because a reader moving from the app to a document would meet a voice and a structure the product does not have.
