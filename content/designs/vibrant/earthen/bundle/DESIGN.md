---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Earthen
description: Clay, moss and ochre on oat paper, a warm round serif, soft corners, hand-drawn ornaments and pebble shapes. For studios, agencies, proposals and invoices.
colors:
  primary: "#a3482a"
  on-primary: "#fffaf3"
  secondary: "#4d6b3c"
  on-secondary: "#fffaf3"
  tertiary: "#8a6116"
  neutral: "#8f7f6c"
  surface: "#fbf6ee"
  on-surface: "#2b2118"
  surface-variant: "#f2e8d9"
  on-surface-variant: "#5e4e3e"
  outline: "#e0d0b8"
  error: "#a8321f"
  dark:
    primary: "#f0a37f"
    on-primary: "#1c1713"
    secondary: "#b5cf9a"
    on-secondary: "#1c1713"
    tertiary: "#e2bf6e"
    neutral: "#9a8b78"
    surface: "#1c1713"
    on-surface: "#f3e9dc"
    surface-variant: "#28211b"
    on-surface-variant: "#cdbca6"
    outline: "#42382d"
    error: "#ff9e8a"
typography:
  display-lg:
    fontFamily: Bikeshed Earthen Display, serif
    fontSize: 60px
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: -0.02em
  display-md:
    fontFamily: Bikeshed Earthen Display, serif
    fontSize: 48px
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: -0.015em
  display-sm:
    fontFamily: Bikeshed Earthen Display, serif
    fontSize: 38px
    fontWeight: 400
    lineHeight: 1.12
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Earthen Display, serif
    fontSize: 32px
    fontWeight: 400
    lineHeight: 1.18
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Bikeshed Earthen Display, serif
    fontSize: 25px
    fontWeight: 400
    lineHeight: 1.25
    letterSpacing: -0.005em
  headline-sm:
    fontFamily: Bikeshed Earthen Display, serif
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Earthen Text, sans-serif
    fontSize: 19px
    fontWeight: 800
    lineHeight: 1.35
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Earthen Text, sans-serif
    fontSize: 16px
    fontWeight: 800
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Earthen Text, sans-serif
    fontSize: 14px
    fontWeight: 800
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Earthen Text, sans-serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.65
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Earthen Text, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.65
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Earthen Text, sans-serif
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Earthen Text, sans-serif
    fontSize: 14px
    fontWeight: 800
    lineHeight: 1.35
    letterSpacing: 0.01em
  label-md:
    fontFamily: Bikeshed Earthen Text, sans-serif
    fontSize: 13px
    fontWeight: 800
    lineHeight: 1.35
    letterSpacing: 0.02em
  label-sm:
    fontFamily: Bikeshed Earthen Text, sans-serif
    fontSize: 12px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0.04em
  code-md:
    fontFamily: ui-monospace, monospace
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
rounded:
  sm: 8px
  md: 16px
  lg: 28px
  full: 999px
spacing:
  xs: 4px
  sm: 10px
  md: 18px
  lg: 30px
  xl: 52px
motion:
  state-change:
    duration: 140ms
    timingFunction: ease-out
  surface-enter:
    duration: 420ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
  surface-exit:
    duration: 240ms
    timingFunction: ease-in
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
    padding: 28px
  callout:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 18px
  table-header:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.label-md}"
    padding: 10px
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
    padding: 6px
  status-done:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
    typography: "{typography.label-md}"
  highlight:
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

Earthen is a small studio's letterhead pinned to a workbench: oat-coloured paper, clay and moss inks, a round, friendly serif with a little weight to it, and soft corners everywhere. Its graphics look made by hand: a wavy rule with a sprig at its centre, a terrazzo of pebbles behind a total, and a cairn of three balanced pebbles as its sample mark. It is warm without being twee, and it keeps every number as exact as an accountant would.

Use it for the documents a studio, an agency or a maker sends to a client: a proposal, a quote, an invoice, a case study, a project brief, a welcome pack, a menu or a programme. For a technical document or a board pack, Technical or Plain suit better.

Two faces. Bikeshed Earthen Display, a renamed subset of Young Serif, sets display and headline roles at its single weight; its soft, slightly heavy serifs do the work bold would do elsewhere. Bikeshed Earthen Text, a renamed subset of Nunito, sets everything read: its rounded terminals match the corners, and its figures are tabular by default, so an invoice's columns line up without asking.

The sample logo is a cairn: three pebbles, clay, ochre and moss, balanced one on another. It has no letters, so it never contradicts the studio name a document carries; a studio replaces it with its own.

## Colors

Earth pigments on unbleached paper.

- **Primary, terracotta `#a3482a`:** links, the main action, the studio's name, the figure that matters. Dark: a lighter clay `#f0a37f`.
- **On-primary, cream `#fffaf3`:** text on terracotta and on the brand ground. In the dark scheme, the soil ink `#1c1713`.
- **Secondary, moss `#4d6b3c`:** a second action, an accepted or paid status, the leaves of the sprig. Dark: sage `#b5cf9a`.
- **Tertiary, ochre `#8a6116`:** a highlight, a note on a total, the warm light in the brand ground. Sparingly. Dark: `#e2bf6e`.
- **Neutral `#8f7f6c`:** list markers, icons, chart axes.
- **Surface `#fbf6ee` and on-surface `#2b2118`:** oat paper and a deep earth-brown ink. Dark: soil `#1c1713` and a cream `#f3e9dc`.
- **Surface-variant `#f2e8d9` and on-surface-variant `#5e4e3e`:** a panel, a table header, the backdrop behind a sheet; captions, dates and terms. Dark: `#28211b` and `#cdbca6`.
- **Outline `#e0d0b8`:** soft rules between rows and around cards. Dark: `#42382d`.
- **Error `#a8321f`:** an overdue line or a missing detail, always with the word. Dark: `#ff9e8a`.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 14.6:1 | 14.8:1 |
| on-surface-variant on surface | 7.4:1 | 9.6:1 |
| primary on surface (links) | 5.6:1 | 8.7:1 |
| on-primary on primary | 5.8:1 | 8.7:1 |
| on-secondary on secondary | 5.8:1 | 10.5:1 |
| error on surface | 6.2:1 | 8.9:1 |

The brand ground runs from deep clay through terracotta and a dark ochre to moss, and every stop keeps at least 4.8:1 with the cream text over it; in the dark scheme it is a lighter clay to sage, with the soil ink over it.

## Typography

- **Display, 60, 48 and 38 px:** Young Serif at its one weight, tracked in a little. A proposal's title, a studio's name on a cover, a total in a quote's summary.
- **Headline, 32, 25 and 20 px:** the same face, for section headings. Its weight carries a heading without bold.
- **Title, 19, 16 and 14 px:** Nunito at 800, for a line item's name, a card's heading, a person's name.
- **Body, 19, 17 and 15 px at 400:** 17 px at 1.65 is the reading size, a little larger than usual because Nunito is set wide and round; 19 px for an introduction; 15 px for terms and notes.
- **Label, 14, 13 and 12 px at 800 and 700:** table headers, field names, tags.

Nunito's figures are tabular by default and Young Serif's are proportional, so totals in body text line up and a large figure in a headline sits naturally. Use the italic, Nunito's, for a quoted client and the occasional stress.

## Layout

Spacing is relaxed: xs 4 px, sm 10 px, md 18 px, lg 30 px, xl 52 px. A proposal opens with its title, a short introduction and the ornament, then xl before the first section. Cards sit in a grid with lg gutters; line items in a table have sm padding.

Keep body text to about 64 characters a line. A page-like document sits as a sheet on the warm backdrop on screen, with its margins as padding, and prints as the sheet itself. On a phone at 320 px, margins fall to md, the grid stacks and the display sizes step down.

## Elevation & Depth

Soft, warm depth, as a sheet of paper on a wooden table casts it. `--shadow-1` is a close, faint brown shadow for a card or a box; `--shadow-2` lifts a page or a panel with a longer, softer one, tinted toward clay rather than grey; `--shadow-3` is for a single floating element. In the dark scheme shadows deepen to near-black and lose their tint.

The backdrop behind a sheet is the **surface gradient**: the surface-variant with ochre light pooling in one corner and moss in the opposite one. The **glow** is a sunlit halo of ochre round a total or a key figure, once a page. Print drops every shadow and the glow; the backdrop, the pattern and the ornament print as drawn.

## Shapes

Round and soft: sm 8 px for tags and code, md 16 px for callouts and boxes, lg 28 px for cards and images, full for buttons, pills and avatars. Rules are 1.5 px, solid, in the outline colour.

The **pattern** is a terrazzo of small pebbles in clay, moss and ochre on a 180 px tile, faint enough to sit under a total. The **ornament** is a wavy, hand-drawn rule with a sprig of two leaves at its centre, for the break between a proposal's parts.

## Motion & Micro-interaction

Motion is a slow bloom. A section, a card or a slide arrives with `--motion-enter`: from 12 px below, slightly smaller and transparent, to its place in 720 ms on a gentle ease-out, like a sheet settling on a table. The terrazzo behind a title drifts sideways with `--motion-ambient`, one tile every 90 seconds, barely there.

Interface feedback uses the tokens: 140 ms for a state change, 420 ms for something opening, 240 ms for something closing. All of it is screen only: print is still, and a reader who asks for reduced motion sees nothing move.

## Voice & Content Strategy

Earthen writes as a small studio writes to a client it likes: warm, plain and precise about money and dates. `VOICE.md` has the detail:

- **Tone:** friendly and grounded; never cute.
- **Scope:** what the client gets, by when, for how much, in that order.
- **Money:** exact amounts with currency, tax said plainly, terms in one sentence.
- **We and you:** the studio is "we", the client "you".
- **Dates:** 12 March 2026, or March 12, 2026 for a US client.

## Components

- **Buttons:** terracotta `button-primary` and moss `button-secondary`, label-lg, full corners, 44 px.
- **Link:** terracotta, body size, underlined.
- **Card:** paper with an outline, lg corners and `--shadow-1`, for a service, a team member or a phase.
- **Callout:** surface-variant with md corners, for what is included, what is not, or a note on payment.
- **Table:** `table-header` in label-md on surface-variant, soft outline rules, figures right-aligned.
- **Divider:** the outline rule, or the sprig ornament between major parts.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** label-sm in moss on surface-variant, full corners, for Paid or Accepted.
- **Status done:** label-md in moss.
- **Highlight:** label-md in ochre, for a discount or a note.
- **Icon:** neutral, rounded line icons.
- **Error text:** error colour with what is missing and what to do.
- **Code:** the reader's monospace on surface-variant, rarely needed.

## Do's and Don'ts

- Do keep every amount exact, with its currency, and every total checked.
- Do use the ornament once or twice a document, between its main parts.
- Do let the display face carry headings at its one weight; it needs no bold.
- Do keep the glow for one figure a page: the total, the saving, the date.
- Do replace the sample mark with the studio's own before a document goes out.
- Don't put body text on the brand ground; a title, a name or a total at most.
- Don't add illustrations, emoji or more ornaments; the sprig and the pebbles are enough.
- Don't use the ochre or the moss for links.
- Don't set body text below 15 px.
- Don't let warmth blur the terms: dates, amounts and what happens if a payment is late are always plain.
