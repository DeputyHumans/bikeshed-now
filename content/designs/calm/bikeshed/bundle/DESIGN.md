---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Bikeshed
description: Bikeshed's own look, ink on white with one violet accent. For proposals, plans and decks that should read as Bikeshed's.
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
typography:
  display-lg:
    fontFamily: Bikeshed Sans, sans-serif
    fontSize: 44px
    fontWeight: 650
    lineHeight: 1.15
    letterSpacing: -0.022em
  display-md:
    fontFamily: Bikeshed Sans, sans-serif
    fontSize: 38px
    fontWeight: 650
    lineHeight: 1.15
    letterSpacing: -0.021em
  display-sm:
    fontFamily: Bikeshed Sans, sans-serif
    fontSize: 34px
    fontWeight: 650
    lineHeight: 1.2
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Bikeshed Sans, sans-serif
    fontSize: 33.6px
    fontWeight: 650
    lineHeight: 1.25
    letterSpacing: -0.021em
  headline-md:
    fontFamily: Bikeshed Sans, sans-serif
    fontSize: 24.8px
    fontWeight: 650
    lineHeight: 1.25
    letterSpacing: -0.011em
  headline-sm:
    fontFamily: Bikeshed Sans, sans-serif
    fontSize: 20px
    fontWeight: 650
    lineHeight: 1.25
    letterSpacing: -0.011em
  title-lg:
    fontFamily: Bikeshed Sans, sans-serif
    fontSize: 20px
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
    fontSize: 15px
    fontWeight: 650
    lineHeight: 1.35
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
    letterSpacing: 0.005em
  label-md:
    fontFamily: Bikeshed Sans, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0.01em
  label-sm:
    fontFamily: Bikeshed Sans, sans-serif
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.02em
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

Bikeshed's own design: the look of the app and its pages, set for documents. A document that names no design already looks much like this; choosing it makes the look exact, with Bikeshed Sans shipped and the mark on the design's page.

Use it for documents that speak for a team working in Bikeshed, or that should read as Bikeshed's: proposals, product requirements, launch plans, pitch decks, board reviews and general decks. For a client's invoice or a CV, choose the design that suits the reader instead (Plain, Classic), or the company's own.

The character is ink on white with one deliberate accent. The name comes from the argument about what colour to paint the shed, so the paint is a single, arguable violet, and everything else stays out of its way. A second colour, magenta, marks the one passage that matters, as the picked-out line in the mark does. Nothing is decorative: a colour, a rule or a weight is there because it says something.

## Colors

Every colour is named by its role, and the values are the app's own (`app/src/brand/tokens.ts`).

- **Primary, violet `#4b3dd1`:** links, the primary button, and the one emphasis a page is allowed. Never a background for a whole section.
- **On-primary, white:** text and icons on primary.
- **Secondary, magenta `#b5257b`:** the annotation colour. A highlighted figure, the one picked-out line, a marker that ties back to a comment. One use per view; on a slide, at most one.
- **On-secondary, white:** text on secondary.
- **Tertiary, green `#18653f`:** success, done, a positive delta, and the rule beside a callout.
- **Neutral `#55526b`:** list markers, icons, chart axes and anything that guides the eye without carrying words.
- **Surface, white, and on-surface, ink `#1a1a26`:** the page and its text. The ink is tinted towards the accent, never pure black, so it sits with the violet rather than fighting it.
- **Surface-variant `#f4f3f8` and on-surface-variant `#55526b`:** panels, table headers and code on the first; captions, metadata and secondary text in the second.
- **Outline, ink at 14%:** rules, table borders and card edges. Translucent, so it reads the same on white and on a panel.
- **Error `#b02318`:** an error, a refusal, a negative figure. Always with words, never colour alone.
- **Focus `#00769b`:** reserved for the focus ring and nothing else, so the ring is the only colour of its kind wherever it lands.
- **Warning `#8a5200`:** a caution in text, such as a date that has passed.

The dark scheme swaps ground and ink: the ink becomes the page and the light panel colour becomes the text, as the mark does in a dark browser. The accent lightens to `#a79ffb` and the magenta to `#ef7ab9`, the values Bikeshed's dark artwork uses. Print always uses the light scheme.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 17.2:1 | 15.6:1 |
| on-surface-variant on surface | 7.5:1 | 7.2:1 |
| primary on surface (links) | 7.3:1 | 7.4:1 |
| on-primary on primary | 7.3:1 | 7.4:1 |
| on-secondary on secondary | 6.0:1 | 6.7:1 |
| error on surface | 6.8:1 | 7.5:1 |

## Typography

One family does everything: Bikeshed Sans, a renamed subset of Inter with weights 300 to 800, shipped with the design. Code and ids use the reader's own monospace (`ui-monospace` and its fallbacks), which needs no download.

- **Display, 44, 38 and 34 px at 650:** a deck's title slide, a cover, one number that is the point of a slide. Tracked tight, because large sans type looks loose at its default spacing.
- **Headline, 33.6, 24.8 and 20 px at 650:** a document's title and its first two levels of heading.
- **Title, 20, 17 and 15 px at 650:** a card, a table's caption, a figure's heading.
- **Body, 19, 17 and 15 px at 400:** 17 px is the reading size, at 1.65 line height. Use 19 px for a lead paragraph and 15 px for notes and footnotes.
- **Label, 15, 13 and 12 px at 600:** buttons, table headers, badges and metadata. Slightly tracked out, because small bold text closes up.

Two weights carry a page: 400 for reading and 650 for structure, with 600 for labels. The face keeps its tabular figures (`tnum`) and slashed zero (`zero`): use `font-variant-numeric: tabular-nums` wherever numbers line up in a column, and a slashed zero where an id is read aloud or typed.

## Layout

Spacing runs on an 8-point grid: xs 4 px, sm 8 px, md 16 px, lg 24 px, xl 32 px. Inside a component use xs and sm; between paragraphs and list items md; before a heading lg; between the major parts of a document xl.

Prose reads best at about 70 characters a line, so keep running text to roughly 720 px and let tables and figures take the full width. On a phone at 320 px, keep md at the sides and let tables scroll inside their own box rather than squeezing their columns. A deck slide is 16:9 with lg padding inside it.

## Elevation & Depth

Documents are flat. Depth comes from the surface-variant panel and the outline rule, never from a shadow: a shadow disappears in print and turns grey on a dark page. Keep shadows for the app's own menus and dialogs, which float above a document rather than belonging to it.

## Shapes

Corners are soft but small, and each size has one job: sm 4 px for badges, inline code and inputs; md 8 px for buttons, callouts and panels; lg 12 px for cards and framed figures; full for pills and avatars. Tables and rules stay square. Do not mix two radii on the same kind of element.

## Motion & Micro-interaction

A document does not move. The app's own feedback uses fast, 120 ms decelerating, for hover and press, and normal, 200 ms, for things that open and close. A deck may fade between slides at normal speed, and nothing loops or moves for decoration. When a reader asks for reduced motion, every duration in the compiled stylesheet becomes zero.

## Voice & Content Strategy

Bikeshed writes plainly and exactly, and never sells. `VOICE.md` holds the whole voice; in short:

- **Tone:** matter-of-fact, calm and specific. No hype, no exclamation marks, no filler.
- **Say who can read it:** whenever something is shared, filed or published, say who can now read it and where.
- **Capitalization:** sentence case for headings, buttons and labels.
- **Terminology:** document, version, comment, suggestion, folder; one word per thing, the one the app uses.
- **Labels:** a verb naming the outcome, such as "Publish version" or "Resolve thread", never "OK" or "Submit".
- **Numbers and dates:** digits, dollars as `$1,200`, dates as November 24, 2026, and ISO dates in tables and ids. British spelling in prose, for a US audience.

## Components

- **Buttons:** `button-primary` in violet for the one action a page asks for, and `button-secondary` in magenta when a second action must stand out. Both are 40 px high with label-lg text and md corners. A document rarely needs a button; a link usually says it better.
- **Link:** primary, in the body size, underlined wherever colour alone would not be noticed, which in running text is always.
- **Card:** white with a 1 px outline and lg corners, for a self-contained item such as a plan option or a team member.
- **Callout:** surface-variant with md corners and a 4 px tertiary rule on its leading edge, for a decision, a key result or the one thing to remember.
- **Table:** `table-header` on surface-variant in label-md; rows separated by a 1 px outline rule; numbers right-aligned in tabular figures.
- **Caption:** body-sm in on-surface-variant under a figure, a table or a quote.
- **Badge:** a status in label-sm on surface-variant with full corners, such as Draft, Approved or Due.
- **Status done:** label-md in tertiary, beside a word such as Done or Shipped, never instead of it.
- **Icon:** neutral, the size of the text beside it, and only where it adds something the words do not.
- **Error and warning text:** `error-text` and `warning-text`, always with the words that say what is wrong and what to do.
- **Code:** the reader's monospace on surface-variant with sm corners.
- **Focus ring:** a 2 px ring in the focus colour, 2 px outside the element, on everything that can take focus. The `-dark` variants show the same roles on the dark ground.

## Do's and Don'ts

- Do keep violet for links and the single most important action on a page.
- Do use magenta once per view, for the passage or figure the reader must not miss.
- Do use tabular figures in every column of numbers.
- Do say in words what a colour means; colour is never the only signal.
- Do keep the focus colour for focus rings alone.
- Don't use pure black for text or shadows; the ink is tinted for a reason.
- Don't add a shadow to anything inside a document.
- Don't set body text below 15 px, or headings in a weight other than 650.
- Don't introduce a colour that is not in this file; if a document needs one, the design needs a new version first.
- Don't use exclamation marks, superlatives or marketing words in anything this design dresses.
