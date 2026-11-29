---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Technical
description: A precise sans with a matching monospace for code, ids and labels, and a blueprint grid, dense but calm. For design docs, decision records, procedures and incident reviews.
colors:
  primary: "#0b5bb5"
  on-primary: "#ffffff"
  secondary: "#28323f"
  on-secondary: "#ffffff"
  tertiary: "#1d6b45"
  neutral: "#6a7482"
  surface: "#ffffff"
  on-surface: "#151a21"
  surface-variant: "#f2f4f7"
  on-surface-variant: "#4c5664"
  outline: "#d3d9e0"
  error: "#b3261e"
  dark:
    primary: "#7db8ff"
    on-primary: "#0f1318"
    secondary: "#c8d0db"
    on-secondary: "#0f1318"
    tertiary: "#6fcf9b"
    neutral: "#7a8494"
    surface: "#0f1318"
    on-surface: "#e5e9ee"
    surface-variant: "#19202a"
    on-surface-variant: "#a2acb9"
    outline: "#2d3643"
    error: "#ff8f85"
typography:
  display-lg:
    fontFamily: Bikeshed Technical Sans, sans-serif
    fontSize: 40px
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: -0.015em
  display-md:
    fontFamily: Bikeshed Technical Sans, sans-serif
    fontSize: 34px
    fontWeight: 600
    lineHeight: 1.18
    letterSpacing: -0.012em
  display-sm:
    fontFamily: Bikeshed Technical Sans, sans-serif
    fontSize: 30px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Technical Sans, sans-serif
    fontSize: 28px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Bikeshed Technical Sans, sans-serif
    fontSize: 22px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: -0.005em
  headline-sm:
    fontFamily: Bikeshed Technical Sans, sans-serif
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Technical Sans, sans-serif
    fontSize: 17px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Technical Sans, sans-serif
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Technical Sans, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0.005em
  body-lg:
    fontFamily: Bikeshed Technical Sans, sans-serif
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Technical Sans, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Technical Sans, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  label-lg:
    fontFamily: Bikeshed Technical Mono, monospace
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0.01em
  label-md:
    fontFamily: Bikeshed Technical Mono, monospace
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0.02em
  label-sm:
    fontFamily: Bikeshed Technical Mono, monospace
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.35
    letterSpacing: 0.03em
  code-md:
    fontFamily: Bikeshed Technical Mono, monospace
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  code-sm:
    fontFamily: Bikeshed Technical Mono, monospace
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
motion:
  fast:
    duration: 100ms
    timingFunction: ease-out
  normal:
    duration: 150ms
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

Technical is an engineer's notebook made legible: a precise sans for prose, a matching monospace for code, ids, commands and timestamps, and tables that line up. It is dense without being cramped, and it keeps the reader's eye on the content: what was decided, what failed, what to run.

Use it for documents engineers write and others must act on: design docs, architecture and decision records, runbooks and operating procedures, post-incident reviews, API notes and migration plans. For a report that non-engineers read first, Plain is friendlier; for a document that should look like the company, use its own design.

The faces are Bikeshed Technical Sans and Bikeshed Technical Mono, renamed subsets of IBM Plex Sans and IBM Plex Mono. They were drawn as a pair, so code sits in a sentence without a jump in size or colour, and the monospace keeps 0 and O, 1, l and I apart, which matters when someone types an id from the page. The monospace also sets every label, so table headers, field names and status words read like the annotations on a drawing.

Its graphics come from the drawing office: a blueprint grid behind a title or a key figure, a dimension line as the ornament between parts, and a registration mark, a ring with crosshairs, as the sample logo. The mark has no letters, so it never contradicts the name a document carries.

## Colors

The palette is cool and restrained, so the few colours that carry meaning are unmistakable.

- **Primary, engineering blue `#0b5bb5`:** links, including links to commits, tickets and dashboards, and the one action a page asks for.
- **On-primary, white:** text on primary.
- **Secondary, slate `#28323f`:** a secondary button, or a dark header band on a runbook step that must not be skipped.
- **Tertiary, green `#1d6b45`:** passing, mitigated, accepted, resolved. Always with the word.
- **Neutral `#6a7482`:** list markers, icons, chart axes and gridlines.
- **Surface, white, and on-surface `#151a21`:** the page and its text.
- **Surface-variant `#f2f4f7` and on-surface-variant `#4c5664`:** code blocks, table headers and asides on the first; timestamps, owners, file paths in prose and captions in the second.
- **Outline `#d3d9e0`:** table rules, code block edges, dividers between steps.
- **Error `#b3261e`:** failing, rejected, customer impact, a destructive step. Always with the word.

The dark scheme suits people who read these documents beside a terminal: a blue-black `#0f1318` page, `#e5e9ee` text, a lighter blue `#7db8ff` for links. Print uses the light scheme.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 17.5:1 | 15.3:1 |
| on-surface-variant on surface | 7.4:1 | 8.1:1 |
| primary on surface (links) | 6.6:1 | 9.0:1 |
| on-primary on primary | 6.6:1 | 9.0:1 |
| on-secondary on secondary | 13.0:1 | 12.0:1 |
| error on surface | 6.5:1 | 8.5:1 |

## Typography

Two faces, one family. Bikeshed Technical Sans, weights 400 to 600 with a true italic, carries prose, headings and labels. Bikeshed Technical Mono, regular and semibold, carries code, commands, ids, hashes, versions and timestamps.

- **Display, 40, 34 and 30 px at 600:** a title page or the one number on a summary slide. Rare.
- **Headline, 28, 22 and 18 px at 600:** the document's title and its sections. Number them (1, 1.1) in long specifications so a reviewer can cite them.
- **Title, 17, 15 and 14 px at 600:** a step in a procedure, an option in a comparison, a table's caption.
- **Body, 18, 16 and 14 px at 400:** 16 px at 1.6 for reading; 14 px for dense tables and footnotes.
- **Label, 13 and 12 px in the monospace at 600, and 12 px at 400:** table headers, status badges, field names, the kicker above a heading. Mono labels are a little wider than sans, so they are set a size smaller and lightly tracked.
- **Code, 14 and 13 px at 400:** blocks at 14 px, inline code and table cells at 13 px. The `code-md` and `code-sm` tokens set the mono family the vocabulary calls `--font-mono`.

Both faces have tabular figures by default, so latencies, counts and timestamps align in columns without extra settings. Use semibold monospace only to mark what a reader must type, never for emphasis in prose.

## Layout

Spacing: xs 4 px, sm 8 px, md 16 px, lg 24 px, xl 40 px. Use sm inside table cells and between a step's title and its command, md between paragraphs and steps, lg before a section, xl between the major parts.

Prose keeps a measure of about 75 characters (roughly 720 px); code blocks and tables use the full width and scroll inside their own box rather than wrapping a command. Put the summary or the decision first, then context, then detail. On a phone at 320 px, margins fall to md and code blocks scroll horizontally; never let a command wrap where a reader might copy it.

## Elevation & Depth

Shallow, and only on screen. A code block is a surface-variant box with an outline; a callout is the same with a coloured word inside it. A page-like document or a slide lifts off the backdrop with a small, crisp shadow (`--shadow-2`: a 1 px contact shade and a 20 px fall pulled 10 px in), and a card takes only the contact shade (`--shadow-1`). Nothing depends on a shadow to be understood, because a document like this is printed, diffed and pasted; print drops every shadow.

The brand ground is blueprint blue (`--gradient-brand`, from a deeper blue to the primary) with the grid over it, for a title slide, a divider or a report's cover band.

## Shapes

Tight corners for a precise feel: sm 2 px for inline code and badges, md 4 px for code blocks, buttons and callouts, lg 6 px for cards, full for status pills. Tables are square.

The **pattern** is a blueprint grid: fine lines every 24 px and a heavier line every 96 px, in a mid blue that reads both on white and on the blue ground. The **ornament** is a dimension line, a measured span with ticks and arrowheads, for the break between a document's major parts.

## Motion & Micro-interaction

Functional only: 100 ms for hover and press, 150 ms for something that opens. A section or slide comes in once with `--motion-enter`, 4 px up and from transparent in 260 ms, as fast as a page redraw; nothing loops. Print is still, and under reduced motion the entrance and every duration are gone.

## Voice & Content Strategy

Technical writes like a careful reviewer: exact, neutral and testable. `VOICE.md` has the detail:

- **Tone:** precise and calm. No adjectives where a number would do.
- **Requirements:** must, should and may in their RFC 2119 senses, each testable.
- **Incidents:** blameless. Name systems and decisions, not people; say what the process allowed.
- **Times:** UTC, 24-hour, with the date: 2026-11-24 14:05 UTC.
- **Code in prose:** commands, paths, flags and ids in monospace, exactly as typed.
- **Capitalization:** sentence case for headings; product and system names as their owners write them.

## Components

- **Buttons:** blue `button-primary` and slate `button-secondary`, 40 px, label-lg, md corners. Rare in a document.
- **Link:** blue, body size, underlined. Link text names the target: "the rollback runbook", never "here".
- **Card:** white with an outline and lg corners, for an option in a design doc or a service in an inventory.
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
- Do keep a post-incident review blameless.
- Don't wrap a command or a log line where a reader may copy it.
- Don't use colour as the only signal of status.
- Don't use semibold monospace for emphasis in prose.
- Don't paste a credential, a token or a customer's data into a document, even redacted badly.
- Don't use rounded corners above 6 px, or a shadow anything depends on to be read.
- Don't put the blueprint grid behind body text or code; it belongs behind a title or a single figure.
