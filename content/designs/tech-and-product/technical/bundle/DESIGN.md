---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Technical
description: Engineering documents on blueprint-tinted paper. A precise sans with its matching monospace for code, ids and labels, one engineering blue, and the measure of graph paper on the desk under every sheet, in the corner of every cover and as a scale rule under a section title. For design docs, decision records and architecture reviews.
colors:
  primary: "#006697"
  on-primary: "#ffffff"
  secondary: "#18232d"
  on-secondary: "#ffffff"
  tertiary: "#1a4f2e"
  neutral: "#6d7d88"
  surface: "#f3f9fb"
  on-surface: "#141c22"
  surface-variant: "#e8f1f5"
  on-surface-variant: "#485764"
  outline: "#c8d7df"
  error: "#b02b27"
  band: "#0171a3"
  on-band: "#ffffff"
  dark:
    primary: "#4fc3e8"
    on-primary: "#0c171c"
    secondary: "#7c8fa0"
    on-secondary: "#0c171c"
    tertiary: "#a6e3b6"
    neutral: "#73838e"
    surface: "#0c171c"
    on-surface: "#e2e9ee"
    surface-variant: "#172028"
    on-surface-variant: "#a3b4c0"
    outline: "#303c47"
    error: "#f98f87"
    band: "#0a4a73"
    on-band: "#e2e9ee"
typography:
  display-lg:
    fontFamily: Bikeshed Technical Sans, Arial, sans-serif
    fontSize: 41px
    fontWeight: 600
    lineHeight: 1.12
    letterSpacing: -0.02em
  display-md:
    fontFamily: Bikeshed Technical Sans, Arial, sans-serif
    fontSize: 36px
    fontWeight: 600
    lineHeight: 1.14
    letterSpacing: -0.018em
  display-sm:
    fontFamily: Bikeshed Technical Sans, Arial, sans-serif
    fontSize: 32px
    fontWeight: 600
    lineHeight: 1.16
    letterSpacing: -0.015em
  headline-lg:
    fontFamily: Bikeshed Technical Sans, Arial, sans-serif
    fontSize: 26px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Bikeshed Technical Sans, Arial, sans-serif
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: -0.005em
  headline-sm:
    fontFamily: Bikeshed Technical Sans, Arial, sans-serif
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Technical Sans, Arial, sans-serif
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Technical Sans, Arial, sans-serif
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Technical Sans, Arial, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0.005em
  body-lg:
    fontFamily: Bikeshed Technical Sans, Arial, sans-serif
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Technical Sans, Arial, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Technical Sans, Arial, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Technical Mono, ui-monospace, monospace
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0.04em
  label-md:
    fontFamily: Bikeshed Technical Mono, ui-monospace, monospace
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0.05em
  label-sm:
    fontFamily: Bikeshed Technical Mono, ui-monospace, monospace
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.35
    letterSpacing: 0.06em
  code-md:
    fontFamily: Bikeshed Technical Mono, ui-monospace, monospace
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  code-sm:
    fontFamily: Bikeshed Technical Mono, ui-monospace, monospace
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
rounded:
  sm: 2px
  md: 4px
  lg: 6px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 40px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 8px
    height: 40px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 8px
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

**Purpose.** For an engineering team and the people who sign off on its work: a design doc read before a review, a decision record kept for whoever inherits the system, an architecture review sent to a client. The first second should feel like a page of engineering graph paper under a sharp pencil: ruled, exact and calm.

**Temperament.** Density 3, tempo 1, motion 0. A page holds a lot, the scale steps are small and even, and nothing moves.

**Stance.** Quiet: colour lives in type and rules, links, a status word, the grid, and on a cover or divider the blueprint ground; the page itself is paper and ink.

**Calling card.** The measure of engineering graph paper, a hairline every 8 px and a heavier line every 40 px, wherever a reader looks first: faint on the desk every sheet and slide lies on (`--gradient-surface`), in the corner of every cover (`--pattern`), and as a scale rule under a section title (`--ornament`).

Technical is an engineer's quadrille pad made legible: a precise sans for prose, its matching monospace for code, ids, commands and timestamps, and tables that line up. It is dense without being cramped, and it keeps the reader's eye on what was proposed, what was decided and why.

The faces are Bikeshed Technical Sans and Bikeshed Technical Mono, renamed subsets of IBM Plex Sans and IBM Plex Mono. They were drawn as a pair, so code sits in a sentence without a jump in size or colour, and the monospace keeps 0 and O, 1, l and I apart, which matters when someone types an id from the page. The monospace also sets every label, so table headers, field names and status words read like the annotations on a drawing.

Its graphics come from the engineer's desk: blueprint-tinted paper laid on a sheet of graph paper, the same grid in the corner of a cover, a scale rule ticked at the grid's own 8 and 40 under a section title, and a set square, the drafting triangle with a triangle cut from its middle, as the sample logo. The mark has no letters, so it never contradicts the name a document carries.

## Colors

The palette is cool and restrained, so the few colours that carry meaning are unmistakable.

- **Primary, engineering blue `#006697`:** links, including links to commits, tickets and dashboards, and the one action a page asks for. A cyanotype blue, nearer the blue of a drawing than the blue of a button.
- **On-primary, white:** text on primary.
- **Band `#0171a3` and on-band white:** the ground of a cover, a title slide or a masthead, an engineering blue a step clearer than the primary, with white lettering at 5.4:1.
- **Secondary, title-block slate `#18232d`:** a secondary button, a social card, or a dark header band on a step that must not be skipped.
- **Tertiary, forest green `#1a4f2e`:** passing, mitigated, accepted, resolved. Always with the word.
- **Neutral `#6d7d88`:** list markers, icons, chart axes and gridlines.
- **Surface `#f3f9fb` and on-surface `#141c22`:** blueprint-tinted paper and a blue-black ink.
- **Surface-variant `#e8f1f5` and on-surface-variant `#485764`:** code blocks, table headers and asides on the first; timestamps, owners, file paths in prose and captions in the second.
- **Outline `#c8d7df`:** table rules, code block edges, dividers between steps.
- **Error `#b02b27`:** failing, rejected, customer impact, a destructive step. Always with the word.

The dark scheme suits people who read these documents beside a terminal: a blue-black `#0c171c` page, `#e2e9ee` text, and the blue lifted to a clear `#4fc3e8`, so links read without glare. By night the cover stays deep: `#0b5280` falling to `#083f62` (the band `#0a4a73`), with pale lines and `#e2e9ee` lettering, as a blueprint's own ground is dark. The slate lifts to `#7c8fa0` and the green to `#a6e3b6`. Print uses the light scheme.

For charts, use the blue, slate, green and the neutral, then dashed and dotted lines for a fifth and sixth series. The first three sit at three lightnesses (by day the slate darkest, the green between and the blue lightest; by night the slate lowest, the blue between and the green highest), so bars side by side stay apart without colour vision and on a greyscale printout. A quantity is a ramp of the blue from the outline colour to the primary.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 16.2:1 | 14.8:1 |
| on-surface-variant on surface | 7.0:1 | 8.5:1 |
| primary on surface (links) | 5.9:1 | 8.9:1 |
| on-primary on primary | 6.3:1 | 8.9:1 |
| on-band on band | 5.4:1 | 7.6:1 |
| on-secondary on secondary | 15.9:1 | 5.5:1 |
| error on surface | 6.1:1 | 8.1:1 |

## Typography

Scale ratio 1.125, from a body size of 16 px: 14, 16, 18, 20, 26, 32, 36 and 41 px. A major second keeps every step small and even, which suits a dense page whose headings exist to be found, not to be admired.

Two faces, one family. Bikeshed Technical Sans, weights 400 to 600 with a true italic, carries prose, headings and titles. Bikeshed Technical Mono, regular and semibold, carries labels, code, commands, ids, hashes, versions and timestamps.

- **Display, 41, 36 and 32 px at 600:** a title page or the one number on a summary slide. Rare. Leading 1.12 to 1.16, tracked in by 0.015 to 0.02 em.
- **Headline, 26, 20 and 18 px at 600:** the document's title and its sections. Number them (1, 1.1) in long specifications so a reviewer can cite them.
- **Title, 18, 16 and 14 px at 600:** a step in a procedure, an option in a comparison, a table's caption.
- **Body, 18, 16 and 14 px at 400:** 16 px at 1.55 for reading, untracked; 14 px for dense tables and footnotes.
- **Label, 13 and 12 px in the monospace at 600, and 12 px at 400:** table headers, status badges, field names, the kicker above a heading, tracked 0.04 to 0.06 em like the lettering on a drawing.
- **Code, 14 and 13 px at 400:** blocks at 14 px, inline code and table cells at 13 px. The `code-md` and `code-sm` tokens set the mono family the vocabulary calls `--font-mono`.

In print, body is 10.5 pt and the smallest label 8 pt. Both faces have tabular figures by default, so latencies, counts and timestamps align in columns without extra settings. Use semibold monospace only to mark what a reader must type, never for emphasis in prose.

## Layout

A 12-column grid, 1040 px wide with 24 px gutters; prose keeps a measure of about 75 characters (roughly 640 px, eight columns), and code blocks and tables use the full width and scroll inside their own box rather than wrapping a command. A sheet for paper is US Letter with 0.75 in margins, set in one pair of size properties beside its `@page` rule.

Spacing sits on an 8 px grid, the same 8 px as the pattern's hairlines: xs 4 px, sm 8 px, md 16 px, lg 24 px, xl 40 px. Use sm inside table cells and between a step's title and its command, md between paragraphs and steps, lg before a section, xl between the major parts. Put the summary or the decision first, then context, then detail.

On a phone at 320 px, margins fall to md and code blocks scroll horizontally; never let a command wrap where a reader might copy it.

## Elevation & Depth

Shallow, and only on screen. A code block is a surface-variant box with an outline; a callout is the same with a coloured word inside it. On screen every sheet and slide lies on graph paper (`--gradient-surface`): the surface-variant ruled faintly every 8 px and a little more firmly every 40 px, so the margin round an invoice or between slides is the engineer's pad. By day a sheet lifts off it with a small, crisp shadow from one light above (`--shadow-2`: a 1 px contact shade and a 20 px fall pulled 10 px in), and a card takes only the contact shade (`--shadow-1`). By night the desk is darker than the sheet and its grid fainter, and the sheet's edge is a hairline ring. Nothing depends on a shadow to be understood, because a document like this is printed, diffed and pasted; print drops every shadow and the desk.

The brand ground is engineering blue (`--gradient-brand`, `#0177aa` falling to `#016896` by day, deeper by night) with graph paper in its top corner, for a title slide, a cover or a report's masthead. A social card or a second band takes the title block's slate (`--gradient-accent`).

## Shapes

Tight corners for a precise feel: sm 2 px for inline code and badges, md 4 px for code blocks, buttons and callouts, lg 6 px for cards, full for status pills. Tables are square.

The **pattern** is a corner of graph paper: a hairline every 8 px and a heavier line every 40 px, in a drafting blue that reads on the paper and on the blue ground (a pale blue in the dark scheme). It is drawn only in the top outer corner of a 1600 by 1000 px tile, fading in from the side and out below, so a cover, which anchors it at the top right, carries a corner of graph paper above and beside its title and never under a word, with no repeat. The **ornament** is the same measure as a scale rule: a tick every 8 units and a long one every 40, standing on a hairline in the primary, under a section title. A break inside a document is a plain hairline.

## Motion & Micro-interaction

None. Pages, sections and slides appear at once (`--motion-enter` and `--motion-ambient` are `none`), and links and buttons change colour without a transition, as fast as a redraw. A design doc is read to be checked line by line, and nothing should move under the reader's pencil.

## Voice & Content Strategy

Technical writes like a careful reviewer: exact, neutral and testable. `VOICE.md` has the detail:

- **Tone:** precise and calm. No adjectives where a number would do.
- **Requirements:** must, should and may in their RFC 2119 senses, each testable.
- **Incidents:** blameless. Name systems and decisions, not people; say what the process allowed.
- **Times:** UTC, 24-hour, with the date: 2026-11-24 14:05 UTC.
- **Code in prose:** commands, paths, flags and ids in monospace, exactly as typed.
- **Capitalisation:** sentence case for headings; product and system names as their owners write them.

## Components

- **Buttons:** blue `button-primary` and slate `button-secondary`, 40 px, label-lg, md corners. Rare in a document.
- **Link:** blue, body size, underlined. Link text names the target: "the rollback plan", never "here".
- **Card:** paper with an outline and lg corners, for an option in a design doc or a service in an inventory.
- **Callout:** surface-variant with md corners, for a decision, a warning before a destructive step or a known limitation.
- **Table:** `table-header` in label-md on surface-variant, outline `divider` rules, numbers right-aligned. Use tables for options compared, timelines and parameters.
- **Divider:** the outline, 1 px, between procedure steps and sections.
- **Caption:** body-sm in on-surface-variant, under a figure, a diagram or a table.
- **Badge:** label-sm on surface-variant with full corners, for a status such as Proposed, Accepted or Superseded.
- **Status done:** label-md in green, beside Passing, Resolved or Accepted.
- **Icon:** neutral and text-sized, where it adds something.
- **Error text:** error colour with the failing condition and the next step.
- **Code:** Bikeshed Technical Mono on surface-variant with sm corners inline and md corners as a block.

## Do's and Don'ts

- Do put the decision, the impact or the summary first.
- Do write every time in UTC with its date, and every command exactly as it is run.
- Do use monospace for anything a reader might copy: commands, paths, ids, versions.
- Do compare options in a table, with the reason each was or was not chosen.
- Do keep a review of what went wrong blameless: name systems and decisions, not people.
- Don't wrap a command or a log line where a reader may copy it.
- Don't use colour as the only signal of status.
- Don't use semibold monospace for emphasis in prose.
- Don't paste a credential, a token or a customer's data into a document, even redacted badly.
- Don't use rounded corners above 6 px, or a shadow anything depends on to be read.
- Don't put the graph paper behind body text or code; it belongs on the desk round a sheet and in a cover's corner.
- Don't use the scale rule as a divider between paragraphs, or under a cover's title; it marks a section title, once.

## Decisions

- Blueprint-tinted paper and a blue-black ink, both tinted toward the accent: the reader is an engineer who reads for detail (Purpose), and a cool paper keeps long tables calm without the glare of pure white.
- IBM Plex Sans with IBM Plex Mono: a pair drawn together, so code in a sentence keeps its size and colour, and a monospace that tells 0 from O and 1 from l, because readers type ids from these pages (Purpose).
- Labels in the monospace: a deliberate technical voice, the lettering of an engineer's annotations, used for table headers, field names and status words where data needs them (D-27).
- Engineering blue `#006697` as the one accent, held to links, one action and a figure (Stance, quiet); by night a clear `#4fc3e8`, so links beside a terminal read without glare.
- Slate `#18232d` and forest green `#1a4f2e` each sit at a lightness of their own, and by night the slate drops to `#7c8fa0` and the green rises to `#a6e3b6`: a reliability chart in a design doc is read for which bar is which, often printed in grey, so the first three chart colours differ in lightness, not only in hue (D-19).
- The calling card is the graph paper's measure, carried three ways: the desk under every sheet and slide (`--gradient-surface`), the corner of every cover (`--pattern`) and a scale rule under a section title (`--ornament`). A design doc is read on a screen, printed for its review and presented as a deck, so the reader meets the same 8 and 40 on the invoice's margin, on a title slide and under a section heading. One measure, not three ideas.
- The cover's grid is drawn only in the tile's top outer corner, fading in from the side and out below: a cover anchors it at the top right, where a title slide has nothing but air, so the graph paper stands above and beside the title, never under a word (D-51).
- The desk's grid is faint, its hairlines at a tenth of their strength and its heavier lines at a fifth: it frames a sheet rather than competing with it, and anything set on the desk itself, such as a deck's speaker notes, stays easy to read.
- The band is `#0171a3`, an engineering blue a step clearer than the accent, with white lettering at 5.4:1: a review's title slide should say engineering before a word is read, and the accent stays free for links. By night the band is `#0a4a73`, from `#0b5280` to `#083f62` with pale lines, because a light blue cover would be the brightest thing beside a terminal (D-17).
- `--gradient-accent` is the slate of a drawing's title block, so a social card is a second ink and stays deep by night.
- The dark scheme has its own grid and scale-rule files in a pale blue, because an image cannot read the scheme's colours.
- `--shadow-1` to `--shadow-3` are small, ink-tinted and from one light by day, on screen only, since these documents are printed and pasted. By night they are hairline rings over a darker desk, so a sheet is lifted by lightness, never by a black drop shadow (D-17, D-41).
- `--logo`, `--logo-dark` and `--logo-on-primary` give the set square in blue, in light blue on the dark page and in white on the blue cover by day and by night. A set square is the engineer's own tool, and its triangle shares no motif with another built-in's mark (D-45).
- `--motion-enter` and `--motion-ambient` are `none`: motion 0, because a design doc is read to be checked and nothing should arrive late (Temperament).
- Spacing on an 8 px grid shared with the graph paper and the scale rule, so the grid round a sheet and the ticks under a title keep the measure of the text beside them.
- Rejected: an immersed blueprint, white linework on a blue ground for every page. It is striking on a cover, but forty rows of a table in reversed type are hard to read and print as slabs of toner.
- Rejected: a terminal design, light monospace on near-black for everything, prose included. It suits logs, not a design doc a product manager must also read.
