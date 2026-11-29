---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Accessible
description: Large, highly legible type, AAA contrast, underlined links, clear shapes and no motion. For public services, education and readers with low vision.
colors:
  primary: "#0b4a9e"
  on-primary: "#ffffff"
  secondary: "#4f2a82"
  on-secondary: "#ffffff"
  tertiary: "#0b5a3a"
  neutral: "#595959"
  surface: "#ffffff"
  on-surface: "#121212"
  surface-variant: "#f2f2f2"
  on-surface-variant: "#3d3d3d"
  outline: "#6b6b6b"
  error: "#9b1c14"
  dark:
    primary: "#9cc7ff"
    on-primary: "#121212"
    secondary: "#d4b8f7"
    on-secondary: "#121212"
    tertiary: "#8be0b4"
    neutral: "#a8a8a8"
    surface: "#121212"
    on-surface: "#f5f5f5"
    surface-variant: "#1f1f1f"
    on-surface-variant: "#cfcfcf"
    outline: "#8f8f8f"
    error: "#ffaba3"
typography:
  display-lg:
    fontFamily: Bikeshed Accessible Sans, sans-serif
    fontSize: 48px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: 0em
  display-md:
    fontFamily: Bikeshed Accessible Sans, sans-serif
    fontSize: 42px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: 0em
  display-sm:
    fontFamily: Bikeshed Accessible Sans, sans-serif
    fontSize: 36px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: 0em
  headline-lg:
    fontFamily: Bikeshed Accessible Sans, sans-serif
    fontSize: 32px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  headline-md:
    fontFamily: Bikeshed Accessible Sans, sans-serif
    fontSize: 27px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  headline-sm:
    fontFamily: Bikeshed Accessible Sans, sans-serif
    fontSize: 23px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Accessible Sans, sans-serif
    fontSize: 22px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Accessible Sans, sans-serif
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Accessible Sans, sans-serif
    fontSize: 19px
    fontWeight: 700
    lineHeight: 1.45
    letterSpacing: 0em
  body-lg:
    fontFamily: Bikeshed Accessible Sans, sans-serif
    fontSize: 22px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0.01em
  body-md:
    fontFamily: Bikeshed Accessible Sans, sans-serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0.01em
  body-sm:
    fontFamily: Bikeshed Accessible Sans, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0.01em
  label-lg:
    fontFamily: Bikeshed Accessible Sans, sans-serif
    fontSize: 19px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.01em
  label-md:
    fontFamily: Bikeshed Accessible Sans, sans-serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.01em
  label-sm:
    fontFamily: Bikeshed Accessible Sans, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.02em
  code-md:
    fontFamily: Bikeshed Accessible Mono, monospace
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
rounded:
  sm: 4px
  md: 6px
  lg: 10px
  full: 999px
spacing:
  xs: 6px
  sm: 12px
  md: 20px
  lg: 32px
  xl: 48px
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
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.lg}"
    padding: 32px
  callout:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 20px
  table-header:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    typography: "{typography.label-md}"
    padding: 12px
  divider:
    backgroundColor: "{colors.outline}"
    textColor: "{colors.surface}"
    typography: "{typography.label-sm}"
  caption:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.body-sm}"
  badge:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: 6px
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

Accessible is built for the reader who has the hardest time with a page: someone with low vision, someone reading in a second language, someone on an old phone in bright sun, someone who finds motion distressing. Everything else follows from that reader. Type is large and distinct, every text pair reaches WCAG AAA (7:1), links are always underlined, and nothing moves.

Use it for public information, education and anything a wide public must be able to read: a notice to residents, course material, a benefits explainer, an accessibility statement, a policy that applies to everyone. It is also a good choice whenever a document's audience is unknown.

The faces are Bikeshed Accessible Sans and Bikeshed Accessible Mono, renamed subsets of Atkinson Hyperlegible Next and Atkinson Hyperlegible Mono, designed with the Braille Institute so that easily confused letters and figures (I, l and 1; O and 0; b and d) stay distinct. Some rarer Latin Extended-A letters, such as those of Esperanto and Maltese, are not in the upstream faces and fall back to the reader's system font.

Its graphics are chosen to be seen, not admired: 2 px rules, solid rings around raised things, a solid diamond between thick bars as the section marker, and a sample logo of a bold rounded square around a solid circle, which has no letters and so never contradicts the name a document carries. Nothing is ever laid behind text.

## Colors

Every text colour reaches at least 7:1 against the surface it sits on, in both schemes. No colour carries meaning on its own: a status always has a word, a link always has an underline, an error always has a heading.

- **Primary, deep blue `#0b4a9e`:** links and the one action a page asks for. Underlined, always.
- **On-primary, white:** text on primary.
- **Secondary, deep violet `#4f2a82`:** a secondary action or a heading band.
- **Tertiary, deep green `#0b5a3a`:** done, approved, eligible. With the word.
- **Neutral `#595959`:** list markers, icons and borders that must be seen, at 7:1 itself.
- **Surface, white, and on-surface `#121212`:** the page and its text.
- **Surface-variant `#f2f2f2` and on-surface-variant `#3d3d3d`:** panels, table headers and code on the first; secondary text in the second, still at 10.9:1.
- **Outline `#6b6b6b`:** borders of inputs, cards and tables, at 5.3:1 so they meet the 3:1 that a component boundary needs with room to spare.
- **Error `#9b1c14`:** errors, with a heading and an explanation.

The dark scheme keeps the same ratios on a `#121212` page with `#f5f5f5` text and a light blue `#9cc7ff` for links. Print uses the light scheme.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 18.7:1 | 17.2:1 |
| on-surface-variant on surface | 10.9:1 | 12.0:1 |
| primary on surface (links) | 8.4:1 | 10.7:1 |
| on-primary on primary | 8.4:1 | 10.7:1 |
| on-secondary on secondary | 10.6:1 | 10.7:1 |
| error on surface | 8.2:1 | 10.4:1 |

## Typography

Bikeshed Accessible Sans, weights 400 to 700 with a true italic, sets everything; Bikeshed Accessible Mono sets code. The smallest size in the design is 16 px, and the reading size is 19 px.

- **Display, 48, 42 and 36 px at 700:** a cover or a single key fact. No negative tracking at any size.
- **Headline, 32, 27 and 23 px at 700:** the title and section headings, in a strict order with no level skipped.
- **Title, 22, 20 and 19 px at 700:** a step, a question in a list of questions, a card's heading.
- **Body, 22, 19 and 17 px at 400:** 19 px at 1.6 line height with a little extra letter spacing is the reading size; 17 px for notes; 22 px for an opening summary.
- **Label, 19, 17 and 16 px at 700:** buttons, table headers and form labels.

Line height is at least 1.5 for body text and paragraphs are separated by at least 1.5 times the font size, so text stays readable when a reader overrides spacing, as WCAG 1.4.12 allows. Use italic sparingly, for titles of works; never set a whole paragraph in it. Bold marks the one phrase that matters, not decoration. The sans has proportional figures by default and tabular figures on request: use `font-variant-numeric: tabular-nums` in tables.

## Layout

Spacing is generous: xs 6 px, sm 12 px, md 20 px, lg 32 px, xl 48 px. Paragraphs are separated by md; a section heading has lg above it; distinct parts of a page are separated by xl.

Keep lines to about 60 characters (roughly 640 px at 19 px), because long lines are hard to track for many readers. Use one column. Interactive targets are at least 48 px high. Content reflows to 320 px without horizontal scrolling, except a data table, which scrolls inside its own labelled box. Content order in the source is the reading order.

## Elevation & Depth

Flat. Boundaries are drawn with a visible outline, never implied by a soft shadow or a faint tint, because a shadow is invisible to many low-vision readers and in high-contrast modes. Where a template asks for depth, this design answers with a drawn edge instead: `--shadow-1` is a 1 px ring of the outline colour, `--shadow-2` a 2 px ring, as round a page on its backdrop, and `--shadow-3` a 3 px ring of the text colour for the one thing that must stand out. There is no glow, no glass, no gradient behind text and no pattern; the brand ground is the plain primary.

## Shapes

Modest corners that keep shapes recognisable: sm 4 px for code and badges, md 6 px for buttons and callouts, lg 10 px for cards, full for pills. Every shape that can be clicked has a visible border or fill, not just a hover state. Rules are 2 px (`--rule-weight`), solid, so a divider survives low vision, a dim screen and a grey printout.

The **ornament** is a clear marker: a solid diamond between two thick bars, in a grey that keeps at least 3:1 on light and dark grounds, for the break between major parts. Use it in place of a blank line, never as decoration.

## Motion & Micro-interaction

None. Both durations are 0 ms, and `effects.css` sets both `--motion-enter` and `--motion-ambient` to `none`, so nothing fades, slides or animates, whatever the reader's settings and whatever a template asks for. State changes are shown by a change of colour and text together, instantly. Focus is shown by a 3 px ring in on-surface with a 2 px offset, on every element that can take focus.

## Voice & Content Strategy

Accessible writes in plain language for a reader who may be tired, stressed or reading in a second language. `VOICE.md` has the detail:

- **Plain language:** short sentences, common words, one idea per sentence; define a necessary term the first time it appears.
- **Structure:** the most important thing first; headings that say what the section answers; numbered steps for a process.
- **Links:** link text says where it goes ("Read the eligibility rules"), never "click here".
- **Numbers and dates:** digits; dates written out in full, with the day of the week where it helps: Tuesday, November 24, 2026.
- **Alternatives:** every image has alt text; every chart has its numbers in a table or a sentence.

## Components

- **Buttons:** deep blue `button-primary` and violet `button-secondary`, at least 48 px high, label-lg in bold, md corners, and a label that says what happens.
- **Link:** deep blue, body size, always underlined, with a visible focus ring.
- **Card:** white with a visible outline and lg corners.
- **Callout:** surface-variant with md corners and a heading inside it, such as "Important" or "Deadline", so its role does not depend on colour.
- **Table:** `table-header` in label-md on surface-variant, outline `divider` rules between every row, a caption above, header cells marked as such.
- **Divider:** the outline at 1 px, visible at 5.3:1.
- **Caption:** body-sm in on-surface-variant, still at 10.9:1.
- **Badge:** label-sm on surface-variant with full corners and a visible word.
- **Status done:** label-md in deep green, beside the word.
- **Icon:** neutral, at least 20 px, always beside a text label.
- **Error text:** error colour under a heading that says what went wrong and how to fix it.
- **Code:** Bikeshed Accessible Mono on surface-variant, sm corners.

## Do's and Don'ts

- Do underline every link, in body text and everywhere else.
- Do keep body text at 19 px or larger and never set any text below 16 px.
- Do keep every text pair at 7:1 or more in both schemes.
- Do give every image alt text and every chart its numbers in words or a table.
- Do keep headings in order, with no level skipped.
- Do show focus with a visible ring on everything that can take it.
- Don't use colour alone to show a status, an error or a link.
- Don't animate anything, including a smooth scroll.
- Don't set text in capitals for more than a word or two, or in italic for more than a title.
- Don't put text over an image or a pattern.
- Don't use "click here", "read more" or "learn more" as link text.
