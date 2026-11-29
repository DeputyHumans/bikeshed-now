---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Plain
description: The reader's own system fonts, quiet colour and soft depth, with no font to download. For the everyday reports, notes and updates agents write.
colors:
  primary: "#1f55c8"
  on-primary: "#ffffff"
  secondary: "#3b3f46"
  on-secondary: "#ffffff"
  tertiary: "#0f6b5f"
  neutral: "#767b84"
  surface: "#ffffff"
  on-surface: "#1b1d21"
  surface-variant: "#f3f4f6"
  on-surface-variant: "#555a63"
  outline: "#d6d9de"
  error: "#b42318"
  dark:
    primary: "#8fb3ff"
    on-primary: "#15171a"
    secondary: "#d4d7dc"
    on-secondary: "#15171a"
    tertiary: "#62d2bf"
    neutral: "#80858e"
    surface: "#15171a"
    on-surface: "#eceef1"
    surface-variant: "#1f2226"
    on-surface-variant: "#a8adb5"
    outline: "#363a40"
    error: "#ff8f84"
typography:
  display-lg:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 40px
    fontWeight: 650
    lineHeight: 1.15
    letterSpacing: -0.02em
  display-md:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 34px
    fontWeight: 650
    lineHeight: 1.18
    letterSpacing: -0.018em
  display-sm:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 30px
    fontWeight: 650
    lineHeight: 1.2
    letterSpacing: -0.015em
  headline-lg:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 28px
    fontWeight: 650
    lineHeight: 1.25
    letterSpacing: -0.012em
  headline-md:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 22px
    fontWeight: 650
    lineHeight: 1.3
    letterSpacing: -0.008em
  headline-sm:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 18px
    fontWeight: 650
    lineHeight: 1.35
    letterSpacing: -0.004em
  title-lg:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0em
  title-md:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0em
  body-lg:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-md:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  label-lg:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0em
  label-md:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0.005em
  label-sm:
    fontFamily: ui-sans-serif, system-ui, sans-serif
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.01em
  code-md:
    fontFamily: ui-monospace, monospace
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
rounded:
  sm: 4px
  md: 6px
  lg: 8px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 40px
motion:
  fast:
    duration: 100ms
    timingFunction: ease-out
  normal:
    duration: 160ms
    timingFunction: ease-in-out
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
---

## Overview

Plain is the design that gets out of the way. It uses the fonts already on the reader's device, so nothing is downloaded and a page renders at once, offline and in five years. One blue for links, greys for structure, and the rest is the reader's own system.

Use it for the documents that are read once and acted on: an agent's work report, meeting notes, a weekly update, an investor update, an invoice or a quote, quarterly goals, an onboarding plan. It is the right default when the content matters and the look should not be noticed. When a document must carry a brand, use the company's own design; when it must look printed and personal, Classic.

The character is a well-kept internal page: clear hierarchy, comfortable reading size, generous white space, tables that line up. Its only graphics are quiet ones: a soft shadow that lifts a page or a card off its backdrop, three dots as a section break, and a sample logo, a rounded square with two lines, which has no letters and so never contradicts the name a document carries. It still downloads no font.

## Colors

- **Primary, blue `#1f55c8`:** links and the one action a page asks for. It is the only saturated colour.
- **On-primary, white:** text on primary.
- **Secondary, graphite `#3b3f46`:** a secondary button or a dark heading band, when a second strong tone is needed that is not a link.
- **Tertiary, teal `#0f6b5f`:** done, on track, a positive change. Always with a word.
- **Neutral `#767b84`:** list markers, icons and chart axes.
- **Surface, white, and on-surface `#1b1d21`:** the page and its text, a near-black that is softer than pure black on a bright screen.
- **Surface-variant `#f3f4f6` and on-surface-variant `#555a63`:** table headers, code and asides on the first; dates, owners, captions and other secondary text in the second.
- **Outline `#d6d9de`:** table rules, card edges and dividers.
- **Error `#b42318`:** blocked, overdue, a failed check, a negative figure. Always with a word.

The dark scheme keeps every role: a near-black `#15171a` page, `#eceef1` text, and a lighter blue `#8fb3ff` for links. Print uses the light scheme.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 16.9:1 | 15.5:1 |
| on-surface-variant on surface | 6.9:1 | 8.0:1 |
| primary on surface (links) | 6.6:1 | 8.6:1 |
| on-primary on primary | 6.6:1 | 8.6:1 |
| on-secondary on secondary | 10.6:1 | 12.5:1 |
| error on surface | 6.6:1 | 8.1:1 |

## Typography

The reader's system sans: San Francisco on Apple devices, Segoe UI on Windows, Roboto on Android, and their nearest equal elsewhere. Code uses the system monospace. No file is shipped, so the type always renders immediately and never shifts once loaded.

- **Display, 40, 34 and 30 px at 650:** a cover or a single number that is the point of the page. Rare.
- **Headline, 28, 22 and 18 px at 650:** the document's title and its two levels of section heading.
- **Title, 18, 16 and 14 px at 600:** a table's caption, an action item's heading, a card's title.
- **Body, 18, 16 and 14 px at 400:** 16 px at 1.6 is the reading size; 14 px for notes, footnotes and dense tables.
- **Label, 14, 13 and 12 px at 600:** table headers, badges, owners and dates.

System fonts vary a little by platform, so nothing here depends on a particular face's widths. Use `font-variant-numeric: tabular-nums` in every column of numbers, since not every system face has tabular figures by default.

## Layout

A 4-point base with five steps: xs 4 px, sm 8 px, md 16 px, lg 24 px, xl 40 px. Use sm inside list items and table cells, md between paragraphs, lg before a section heading and xl between the major parts of a report.

Keep prose to about 70 characters a line (roughly 680 px) and let tables use the full width. Lead with what the reader needs: a summary or the decisions first, details after. On a phone at 320 px, margins fall to md and wide tables scroll inside their own box.

## Elevation & Depth

Soft and neutral. Group with surface-variant panels and outline rules first; depth only lifts a whole thing off its backdrop. `--shadow-1` is a close, faint shade for a card or a code block; `--shadow-2` lifts a page-like document or a slide off the backdrop, a 2 px contact shade under a 28 px fall pulled 8 px in; `--shadow-3` is for the one element that floats. The shadows are grey, never tinted, and deepen in the dark scheme. The backdrop fades from surface-variant at the top to surface (`--gradient-surface`), and the brand ground is a quiet blue band, deeper blue to the primary. Print drops every shadow, so a page prints cleanly.

The **ornament** is three small grey dots, the plainest section break. There is no pattern.

## Shapes

Small, even corners: sm 4 px for badges and code, md 6 px for buttons and callouts, lg 8 px for cards, full for pills. Tables stay square.

## Motion & Micro-interaction

Minimal and functional: 100 ms for hover and press, 160 ms for something that opens. A section or slide comes in once with `--motion-enter`, a 6 px lift and a fade in 280 ms; nothing loops. Print is still, and under reduced motion the entrance and every duration are gone.

## Voice & Content Strategy

Plain writes the way a good colleague reports back: the outcome first, then the evidence, then what is needed. `VOICE.md` has the detail:

- **Tone:** neutral, direct and specific. No hype, no hedging that adds nothing.
- **Structure:** lead with the result; one idea per paragraph; lists for anything parallel.
- **Evidence:** link the command, the file, the commit or the source for every claim of done.
- **Capitalization:** sentence case everywhere.
- **Numbers and dates:** digits; dates as 2026-11-24 in tables and November 24, 2026 in prose; times with a time zone.
- **Status words:** Done, In progress, Blocked, Not started. One set, used the same way every time.

## Components

- **Buttons:** blue `button-primary` and graphite `button-secondary`, 40 px high, label-lg, md corners. Rare in a document.
- **Link:** blue, body size, underlined.
- **Card:** white with an outline and lg corners, for a person, an option or a summary figure.
- **Callout:** grey surface-variant with md corners, for a decision, a blocker or a note the reader must not miss.
- **Table:** `table-header` in label-md on surface-variant, outline `divider` rules between rows, numbers right-aligned in tabular figures.
- **Divider:** the outline, 1 px.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** a status in label-sm on surface-variant with full corners.
- **Status done:** label-md in teal, beside the word.
- **Icon:** neutral, text-sized, only where it adds something.
- **Error text:** body-size text in error, with the reason and the next step.
- **Code:** system monospace on surface-variant, sm corners.

## Do's and Don'ts

- Do put the outcome or the decision in the first paragraph.
- Do link evidence for anything called done.
- Do use one set of status words throughout a document.
- Do use tabular figures in columns of numbers.
- Don't add a font file; this design's point is that it needs none.
- Don't use colour as the only signal of status.
- Don't add tinted shadows, a pattern or decorative icons; the lift, the blue band and the three dots are all the decoration it has.
- Don't use more than one saturated colour on a page.
- Don't call anything done that has not been checked.
