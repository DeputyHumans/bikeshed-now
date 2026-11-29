---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Silverpoint
description: Ink and ivory, hairline rules, a high-contrast serif with room around it, and a slow silver sheen. For premium services, CVs and letters.
colors:
  primary: "#1f1f24"
  on-primary: "#fbfaf7"
  secondary: "#6b5a3e"
  on-secondary: "#fbfaf7"
  tertiary: "#7a6236"
  neutral: "#8e8d92"
  surface: "#fbfaf7"
  on-surface: "#17171b"
  surface-variant: "#f2f0eb"
  on-surface-variant: "#56565d"
  outline: "#d9d6cf"
  error: "#9e2b25"
  dark:
    primary: "#ecebe7"
    on-primary: "#111113"
    secondary: "#cdb48a"
    on-secondary: "#111113"
    tertiary: "#d4bd8f"
    neutral: "#77767c"
    surface: "#111113"
    on-surface: "#ecebe7"
    surface-variant: "#1a1a1d"
    on-surface-variant: "#aeadb3"
    outline: "#2e2e33"
    error: "#f0a19a"
typography:
  display-lg:
    fontFamily: Bikeshed Silverpoint Display, serif
    fontSize: 64px
    fontWeight: 500
    lineHeight: 1.02
    letterSpacing: -0.01em
  display-md:
    fontFamily: Bikeshed Silverpoint Display, serif
    fontSize: 52px
    fontWeight: 500
    lineHeight: 1.05
    letterSpacing: -0.008em
  display-sm:
    fontFamily: Bikeshed Silverpoint Display, serif
    fontSize: 42px
    fontWeight: 500
    lineHeight: 1.08
    letterSpacing: -0.005em
  headline-lg:
    fontFamily: Bikeshed Silverpoint Display, serif
    fontSize: 36px
    fontWeight: 500
    lineHeight: 1.12
    letterSpacing: 0em
  headline-md:
    fontFamily: Bikeshed Silverpoint Display, serif
    fontSize: 28px
    fontWeight: 500
    lineHeight: 1.18
    letterSpacing: 0em
  headline-sm:
    fontFamily: Bikeshed Silverpoint Display, serif
    fontSize: 23px
    fontWeight: 600
    lineHeight: 1.22
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Silverpoint Display, serif
    fontSize: 21px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Silverpoint Text, sans-serif
    fontSize: 15px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0.02em
  title-sm:
    fontFamily: Bikeshed Silverpoint Text, sans-serif
    fontSize: 13.5px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0.04em
  body-lg:
    fontFamily: Bikeshed Silverpoint Text, sans-serif
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.7
    letterSpacing: 0.005em
  body-md:
    fontFamily: Bikeshed Silverpoint Text, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.7
    letterSpacing: 0.005em
  body-sm:
    fontFamily: Bikeshed Silverpoint Text, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0.01em
  label-lg:
    fontFamily: Bikeshed Silverpoint Text, sans-serif
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: 0.14em
  label-md:
    fontFamily: Bikeshed Silverpoint Text, sans-serif
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: 0.16em
  label-sm:
    fontFamily: Bikeshed Silverpoint Text, sans-serif
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: 0.18em
  code-md:
    fontFamily: ui-monospace, monospace
    fontSize: 13.5px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
rounded:
  sm: 0px
  md: 2px
  lg: 2px
  full: 999px
spacing:
  xs: 6px
  sm: 12px
  md: 20px
  lg: 36px
  xl: 64px
motion:
  state-change:
    duration: 160ms
    timingFunction: cubic-bezier(0.25, 0.1, 0.25, 1)
  surface-enter:
    duration: 480ms
    timingFunction: cubic-bezier(0.25, 0.1, 0.25, 1)
  surface-exit:
    duration: 280ms
    timingFunction: cubic-bezier(0.42, 0, 1, 1)
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.sm}"
    padding: 18px
    height: 46px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.sm}"
    padding: 18px
    height: 46px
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
    backgroundColor: "{colors.surface}"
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
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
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

Silverpoint is a fine stationer's card: ivory stock, ink-black type, a hairline rule, and a great deal of empty space that is clearly on purpose. Its one indulgence is light: the brand ground is black satin with a soft silver sheen that drifts across it, slowly, as a card catches a lamp when it is turned. Everything else is restraint.

Use it for documents where the reader judges quality before reading a word: a premium service's proposal or rate card, an executive CV, a cover letter, a letter of engagement, an invitation, a portfolio's introduction, a private client's report. For everyday notes, Plain; for a printed CV that should stay sober and familiar, Classic.

Two faces with distinct jobs. Bikeshed Silverpoint Display, a renamed subset of Cormorant Garamond, is a high-contrast old-style serif drawn for large sizes, with a true italic; it sets display, headlines and the largest titles. Bikeshed Silverpoint Text, a renamed subset of Jost, a clean geometric sans, sets everything read, and small labels tracked wide.

The sample logo is a point inside a ring: a hairline circle with a silver lozenge at its centre, the mark a silverpoint stylus leaves. It has no letters, so it never contradicts the name a document carries.

## Colors

Near-monochrome: ink, ivory and greys between them, with one champagne note.

- **Primary, ink `#1f1f24`:** links, the main action, the satin brand ground. In the dark scheme the ink becomes ivory `#ecebe7`, and links read as ivory underlined.
- **On-primary, ivory `#fbfaf7`:** text on ink and on the satin. Dark: the ink `#111113`, on a satin of silver.
- **Secondary, bronze `#6b5a3e`:** a secondary button, a monogram, a fine accent. Dark: champagne `#cdb48a`.
- **Tertiary, old gold `#7a6236`:** a distinction, a "current" role. At most once a page. Dark: `#d4bd8f`.
- **Neutral `#8e8d92`:** markers, the silver of the rules in the ornament and the mark.
- **Surface `#fbfaf7` and on-surface `#17171b`:** ivory stock and soft black ink. Dark: `#111113` and `#ecebe7`.
- **Surface-variant `#f2f0eb` and on-surface-variant `#56565d`:** a quiet panel; dates, places, captions. Dark: `#1a1a1d` and `#aeadb3`.
- **Outline `#d9d6cf`:** hairline rules. Dark: `#2e2e33`.
- **Error `#9e2b25`:** errors on screen only. Dark: `#f0a19a`.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 17.1:1 | 15.8:1 |
| on-surface-variant on surface | 7.0:1 | 8.5:1 |
| primary on surface (links) | 15.7:1 | 15.8:1 |
| on-primary on primary | 15.7:1 | 15.8:1 |
| on-secondary on secondary | 6.4:1 | 9.4:1 |
| error on surface | 7.1:1 | 9.2:1 |

The satin's lightest band keeps 8.4:1 with ivory text in the light scheme; the dark scheme's silver satin keeps at least 7.8:1 with the ink.

## Typography

- **Display, 64, 52 and 42 px at 500:** a name on a CV or letterhead, a proposal's title, a single figure. Cormorant at large sizes, where its hairlines are at their best. Never below 21 px.
- **Headline, 36, 28 and 23 px:** section headings. Mixed case, never tracked out.
- **Title, 21 px in the display face at 600; then 15 and 13.5 px in the text face at 500:** a role or a service in the serif; an employer, a date line or a field name in the sans, lightly tracked.
- **Body, 18, 16 and 14 px at 400:** Jost at 16 px with a generous 1.7 line height for reading; 18 px for a letter's opening; 14 px for notes.
- **Label, 13 and 12 px, tracked 0.14 to 0.18 em:** section labels, table headers, a contact line. Tracked wide, the way engraved stationery sets small type.

Use the display italic for a quotation, a title of a work or a single word of emphasis in a heading; it is one of the most beautiful parts of the face. Figures in both faces are proportional by default and tabular with `tabular-nums`; use that in any column of numbers.

## Layout

Space is the luxury. Spacing runs xs 6 px, sm 12 px, md 20 px, lg 36 px, xl 64 px, wider than the other designs at every step. A letterhead takes xl beneath it; sections are separated by lg and a hairline; paragraphs by md.

Keep the measure short, about 60 characters, and leave the rest of the width empty rather than filling it. Align to a strong left edge; centre only a title page or an invitation. On a phone at 320 px, margins fall to md and the display sizes step down two levels; the space between sections stays generous.

## Elevation & Depth

Almost flat, and lit from far away. A sheet or a card floats with `--shadow-2`: a long, very soft shadow pulled 36 px in, so it reads as distance rather than darkness. `--shadow-1` is a single hairline of shade. In the dark scheme, shadows become deeper and closer, as on dark stone.

The **glow** is a faint champagne halo for one figure a page. The **sheen** is the pattern: a soft diagonal band of light, at 5.5 % white, repeating every 360 px, laid over the satin and over dark surfaces, where it reads as light passing over a card. On ivory it is invisible by design. Print drops every shadow and the glow; the satin and the sheen print as drawn.

## Shapes

Crisp. Corners are 0 to 2 px; only a pill and an avatar are round. Rules are true hairlines, 0.5 px (`--rule-weight`), which a high-density screen and a printer both draw as the finest line they can.

The **ornament** is a hairline rule interrupted by an open lozenge with a point at its centre, in silver, for the break between a letter's parts or a CV's sections.

## Motion & Micro-interaction

Slow and quiet. Content is unveiled with `--motion-enter`: from 8 px below and transparent, into place over 900 ms on a soft ease. The sheen drifts across the satin with `--motion-ambient`, one band every 24 seconds; it is the only thing that moves once a page has settled.

Interface feedback uses the tokens: 160 ms for a state change, 480 ms for something opening, 280 ms for something closing. On paper nothing moves, and a reader who asks for reduced motion sees the page at rest.

## Voice & Content Strategy

Silverpoint writes as a discreet professional writes: few words, each chosen. `VOICE.md` has the detail:

- **Tone:** assured, courteous and spare. Understatement over superlatives.
- **Claims:** a result stated once, without adjectives: "Led the sale of the business to its management team."
- **Letters:** a reason in the first line, a next step in the last, signed with the full name.
- **Capitals:** only through tracked labels; headings in mixed case.
- **Dates:** 14 April 2026, or April 14, 2026 for a US reader.

## Components

- **Buttons:** ink `button-primary` and bronze `button-secondary`, label-lg tracked wide, square, 46 px. Rare in a document.
- **Link:** ink, underlined with a hairline offset well below the text.
- **Card:** ivory with a hairline outline, 2 px corners, generous 32 px padding.
- **Callout:** surface-variant, for an aside such as availability or a fee note.
- **Table:** `table-header` in tracked label-md over a hairline, rows divided by hairlines, figures tabular.
- **Divider:** the hairline, or the lozenge ornament between major parts.
- **Caption:** body-sm in on-surface-variant.
- **Badge:** label-sm in bronze, tracked, outlined, for a status such as Current.
- **Status done:** label-md in old gold.
- **Icon:** neutral, hairline-drawn, used almost never.
- **Error text:** error colour, on screen only.
- **Code:** the reader's monospace on surface-variant.

## Do's and Don'ts

- Do leave space empty: it is what makes this design look expensive.
- Do keep the display face at 21 px and above, where its hairlines hold.
- Do use one ornament or one hairline between sections, never both.
- Do let the satin appear once: a cover, a letterhead band or a title slide.
- Do write less: one strong line instead of three good ones.
- Don't set body text in the display face, or display text in the sans.
- Don't use colour for emphasis; the bronze and gold are notes, not voices.
- Don't add icons, shadows under text or a second sheen.
- Don't track mixed-case text; only labels are spaced out.
- Don't use superlatives: "world-class", "best-in-class", "unparalleled".
